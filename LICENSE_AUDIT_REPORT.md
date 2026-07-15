# WP NewsMaster Licensing System Audit Report

## Phase 1 – Audit (Current State)

**1. License activation**
* ⚠ **Partially implemented**
* **Why:** The plugin handles local activation but blindly trusts the license key string format to grant access. It sends a registration ping to the server (`/api/license/register-cron`), but it completely **ignores** the server's response. It activates locally even if the server rejects it or is unreachable.

**2. License deactivation**
* ⚠ **Partially implemented**
* **Why:** The plugin wipes the local `wp_options` correctly, but the server-side endpoint (`/api/license/unregister-cron`) is a placeholder that only logs a message. It does not unbind the domain or update the server status.

**3. Domain binding**
* ⚠ **Partially implemented**
* **Why:** The server's `bindLicenseDomain` function correctly binds the domain on first use and rejects mismatched domains. However, because the plugin ignores the server's response, the plugin will still activate locally even if the server rejects the domain.

**4. License validation**
* ❌ **Incorrect implementation**
* **Why:** There is no recurring server validation. The plugin relies entirely on a locally stored option `ainap_license_status`. Any user can modify their database to set this to `active`.

**5. Subscription duration**
* ❌ **Incorrect implementation**
* **Why:** The plugin parses the license key string (e.g., if it contains `1MON` or `LIFE`) to determine the plan duration. The server does not dictate the duration.

**6. Expiry calculation**
* ❌ **Incorrect implementation**
* **Why:** Expiry is calculated locally as `current_time + plan_duration`. Because of this, reactivating the license locally resets the expiry to a fresh term.

**7. Remaining days calculation**
* ❌ **Incorrect implementation**
* **Why:** The plugin calculates remaining time based on the local expiry date. Since the expiry date resets upon reactivation, the remaining days can be infinitely extended.

**8. Reactivation logic**
* ❌ **Incorrect implementation**
* **Why:** Reactivating on the same domain works on the server, but locally, it overwrites `active_date` and `expiry` with fresh dates, granting endless extensions.

**9. Trial logic**
* ⚠ **Partially implemented**
* **Why:** 3-Day trials are handled locally by string matching (`3DAY`). It lacks server-side enforcement.

**10. Installation ID**
* ❌ **Missing**
* **Why:** The system currently relies solely on the `domain`. No unique `installation_id` is generated or verified. Spoofing the domain locally (e.g., via `hosts` file) allows unauthorized local use.

**11. Server-side validation**
* ⚠ **Partially implemented**
* **Why:** The server properly tracks quota (`consumeNewsQuota`) and domain binding, but it lacks a strong `expiresAt` implementation and doesn't enforce active status via a validation endpoint.

**12. Firestore/Database schema**
* ⚠ **Partially implemented**
* **Why:** The `orders` collection exists and tracks `licenseKey`, `boundDomain`, `status`, `aiQuota`, and `usedNews`. However, the critical fields `expiresAt`, `installation_id`, and `signature` are entirely missing.

**13. API endpoints**
* ⚠ **Partially implemented**
* **Why:** Server has `register-cron`, `consume`, etc., but lacks a dedicated `activate` endpoint that returns a signed expiry payload, and lacks a recurring `validate` endpoint.

**14. WordPress plugin license manager**
* ❌ **Incorrect implementation**
* **Why:** The `class-license-manager.php` is entirely client-authoritative. The server acts as a passive logger rather than the source of truth.

**15. Cron/license verification**
* ❌ **Missing**
* **Why:** No background job exists in WordPress to periodically ping the server and verify if the license was revoked or expired.

**16. Security checks**
* ❌ **Missing**
* **Why:** The plugin relies entirely on easily editable local `wp_options` and does not verify server signatures.

---

## Phase 2 – Comparison Against Production Requirements

1. **One License = One Website:** Fails. Server checks this, but the plugin ignores the server's rejection.
2. **Activation Date Must Never Reset:** Fails. Plugin resets `active_date` on every local activation.
3. **Expiry Date Must Never Reset:** Fails. Plugin calculates a fresh `expiry` date on every local activation.
4. **Countdown Must Continue:** Fails. Since expiry resets, countdown resets.
5. **Deactivation:** Fails. Server deactivation endpoint doesn't unbind or preserve state correctly, though the requirement says "only disable the current installation", which it locally does by wiping options, but the server doesn't record the deactivation.
6. **Reactivation:** Fails. Reactivating resets the expiry date.
7. **Different Website:** Fails. Server rejects it, but plugin activates anyway.
8. **Server Authority:** Fails. Plugin is the current authority.
9. **Database Safety:** Fails. `expiresAt`, `installation_id`, `signature` are missing.
10. **Security Review:** Highly vulnerable (see Phase 3).

---

## Phase 3 – Gap Analysis & Security Review

### 1. Existing Implementation Summary
The current system is a "trust-the-client" model. The plugin parses the license string, assigns itself an expiry, stores it locally, and tells the server "I activated." The server tracks usage quota and domains, but the plugin doesn't care if the server rejects the domain.

### 2. What Already Works
* The UI for entering license keys exists.
* The server successfully generates free licenses.
* The server accurately binds a license to the first domain it sees (`bindLicenseDomain`).
* The server correctly enforces AI quota tracking via `consumeNewsQuota`.

### 3. What Should Be Preserved
* The existing API routes for `consume`, `reset`, `upgrade`.
* The `orders` Firestore collection structure (we will just add new fields to it).
* The UI forms and generic layout in the WordPress plugin settings.
* The quota consumption logic.

### 4. What Is Unsafe
* Trusting the plugin to calculate expiry dates.
* Ignoring the HTTP response of `/api/license/register-cron`.
* Relying solely on `get_option( 'ainap_license_status' ) === 'active'` without a server cryptographic signature or periodic background verification.

### 5. What Is Missing
* **Server-side Expiry Tracking:** The server needs to calculate `expiresAt` upon first activation and never change it.
* **Installation ID:** A unique GUID per WordPress installation to prevent domain spoofing.
* **Server Authority:** The `/api/license/activate` endpoint must return the `expiresAt`, `activatedAt`, and a status, and the plugin MUST enforce it.
* **Periodic Validation:** A WordPress WP-Cron job to check license validity daily.

### 6. Potential Security Vulnerabilities (Exploits)
* **Infinite Extension Exploit:** A user can deactivate and reactivate the plugin to reset their expiry date indefinitely.
* **Domain Bypass Exploit:** A user can use a license on multiple domains because the plugin ignores the server's `boundDomain` rejection error.
* **Offline Bypass Exploit:** A user can block outgoing HTTP requests to the license server, and the plugin will still activate successfully locally.
* **Database Edit Exploit:** A user can manually edit `wp_options` to set `ainap_license_status` to `active` and grant themselves lifetime access.

### 7. Recommended Improvements
1. **Refactor Server `bindLicenseDomain`:** Rename to a formal `activate` endpoint. It must calculate `expiresAt` on first use and return it.
2. **Implement Installation IDs:** The plugin must generate a random UUID on first install, save it, and send it with every request.
3. **Strict Client Enforcement:** The plugin `activate` method must read the server's JSON response. If `success: false`, it must immediately fail and show the server's error message.
4. **Server-provided Expiry:** The plugin must store the `expiresAt` provided by the server, not calculate it locally.
5. **Periodic Background Check:** Implement a daily WP-Cron event to ping a new `/api/license/validate` endpoint. If the server says inactive or expired, downgrade the plugin automatically.

### 8. Files That Will Require Modification
* `src/lib/simulator-service.ts` (Server logic)
* `server.ts` (API Endpoints)
* `extracted_plugin_local/wp-newsmaster/includes/class-license-manager.php` (Client logic)

### 9. Upgradability
**Yes**, this can be upgraded without breaking existing customers. We can migrate existing `orders` by computing their `expiresAt` based on their `createdAt` and `planId` if missing, or default existing active licenses to their current state. We must ensure legacy `register-cron` endpoint redirects or maps correctly if needed, but since we have control of both the plugin and the server, we can upgrade them simultaneously.

---

**STATUS:** Audit complete. Waiting for approval before making any code changes.
