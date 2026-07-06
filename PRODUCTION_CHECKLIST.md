# Live Production Acceptance Checklist (v1.3.0)
## Target: cPanel Node.js Hosting + Netlify Frontend

Use this document to verify your live deployment. Mark each item as **PASS** or **FAIL** after testing on `https://wpnewsmaster.netlify.app`.

---

### 1. Backend Infrastructure (cPanel)
| Test Performed | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- |
| **Health Check** (`/api/health`) | Returns `{"status":"ok", ...}` | | |
| **Version Check** (`/api/version`) | Returns `backend: "production-hosting"` | | |
| **Response Format** | Pure JSON (No HTML, No 302 Redirects) | | |
| **Startup File** | `app.js` loads `dist/server.cjs` correctly | | |

### 2. Netlify & Proxy Integration
| Test Performed | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- |
| **Version in Footer** | Shows `v1.3.0` and `Build prod-f4b2e8d` | | |
| **Proxy Verification** | Browser calls `/api/*` on Netlify domain | | |
| **Environment Variable** | `VITE_PRODUCTION_API_URL` is configured | | |

### 3. Core Functionality
| Test Performed | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- |
| **Admin Login** | Success with your `ADMIN_PASSWORD` | | |
| **Payment Initiation** | Redirects to PipraPay gateway | | |
| **License Generation** | Success after (simulated) payment callback | | |
| **Plan Sync** | Edits in Admin Dashboard reflect on Landing Page | | |

### 4. License & Cron System
| Test Performed | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- |
| **License Activation** | Plugin activates via License API | | |
| **Cron Registration** | Site appears in "Cron Registered Sites" list | | |
| **Cron Heartbeat** | "Last Ping" updates in real-time | | |
| **Unregister Cron** | Domain is removed from list on deactivation | | |

### 5. Security & Persistence
| Test Performed | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- |
| **CORS Check** | Only Netlify/Localhost can call the API | | |
| **JSON Persistence** | Data survives server restart (check `data/` permissions) | | |
| **Secrets Protection** | No `.env` or keys visible in public folders | | |

---

### 🚀 Final Deployment Instructions
1. **Build**: Run `npm run build` in this workspace.
2. **Download**: Zip the project (including `dist`, `app.js`, `package.json`).
3. **Upload**: Follow `CPANEL_GUIDE.md` to setup in cPanel.
4. **Verify**: Complete this checklist and report the results here.

**Current Project Status: [PENDING LIVE VERIFICATION]**
