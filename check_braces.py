with open("src/components/LandingPage.tsx", "r") as f:
    content = f.read()

open_braces = 0
open_parens = 0
for i, char in enumerate(content):
    if char == '{': open_braces += 1
    if char == '}': open_braces -= 1
    if char == '(': open_parens += 1
    if char == ')': open_parens -= 1
    
    if open_braces < 0:
        print(f"Brace mismatch at char {i}")
    if open_parens < 0:
        print(f"Paren mismatch at char {i}")

print(f"Total open braces: {open_braces}")
print(f"Total open parens: {open_parens}")
