import os
import re
import json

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

# Parse path and content from objects in array
# path: "...",
# content: `...`
file_blocks = re.findall(r'path:\s*["\']([^"\']+)["\'][\s\S]*?content:\s*`([\s\S]*?)`\s*\}', ts_content)

ts_files = {}
for path, content in file_blocks:
    ts_files[path] = content

print('=== Active Standalone WP Plugin (wp-content/plugins/ai-news-auto-publisher) ===')
print('Total files:', len(wp_files))

print('\n=== src/plugin-files.ts ===')
print('Total files:', len(ts_files))

wp_set = set(wp_files.keys())
ts_set = set(ts_files.keys())

only_in_wp = wp_set - ts_set
only_in_ts = ts_set - wp_set
in_both = wp_set & ts_set

print('\n=== FILE LIST COMPARISON ===')
print('Files only in standalone plugin:', sorted(list(only_in_wp)))
print('Files only in src/plugin-files.ts:', sorted(list(only_in_ts)))
print('Files in both:', sorted(list(in_both)))

diff_summary = []

for f in sorted(list(in_both)):
    wp_c = wp_files[f]
    ts_c = ts_files[f]
    same = (wp_c.strip() == ts_c.strip())
    wp_lines = len(wp_c.splitlines())
    ts_lines = len(ts_c.splitlines())
    
    diff_summary.append({
        'file': f,
        'exact_match': same,
        'wp_bytes': len(wp_c),
        'wp_lines': wp_lines,
        'ts_bytes': len(ts_c),
        'ts_lines': ts_lines,
        'diff_bytes': len(wp_c) - len(ts_c),
        'diff_lines': wp_lines - ts_lines
    })

print('\n=== DETAILED FILE METRICS ===')
for d in diff_summary:
    status = "MATCH" if d['exact_match'] else "DIFFERENT"
    print(f"[{status}] {d['file']}")
    print(f"  Standalone: {d['wp_lines']} lines ({d['wp_bytes']} bytes) | plugin-files.ts: {d['ts_lines']} lines ({d['ts_bytes']} bytes) | Diff: {d['diff_lines']} lines")

with open('file_diff_results.json', 'w') as fp:
    json.dump({'only_in_wp': list(only_in_wp), 'only_in_ts': list(only_in_ts), 'diff_summary': diff_summary}, fp, indent=2)
