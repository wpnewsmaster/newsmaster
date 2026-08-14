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
ts_files = dict(file_blocks)

print("=== DEEP FUNCTIONAL DIFF ANALYSIS ===\n")

# Check main entry file name difference
if 'ai-news-auto-publisher.php' in wp_files and 'wp-newsmaster.php' in ts_files:
    print("MAIN PLUGIN ENTRY POINT DIFFERENCE:")
    print("  Standalone plugin uses: 'ai-news-auto-publisher.php'")
    print("  src/plugin-files.ts uses: 'wp-newsmaster.php'")
    print("  Note: includes/edit_plugin.php exists in src/plugin-files.ts but NOT in standalone plugin.\n")

for f in sorted(list(set(wp_files.keys()) & set(ts_files.keys()))):
    wp_c = wp_files[f]
    ts_c = ts_files[f]
    if wp_c.strip() == ts_c.strip():
        continue
    
    wp_lines = wp_c.splitlines(keepends=True)
    ts_lines = ts_c.splitlines(keepends=True)
    
    diff = list(difflib.unified_diff(wp_lines, ts_lines, fromfile=f'standalone/{f}', tofile=f'plugin-files.ts/{f}', n=2))
    
    added_in_ts = [line[1:].strip() for line in diff if line.startswith('+') and not line.startswith('+++')]
    removed_in_ts = [line[1:].strip() for line in diff if line.startswith('-') and not line.startswith('---')]
    
    print(f"=== File: {f} ===")
    print(f"Total diff lines: {len(diff)}")
    print("Sample lines ONLY in standalone (removed in src/plugin-files.ts):")
    for l in removed_in_ts[:10]:
        print(f"  - {l[:120]}")
    print("Sample lines ONLY in src/plugin-files.ts (added in src/plugin-files.ts):")
    for l in added_in_ts[:10]:
        print(f"  + {l[:120]}")
    print("\n" + "="*50 + "\n")
