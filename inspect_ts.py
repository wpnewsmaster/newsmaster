import re

with open('src/plugin-files.ts', 'r', errors='ignore') as fp:
    ts_content = fp.read()

print('Length of src/plugin-files.ts:', len(ts_content))

# Look for export const or key-value entries
keys = re.findall(r"['\"]([a-zA-Z0-9_\-\.\/]+\.(?:php|txt|css|js))['\"]\s*:", ts_content)
print('Keys found:', keys)

# Let's inspect the first 1000 characters of src/plugin-files.ts
print('\n--- Start of src/plugin-files.ts ---')
print(ts_content[:1000])
