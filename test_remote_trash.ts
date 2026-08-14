import fetch from "node-fetch";

const API_BASE = "https://chayanews.com/newsmaster/api/v1";
const ADMIN_SECRET = process.env.ADMIN_SECRET_KEY || "WPMS_ADMIN_SECRET_KEY_CHANGE_ME";

const actions = [
  "trash",
  "move_to_trash",
  "trash_license",
  "soft_delete",
  "soft_delete_license",
  "move_trash",
  "suspend",
  "update_status",
  "adjust_quota",
  "extend_expiry"
];

async function testActions() {
  for (const act of actions) {
    console.log(`Testing action: '${act}'...`);
    const res = await fetch(`${API_BASE}/admin/licenses.php`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${ADMIN_SECRET}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action: act, license_id: "WPMS-3DAY-TRIAL-I57CDFGD1O" })
    });
    console.log(`-> '${act}' response [${res.status}]:`, await res.text());
  }
}

testActions().catch(console.error);
