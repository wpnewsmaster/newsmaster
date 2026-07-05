with open("src/components/LandingPage.tsx", "r") as f:
    content = f.read()

lines = content.split('\n')
for i in range(670, 750):
    print(f"{i}: {lines[i]}")
