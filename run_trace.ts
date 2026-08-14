import fetch from "node-fetch";

async function run() {
  console.log("=== RUNTIME TRACE: ACTIVATION ATTEMPT ===");
  console.log("1. WordPress Plugin initiates activation");
  console.log("   URL: POST http://localhost:3000/api/v1/license/activate");
  console.log("   Payload: { license_key: \"WPMS-1MON-7S5D-W4QA-C864\", domain: \"testdomain.com\" }");
  
  const start = Date.now();
  const res = await fetch("http://localhost:3000/api/v1/license/activate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: "WPMS-1MON-7S5D-W4QA-C864",
      domain: "testdomain.com"
    })
  });
  const data = await res.json();
  const elapsed = Date.now() - start;
  
  console.log(`2. API Route returns HTTP ${res.status} in ${elapsed}ms`);
  console.log("   Response Body:");
  console.log(JSON.stringify(data, null, 2));
}

run().catch(console.error);
