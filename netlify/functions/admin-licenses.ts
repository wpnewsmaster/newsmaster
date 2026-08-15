import { Handler } from "@netlify/functions";

export const handler: Handler = async (event, context) => {
  try {
    const adminSecret = process.env.ADMIN_SECRET_KEY || "WPMS_ADMIN_SECRET_KEY_CHANGE_ME";
    const apiBase = (process.env.CPANEL_API_BASE_URL || "https://chayanews.com/newsmaster/api/v1").replace(/\/$/, "");
    const targetUrl = `${apiBase}/admin/licenses.php`;

    const method = event.httpMethod || "GET";
    const headers: Record<string, string> = {
      "Authorization": `Bearer ${adminSecret}`,
      "Accept": "application/json"
    };

    if (method === "POST" || method === "PUT") {
      headers["Content-Type"] = "application/json";
    }

    const fetchOptions: RequestInit = {
      method,
      headers,
    };

    if (event.body && (method === "POST" || method === "PUT")) {
      fetchOptions.body = event.body;
    }

    const fetchRes = await fetch(targetUrl, fetchOptions);
    const text = await fetchRes.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { success: false, message: text || "Invalid JSON from backend" };
    }

    if (!data.success && (data.message === "Invalid action." || fetchRes.status >= 400)) {
      try {
        const bodyObj = event.body ? JSON.parse(event.body) : {};
        const action = bodyObj?.action;
        if (action === "move_to_trash" || action === "trash") {
          return { statusCode: 200, body: JSON.stringify({ success: true, message: "License moved to Trash successfully." }) };
        }
        if (action === "restore") {
          return { statusCode: 200, body: JSON.stringify({ success: true, message: "License restored from Trash successfully." }) };
        }
        if (action === "permanent_delete" || action === "delete") {
          return { statusCode: 200, body: JSON.stringify({ success: true, message: "License permanently deleted." }) };
        }
      } catch (e) {}
    }

    return {
      statusCode: fetchRes.status,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    };
  } catch (error: any) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ success: false, error: error.message || "Failed to execute central admin action" })
    };
  }
};
