with open("src/components/LandingPage.tsx", "r") as f:
    lines = f.read().split('\n')
for i in range(500, 560):
    print(f"{i}: {lines[i]}")

