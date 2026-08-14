import fetch from "node-fetch";

const API_BASE = "https://chayanews.com/newsmaster/api/v1";
const ADMIN_SECRET = process.env.ADMIN_SECRET_KEY || "WPMS_ADMIN_SECRET_KEY_CHANGE_ME";

async function inspectDb() {
  const adminRes = await fetch(`${API_BASE}/admin/licenses.php`, {
    headers: { "Authorization": `Bearer ${ADMIN_SECRET}` }
  });
  const data = (await adminRes.json()) as any;
  if (!data.success) {
    console.error("Admin fetch failed:", data);
    return;
  }

  const licenses = data.licenses || [];
  console.log(`Total licenses in DB: ${licenses.length}`);

  const trials = licenses.filter((l: any) => l.is_trial == 1 || l.plan_id === '3day');
  console.log("\n=== ALL TRIAL LICENSES IN LIVE DB ===");
  trials.forEach((t: any) => {
    console.log({
      id: t.id,
      license_key: t.license_key,
      status: t.status,
      total_quota: t.total_quota,
      used_quota: t.used_quota,
      expires_at: t.expires_at,
      bound_sites: t.bound_sites
    });
  });
}

inspectDb().catch(console.error);
