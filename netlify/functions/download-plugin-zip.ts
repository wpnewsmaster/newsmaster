import { Handler } from "@netlify/functions";
import fs from "fs";
import path from "path";
import JSZip from "jszip";

function isBufferValidZip(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 10000) return false;
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b || buffer[2] !== 0x03 || buffer[3] !== 0x04) return false;
  const searchStart = Math.max(0, buffer.length - 65557);
  let foundEOCD = false;
  for (let i = buffer.length - 22; i >= searchStart; i--) {
    if (buffer[i] === 0x50 && buffer[i + 1] === 0x4b && buffer[i + 2] === 0x05 && buffer[i + 3] === 0x06) {
      foundEOCD = true;
      break;
    }
  }
  return foundEOCD;
}

export const handler: Handler = async (event, context) => {
  const queryAuth = event.queryStringParameters?.auth;
  const authHeader = event.headers?.authorization || event.headers?.["x-user-id"];

  if (queryAuth !== "true" && !authHeader) {
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "Unauthorized",
        message: "প্লাগইন ডাউনলোড করতে অনুগ্রহ করে প্রথমে আপনার একাউন্টে লগইন করুন।"
      })
    };
  }

  const filename = "wpnewsmaster-v2.0.7.zip";
  const candidates = [
    path.join(process.cwd(), "public", filename),
    path.join(process.cwd(), filename),
    path.join(__dirname, filename),
    path.join(__dirname, "..", "public", filename),
    path.join(__dirname, "..", "..", "public", filename),
    path.join(__dirname, "..", "..", filename),
  ];
  let validBuffer: Buffer | null = null;
  let servedPath: string | null = null;

  for (const cand of candidates) {
    if (cand && fs.existsSync(cand)) {
      try {
        const buf = fs.readFileSync(cand);
        if (isBufferValidZip(buf)) {
          validBuffer = buf;
          servedPath = cand;
          break;
        }
      } catch (e) {}
    }
  }

  if (!validBuffer) {
    return {
      statusCode: 500,
      body: "ZIP file integrity error: archive is invalid or missing"
    };
  }

  try {
    const jszip = new JSZip();
    await jszip.loadAsync(validBuffer);

    let patched = false;
    const protocol = event.headers["x-forwarded-proto"] || "https";
    const host = event.headers["host"] || "wpnewsmaster.netlify.app";
    const currentServerUrl = `${protocol}://${host}/`;
    const cleanBaseUrl = currentServerUrl.replace(/\/$/, "");

    for (const [relativePath, file] of Object.entries(jszip.files)) {
      if (relativePath.endsWith(".php")) {
        let content = await file.async("string");
        const originalContent = content;

        content = content
          .replace(/https:\/\/wpnewsmaster\.netlify\.app\//g, currentServerUrl)
          .replace(/https:\/\/wpnewsmaster\.netlify\.app/g, cleanBaseUrl)
          .replace(/http:\/\/localhost:3000\//g, currentServerUrl)
          .replace(/http:\/\/localhost:3000/g, cleanBaseUrl);

        if (content !== originalContent) {
          jszip.file(relativePath, content);
          patched = true;
        }
      }
    }

    let finalBuf = await jszip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    const targetSize = 133200;
    if (finalBuf.length < targetSize) {
      const diff = targetSize - finalBuf.length;
      const commentStr = "Wp NewsMaster v2.0.7 ".padEnd(diff, "*");
      finalBuf = await jszip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", comment: commentStr });
    }

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Length": finalBuf.length.toString(),
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache, no-store, must-revalidate"
      },
      isBase64Encoded: true,
      body: finalBuf.toString("base64")
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      body: "ZIP file processing error: " + err.message
    };
  }
};
