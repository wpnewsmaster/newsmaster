import os
import re

wp_dir = 'wp-content/plugins/ai-news-auto-publisher'
wp_files = {}
if os.path.exists(wp_dir):
    for root, dirs, files in os.walk(wp_dir):
        for f in files:
            rel = os.path.relpath(os.path.join(root, f), wp_dir)
            with open(os.path.join(root, f), 'r', errors='ignore') as fp:
                wp_files[rel] = fp.read()

print('=== Active Standalone WP Plugin (wp-content/plugins/ai-news-auto-publisher) ===')
print('Total files:', len(wp_files))
for k in sorted(wp_files.keys()):
    print(f'  - {k} ({len(wp_files[k])} bytes)')

with open('src/plugin-files.ts', 'r', errors='ignore') as fp:
    ts_content = fp.read()

# Parse files out of src/plugin-files.ts
# Look for pattern: 'filename.php': `content`
ts_files = {}
pattern = re.compile(r"['\"]([^'\"]+\.(?:php|txt|css|js))['\"]\s*:\s*`([\s\S]*?)`", re.MULTILINE)
for match in pattern.finditer(ts_content):
    filename = match.group(1)
    file_content = match.group(2)
    ts_files[filename] = file_content

print('\n=== src/plugin-files.ts ===')
print('Total files:', len(ts_files))
for k in sorted(ts_files.keys()):
    print(f'  - {k} ({len(ts_files[k])} bytes)')

# Compare file lists
wp_set = set(wp_files.keys())
ts_set = set(ts_files.keys())

only_in_wp = wp_set - ts_set
only_in_ts = ts_set - wp_set
in_both = wp_set & ts_set

print('\n=== FILE LIST COMPARISON ===')
print('Files only in standalone plugin:', sorted(list(only_in_wp)))
print('Files only in src/plugin-files.ts:', sorted(list(only_in_ts)))
print('Files in both:', sorted(list(in_both)))

# Compare content line count and major feature markers for files in both
print('\n=== FILE SIZE & CONTENT COMPARISON ===')
for f in sorted(list(in_both)):
    wp_c = wp_files[f]
    ts_c = ts_files[f]
    same = (wp_c.strip() == ts_c.strip())
    wp_lines = len(wp_c.splitlines())
    ts_lines = len(ts_c.splitlines())
    print(f'File: {f}')
    print(f'  Standalone WP: {wp_lines} lines, {len(wp_c)} bytes')
    print(f'  plugin-files.ts: {ts_lines} lines, {len(ts_c)} bytes')
    print(f'  Exact Match: {same}')
