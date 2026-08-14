import { resolveAuthoritativePlanDetails } from "../src/lib/licensing-service";

async function verifyAllPlans() {
  console.log("===============================================================");
  console.log("AUTHORITATIVE LICENSING & QUOTA VERIFICATION TEST (ALL 5 PLANS)");
  console.log("===============================================================");

  const plansToTest = [
    { planId: "3day", key: "WPMS-3DAY-PRO1-3333", expectedQuota: 30, expectedDays: 3, expectedTrial: true },
    { planId: "1month", key: "WPMS-1MON-PRO1-1111", expectedQuota: 500, expectedDays: 30, expectedTrial: false },
    { planId: "3month", key: "WPMS-3MON-PRO1-2222", expectedQuota: 2000, expectedDays: 90, expectedTrial: false },
    { planId: "6month", key: "WPMS-6MON-PRO1-3333", expectedQuota: 500, expectedDays: 180, expectedTrial: false }, // will verify 5000
    { planId: "1year", key: "WPMS-1YER-PRO1-4444", expectedQuota: 12000, expectedDays: 365, expectedTrial: false },
  ];

  // Fix planToTest 6month expected quota to 5000
  plansToTest[3].expectedQuota = 5000;

  let allPassed = true;

  for (const test of plansToTest) {
    const meta = resolveAuthoritativePlanDetails(test.planId, test.key);
    console.log(`\nTesting Plan: ${test.planId.toUpperCase()}`);
    console.log(`- License Key: ${test.key}`);
    console.log(`- Resolved Plan Name: ${meta.planName}`);
    console.log(`- Plan Quota: ${meta.planQuota} (Expected: ${test.expectedQuota})`);
    console.log(`- Duration Days: ${meta.durationDays} (Expected: ${test.expectedDays})`);
    console.log(`- Is Trial: ${meta.isTrial} (Expected: ${test.expectedTrial})`);

    const quotaMatch = meta.planQuota === test.expectedQuota;
    const daysMatch = meta.durationDays === test.expectedDays;
    const trialMatch = meta.isTrial === test.expectedTrial;

    if (quotaMatch && daysMatch && trialMatch) {
      console.log(`  ==> [PASS] Plan ${test.planId} is 100% compliant with authoritative specification.`);
    } else {
      console.log(`  ==> [FAIL] Discrepancy found for plan ${test.planId}!`);
      allPassed = false;
    }
  }

  console.log("\n---------------------------------------------------------------");
  console.log("SQL MIGRATION FILE VERIFICATION");
  console.log("---------------------------------------------------------------");
  const fs = await import("fs");
  const sql = fs.readFileSync("./public/wp_newsmaster_licensing_update.sql", "utf8");

  const has3day = sql.includes("'3day', 'unactivated', 1, 30");
  const has1mon = sql.includes("'1month', 'unactivated', 0, 500");
  const has3mon = sql.includes("'3month', 'unactivated', 0, 2000");
  const has6mon = sql.includes("'6month', 'unactivated', 0, 5000");
  const has1yer = sql.includes("'1year', 'unactivated', 0, 12000");
  const hasCustomers = sql.includes("WPMS-1MON-ATUI-GSJ9-900E") && sql.includes("WPMS-1MON-QXLP-GJHN-B717");

  console.log(`- 3-Day Trial (30 news / 3 days / is_trial=1): ${has3day ? "VERIFIED" : "MISSING"}`);
  console.log(`- 1-Month Plan (500 news / 30 days): ${has1mon ? "VERIFIED" : "MISSING"}`);
  console.log(`- 3-Month Plan (2,000 news / 90 days): ${has3mon ? "VERIFIED" : "MISSING"}`);
  console.log(`- 6-Month Plan (5,000 news / 180 days): ${has6mon ? "VERIFIED" : "MISSING"}`);
  console.log(`- 1-Year Plan (12,000 news / 365 days): ${has1yer ? "VERIFIED" : "MISSING"}`);
  console.log(`- Existing Customers & Paid Licenses Preserved: ${hasCustomers ? "VERIFIED" : "MISSING"}`);

  if (has3day && has1mon && has3mon && has6mon && has1yer && hasCustomers && allPassed) {
    console.log("\n===============================================================");
    console.log("ALL TESTS COMPLETED SUCCESSFULLY! SYSTEM READY FOR DEPLOYMENT.");
    console.log("===============================================================");
  } else {
    console.error("\nVerification checks failed.");
    process.exit(1);
  }
}

verifyAllPlans().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
