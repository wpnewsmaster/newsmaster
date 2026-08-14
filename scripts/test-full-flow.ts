import fetch from "node-fetch";

const API_BASE = "http://localhost:3000";

interface ApiResponse {
  valid?: boolean;
  success?: boolean;
  effective_quota?: number;
  remaining_quota?: number;
  [key: string]: any;
}

async function testFullFlow() {
  console.log("=== STARTING FULL FLOW VERIFICATION ===");

  // Test 1: Existing 1MON License (WPMS-1MON-QXLP-GJHN-B717)
  console.log("\n--- TEST 1: Existing 1MON License (chayanews.com) ---");
  const valRes1 = await fetch(`${API_BASE}/api/v1/license/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: "WPMS-1MON-QXLP-GJHN-B717",
      domain: "chayanews.com"
    })
  });

  const valData1 = (await valRes1.json()) as ApiResponse;
  console.log("Validate Response for WPMS-1MON-QXLP-GJHN-B717:", JSON.stringify(valData1, null, 2));

  if (valData1.valid !== true || valData1.effective_quota !== 500 || valData1.remaining_quota !== 500) {
    console.error("FAIL: Test 1 expected effective_quota = 500 and remaining_quota = 500!");
    process.exit(1);
  }
  console.log("PASS: Test 1 verified (500 quota returned)");

  // Test 2: Newly Activated 1MON License
  console.log("\n--- TEST 2: Newly Activated 1MON License (newsite1mon.com) ---");
  const newKey1Mon = "WPMS-1MON-TEST-NEW1-5000";
  const newDomain1Mon = "newsite1mon.com";

  // Step A: Create order for 1MON license key
  console.log("Creating unactivated order for 1MON license key:", newKey1Mon);
  await fetch(`${API_BASE}/api/simulator/free-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "test1mon@example.com",
      tier: "1mon",
      license_key: newKey1Mon
    })
  });

  // Step B: Activate 1MON license
  const actRes2 = await fetch(`${API_BASE}/api/v1/license/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: newKey1Mon,
      domain: newDomain1Mon
    })
  });

  const actData2 = (await actRes2.json()) as ApiResponse;
  console.log("Activate Response for newly created 1MON:", JSON.stringify(actData2, null, 2));

  if (actData2.valid !== true || actData2.effective_quota !== 500 || actData2.remaining_quota !== 500) {
    console.error("FAIL: Test 2 Activate expected effective_quota = 500!");
    process.exit(1);
  }

  // Step C: Validate 1MON license
  const valRes2 = await fetch(`${API_BASE}/api/v1/license/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: newKey1Mon,
      domain: newDomain1Mon
    })
  });

  const valData2 = (await valRes2.json()) as ApiResponse;
  console.log("Validate Response for newly created 1MON:", JSON.stringify(valData2, null, 2));

  if (valData2.valid !== true || valData2.effective_quota !== 500 || valData2.remaining_quota !== 500) {
    console.error("FAIL: Test 2 Validate expected effective_quota = 500!");
    process.exit(1);
  }
  console.log("PASS: Test 2 verified (Newly activated 1MON gets 500 quota)");

  // Test 3: 3DAY Trial License
  console.log("\n--- TEST 3: 3DAY Trial License (trialsite3day.com) ---");
  const key3Day = "WPMS-3DAY-TEST-TRIAL-3000";
  const domain3Day = "trialsite3day.com";

  // Step A: Create order for 3DAY license key
  console.log("Creating unactivated order for 3DAY license key:", key3Day);
  await fetch(`${API_BASE}/api/simulator/free-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "test3day@example.com",
      tier: "3day",
      license_key: key3Day
    })
  });

  // Step B: Activate 3DAY license
  const actRes3 = await fetch(`${API_BASE}/api/v1/license/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: key3Day,
      domain: domain3Day
    })
  });

  const actData3 = (await actRes3.json()) as ApiResponse;
  console.log("Activate Response for 3DAY Trial:", JSON.stringify(actData3, null, 2));

  if (actData3.valid !== true || actData3.effective_quota !== 30 || actData3.remaining_quota !== 30) {
    console.error("FAIL: Test 3 Activate expected effective_quota = 30!");
    process.exit(1);
  }

  // Step C: Validate 3DAY license
  const valRes3 = await fetch(`${API_BASE}/api/v1/license/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: key3Day,
      domain: domain3Day
    })
  });

  const valData3 = (await valRes3.json()) as ApiResponse;
  console.log("Validate Response for 3DAY Trial:", JSON.stringify(valData3, null, 2));

  if (valData3.valid !== true || valData3.effective_quota !== 30 || valData3.remaining_quota !== 30) {
    console.error("FAIL: Test 3 Validate expected effective_quota = 30!");
    process.exit(1);
  }
  console.log("PASS: Test 3 verified (3DAY trial remains 30 quota)");

  console.log("\nALL TESTS PASSED SUCCESSFULLY!");
  process.exit(0);
}

testFullFlow().catch(err => {
  console.error("Error in test flow:", err);
  process.exit(1);
});
