const key = process.env.FIREBASE_PRIVATE_KEY || "";
console.log("Length:", key.length);
console.log("Starts with:", JSON.stringify(key.substring(0, 40)));
console.log("Ends with:", JSON.stringify(key.substring(key.length - 40)));
console.log("Contains \\n?", key.includes("\\n"));
console.log("Contains newline?", key.includes("\n"));
