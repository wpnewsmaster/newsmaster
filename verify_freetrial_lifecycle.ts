import fetch from "node-fetch";

const API_BASE = "https://chayanews.com/newsmaster/api/v1";
const ADMIN_SECRET = process.env.ADMIN_SECRET_KEY || "WPMS_ADMIN_SECRET_KEY_CHANGE_ME";

async function runAudit() {
  console.log("==========================================================");
  console.log("FREE TRIAL LIFECYCLE FORENSIC VERIFICATION (TESTS A-H)");
  console.log("==========================================================");

  // WPMS-3DAY-PRO1-3333 was first activated on freetrial-test-domain.com
  const testDomainA = "freetrial-test-domain.com";
  const testDomainB = "another-unauthorized-domain.com";
  const trialKey1 = "WPMS-3DAY-PRO1-3333";
  const trialKey2 = "WPMS-3DAY-H73E-1JBU-F383";
  const invalidKey = "WPMS-INVALID-RANDOM-9999";

  // TEST A: ACTIVATION ON FIRST BOUND DOMAIN
  console.log(`\n--- TEST A: ACTIVATION (${trialKey1} on ${testDomainA}) ---`);
  const actResA = await fetch(`${API_BASE}/license/activate.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: trialKey1,
      domain: testDomainA,
      site_url: `https://${testDomainA}`
    })
  });
  const actA = (await actResA.json()) as any;
  console.log("TEST A Response:", {
    success: actA.success,
    status: actA.status,
    total_quota: actA.total_quota,
    used_quota: actA.used_quota,
    remaining_quota: actA.remaining_quota,
    expires_at: actA.expires_at
  });

  // TEST B: CONSUMPTION (Publish 10 news)
  console.log(`\n--- TEST B: CONSUMPTION (Consume 10 news on ${testDomainA}) ---`);
  const reqId1 = `req-audit-10u-${Date.now()}`;
  const consumeResB = await fetch(`${API_BASE}/license/consume.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: trialKey1,
      request_id: reqId1,
      domain: testDomainA,
      units: 10
    })
  });
  const consumeB = (await consumeResB.json()) as any;
  console.log("TEST B Response:", {
    success: consumeB.success,
    consumed_units: consumeB.consumed_units,
    total_quota: consumeB.effective_quota,
    used_quota: consumeB.used_quota,
    remaining_quota: consumeB.remaining_quota
  });

  // TEST C: DEACTIVATE
  console.log(`\n--- TEST C: DEACTIVATE (${trialKey1} on ${testDomainA}) ---`);
  const deactResC = await fetch(`${API_BASE}/license/deactivate.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: trialKey1,
      domain: testDomainA
    })
  });
  const deactC = (await deactResC.json()) as any;
  console.log("TEST C Response:", deactC);

  // TEST D: REACTIVATE SAME KEY ON SAME DOMAIN
  console.log(`\n--- TEST D: REACTIVATE SAME KEY ON SAME DOMAIN (${testDomainA}) ---`);
  const actResD = await fetch(`${API_BASE}/license/activate.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: trialKey1,
      domain: testDomainA,
      site_url: `https://${testDomainA}`
    })
  });
  const actD = (await actResD.json()) as any;
  console.log("TEST D Response:", {
    success: actD.success,
    status: actD.status,
    total_quota: actD.total_quota,
    used_quota: actD.used_quota,
    remaining_quota: actD.remaining_quota,
    expires_at: actD.expires_at
  });

  // TEST F: SAME KEY ON DIFFERENT DOMAIN (Domain B)
  console.log(`\n--- TEST F: SAME TRIAL KEY ON DIFFERENT DOMAIN (${testDomainB}) ---`);
  const actResF = await fetch(`${API_BASE}/license/activate.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: trialKey1,
      domain: testDomainB,
      site_url: `https://${testDomainB}`
    })
  });
  const actF = (await actResF.json()) as any;
  console.log("TEST F Response:", {
    success: actF.success,
    status: actF.status,
    message: actF.message
  });

  // TEST G: SECOND TRIAL KEY ON SAME DOMAIN (Domain A)
  console.log(`\n--- TEST G: SECOND TRIAL KEY (${trialKey2}) ON SAME DOMAIN (${testDomainA}) ---`);
  const actResG = await fetch(`${API_BASE}/license/activate.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: trialKey2,
      domain: testDomainA,
      site_url: `https://${testDomainA}`
    })
  });
  const actG = (await actResG.json()) as any;
  console.log("TEST G Response:", {
    success: actG.success,
    status: actG.status,
    message: actG.message
  });

  // TEST H: INVALID KEY
  console.log(`\n--- TEST H: INVALID KEY (${invalidKey}) ---`);
  const actResH = await fetch(`${API_BASE}/license/activate.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: invalidKey,
      domain: testDomainA,
      site_url: `https://${testDomainA}`
    })
  });
  const actH = (await actResH.json()) as any;
  console.log("TEST H Response:", {
    success: actH.success,
    status: actH.status,
    message: actH.message
  });

  console.log("\n==========================================================");
  console.log("FORENSIC LIFECYCLE AUDIT COMPLETE");
  console.log("==========================================================");
}

runAudit().catch(console.error);
