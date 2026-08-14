import { execSync } from "child_process";

async function main() {
    console.log("Running python build_zip.py...");
    execSync("python3 build_zip.py", { stdio: "inherit" });
}

main().catch(console.error);
