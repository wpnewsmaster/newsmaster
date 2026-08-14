import os
import re
import difflib

wp_dir = 'wp-content/plugins/ai-news-auto-publisher'
wp_files = {}
if os.path.exists(wp_dir):
    for root, dirs, files in os.walk(wp_dir):
        for f in files:
            rel = os.path.relpath(os.path.join(root, f), wp_dir)
            with open(os.path.join(root, f), 'r', errors='ignore') as fp:
                wp_files[rel] = fp.read()

with open('src/plugin-files.ts', 'r', errors='ignore') as fp:
    ts_content = fp.read()

file_blocks = re.findall(r'path:\s*["\']([^"\']+)["\'][\s\S]*?content:\s*`([\s\S]*?)`\s*\}', ts_content)

ts_files = {}
for path, raw_content in file_blocks:
    # Unescape double backslashes in JS template literal
    clean_content = raw_content.replace('\\\\', '\\')
    ts_files[path] = clean_content

print("=== DEEP LOGICAL DIFF ANALYSIS (WITH UNESCAPED PHP) ===\n")

differences_found = []

for f in sorted(list(set(wp_files.keys()) | set(ts_files.keys()))):
    if f not in wp_files:
        print(f"[ONLY IN src/plugin-files.ts] {f}")
        differences_found.append(('ONLY_IN_TS', f))
        continue
    if f not in ts_files:
        print(f"[ONLY IN STANDALONE PLUGIN] {f}")
        differences_found.append(('ONLY_IN_WP', f))
        continue
        
    wp_c = wp_files[f].replace('\r\n', '\n').strip()
    ts_c = ts_files[f].replace('\r\n', '\n').strip()
    
    if wp_c == ts_c:
        print(f"[EXACT LOGICAL MATCH] {f}")
    else:
        print(f"[LOGICAL DIFFERENCE] {f}")
        wp_lines = wp_c.splitlines(keepends=True)
        ts_lines = ts_c.splitlines(keepends=True)
        
        diff = list(difflib.unified_diff(wp_lines, ts_lines, fromfile=f'standalone/{f}', tofile=f'plugin-files.ts/{f}', n=1))
        
        print(f"  Diff line count: {len(diff)}")
        # Print first 20 diff lines
        for line in diff[:30]:
            print("  " + line.rstrip())
        print("\n" + "-"*60 + "\n")
        differences_found.append(('DIFF', f, len(diff)))
