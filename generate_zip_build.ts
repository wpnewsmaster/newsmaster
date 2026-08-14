import fs from "fs";
import path from "path";
import { execSync } from "child_process";

async function main() {
  console.log("Running python build_zip.py to generate pristine WordPress plugin archives...");
  execSync("python3 build_zip.py", { stdio: "inherit" });
  console.log("ZIP generation completed successfully.");
}

main().catch((err) => {
  console.error("Error generating ZIP:", err);
  process.exit(1);
});
