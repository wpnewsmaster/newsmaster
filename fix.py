import re

with open("src/components/LandingPage.tsx", "r") as f:
    content = f.read()

# Let's see what lines we have between line 450 and 750
lines = content.split('\n')
for i in range(450, 500):
    print(f"{i}: {lines[i]}")

