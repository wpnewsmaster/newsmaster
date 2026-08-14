import { LicensingService, normalizeDomainName } from "./src/lib/licensing-service";
import { resolveAuthoritativePlanDetails } from "./src/lib/licensing-service";

async function runAudit() {
  console.log("==========================================================");
  console.log("PAID LICENSE DOMAIN TRANSFER FORENSIC AUDIT & VERIFICATION");
  console.log("==========================================================\n");

  const paidPlans = [
    { planId: "1month", name: "1 Month Premium", key: "WPMS-1MON-PRO1-1111", expectedQuota: 500 },
    { planId: "3month", name: "3 Months Premium", key: "WPMS-3MON-PRO1-2222", expectedQuota: 2000 },
    { planId: "6month", name: "6 Months Premium", key: "WPMS-6MON-PRO1-3333", expectedQuota: 5000 },
    { planId: "1year",  name: "1 Year Premium", key: "WPMS-1YER-PRO1-4444", expectedQuota: 12000 },
  ];

  for (const plan of paidPlans) {
    console.log(`----------------------------------------------------------`);
    console.log(`AUDITING PLAN: ${plan.name} (${plan.planId})`);
    console.log(`License Key: ${plan.key}`);
    console.log(`----------------------------------------------------------`);

    const domainA = `site-a-${plan.planId}.com`;
    const domainB = `site-b-${plan.planId}.com`;

    // Step 1: Initial Activation on Domain A via PHP API Endpoint or TS Service
    const urlBase = "http://localhost:3000";
    
    console.log(`[1] Activating on Domain A (${domainA})...`);
    const actARes = await fetch(`${urlBase}/api/v1/license/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ license_key: plan.key, domain: domainA })
    });
    const actA = await actARes.json();
    console.log("    Activate Domain A Result:", {
      success: actA.success,
      status: actA.status,
      bound_domain: actA.bound_domain,
      total_quota: actA.effective_quota ?? actA.total_quota,
      remaining_quota: actA.remaining_quota,
      expires_at: actA.expires_at
    });

    const originalExpiresAt = actA.expires_at;
    const initialTotalQuota = actA.effective_quota ?? actA.total_quota;

    // Step 2: Quota Consumption on Domain A (15 units)
    console.log(`\n[2] Consuming 15 news units on Domain A (${domainA})...`);
    const consumeUnits = 15;
    let consumeA: any = null;
    for (let i = 0; i < consumeUnits; i++) {
      const cRes = await fetch(`${urlBase}/api/v1/license/consume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ license_key: plan.key, request_id: `req_${plan.planId}_A_${i}`, domain: domainA, units: 1 })
      });
      consumeA = await cRes.json();
    }
    console.log("    Quota Consumption Result on Domain A:", {
      success: consumeA.success,
      used_quota: consumeA.used_quota,
      remaining_quota: consumeA.remaining_quota
    });

    // Step 3: Deactivate from Domain A
    console.log(`\n[3] Deactivating from Domain A (${domainA})...`);
    const deactRes = await fetch(`${urlBase}/api/v1/license/deactivate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ license_key: plan.key, domain: domainA })
    });
    const deact = await deactRes.json();
    console.log("    Deactivate Result:", {
      success: deact.success,
      message: deact.message,
      remaining_quota: deact.remaining_quota
    });

    // Step 4: Transfer / Activate on Domain B
    console.log(`\n[4] Activating on Domain B (${domainB}) [DOMAIN TRANSFER]...`);
    const actBRes = await fetch(`${urlBase}/api/v1/license/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ license_key: plan.key, domain: domainB })
    });
    const actB = await actBRes.json();
    console.log("    Activate Domain B Result:", {
      success: actB.success,
      status: actB.status,
      bound_domain: actB.bound_domain,
      used_quota: actB.used_quota,
      remaining_quota: actB.remaining_quota,
      total_quota: actB.effective_quota ?? actB.total_quota,
      expires_at: actB.expires_at
    });

    // Step 5: Assertions & Verification of Preserved Metrics
    const preservedUsed = actB.used_quota === 15;
    const preservedRemaining = actB.remaining_quota === (initialTotalQuota - 15);
    const preservedExpiry = actB.expires_at === originalExpiresAt;
    const boundToB = actB.bound_domain === domainB;

    console.log("\n[5] TRANSFER VERIFICATION VERDICT:");
    console.log(`    - Bound Domain updated to ${domainB}: ${boundToB ? "PASSED" : "FAILED"}`);
    console.log(`    - Used Quota Preserved (15): ${preservedUsed ? "PASSED" : "FAILED"} (Actual: ${actB.used_quota})`);
    console.log(`    - Remaining Quota Preserved (${initialTotalQuota - 15}): ${preservedRemaining ? "PASSED" : "FAILED"} (Actual: ${actB.remaining_quota})`);
    console.log(`    - Original Expiration Preserved (${originalExpiresAt}): ${preservedExpiry ? "PASSED" : "FAILED"} (Actual: ${actB.expires_at})`);

    // Step 6: Validate Domain A (should fail DOMAIN_MISMATCH) vs Domain B (should succeed ACTIVE)
    console.log(`\n[6] Cross-Domain Validation Check:`);
    const valARes = await fetch(`${urlBase}/api/v1/license/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ license_key: plan.key, domain: domainA })
    });
    const valA = await valARes.json();
    console.log(`    - Domain A Validation: valid=${valA.valid}, status=${valA.status} (Expected: DOMAIN_MISMATCH / valid=false)`);

    const valBRes = await fetch(`${urlBase}/api/v1/license/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ license_key: plan.key, domain: domainB })
    });
    const valB = await valBRes.json();
    console.log(`    - Domain B Validation: valid=${valB.valid}, status=${valB.status} (Expected: ACTIVE / valid=true)`);

    // Step 7: Consume additional news on Domain B
    console.log(`\n[7] Consuming 5 additional news units on Domain B (${domainB})...`);
    let consumeB: any = null;
    for (let i = 0; i < 5; i++) {
      const cRes = await fetch(`${urlBase}/api/v1/license/consume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ license_key: plan.key, request_id: `req_${plan.planId}_B_${i}`, domain: domainB, units: 1 })
      });
      consumeB = await cRes.json();
    }
    console.log("    Consumption Result on Domain B:", {
      success: consumeB.success,
      used_quota: consumeB.used_quota,
      remaining_quota: consumeB.remaining_quota
    });
    console.log(`    - Accumulated Used Quota (20): ${consumeB.used_quota === 20 ? "PASSED" : "FAILED"}\n`);
  }

  // Step 8: Verify Free Trial NON-TRANSFERABILITY
  console.log("----------------------------------------------------------");
  console.log("FREE TRIAL NON-TRANSFERABILITY AUDIT");
  console.log("License Key: WPMS-3DAY-PRO1-3333");
  console.log("----------------------------------------------------------");

  const trialKey = "WPMS-3DAY-PRO1-3333";
  const trialDomainA = "freetrial-owner-site.com";
  const trialDomainB = "freetrial-attacker-site.com";

  console.log(`[1] Activating Free Trial on Domain A (${trialDomainA})...`);
  const tActARes = await fetch(`http://localhost:3000/api/v1/license/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ license_key: trialKey, domain: trialDomainA })
  });
  const tActA = await tActARes.json();
  console.log("    Trial Activate Domain A Result:", { success: tActA.success, status: tActA.status });

  console.log(`\n[2] Deactivating Free Trial from Domain A (${trialDomainA})...`);
  await fetch(`http://localhost:3000/api/v1/license/deactivate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ license_key: trialKey, domain: trialDomainA })
  });

  console.log(`\n[3] Attempting Transfer of Free Trial to Domain B (${trialDomainB})...`);
  const tActBRes = await fetch(`http://localhost:3000/api/v1/license/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ license_key: trialKey, domain: trialDomainB })
  });
  const tActB = await tActBRes.json();
  console.log("    Trial Transfer to Domain B Result:", {
    success: tActB.success,
    status: tActB.status,
    message: tActB.message || tActB.error
  });

  const trialRejected = !tActB.success && (tActB.status === "REJECTED" || tActB.status === "TRIAL_ALREADY_USED");
  console.log(`\n    - Free Trial Transfer Rejection: ${trialRejected ? "PASSED (Strictly Non-Transferable)" : "FAILED"}`);

  console.log("==========================================================");
  console.log("AUDIT COMPLETE");
  console.log("==========================================================");
}

runAudit().catch(console.error);
