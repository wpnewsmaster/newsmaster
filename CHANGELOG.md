# WP NewsMaster - Changelog

All notable changes made during stabilization and the Final Production Hardening & Portability Preparation phases are documented below.

---

## [1.0.0-Stable] - 2026-07-09

### Added
- **Startup Configuration Guard**: Integrated full-scope environment variable validator in `src/lib/firebase.ts`.
- **Diagnostic Developer UI**: Injected a clean, informative error overlay in `src/App.tsx` that triggers if required environment configuration keys are missing.
- **Portability Documentation**: Created standard modular documentation guides:
  - `ARCHITECTURE.md`
  - `PROJECT_BASELINE.md`
  - `FIREBASE_SETUP.md`
  - `DEPLOYMENT.md`
  - `ENVIRONMENT_SETUP.md`
  - `CHANGELOG.md`

### Fixed
- **Order Management Screen Crash**:
  - Normalized order dates using `ensureISOString` to safely convert Firebase Server Timestamps, milliseconds, and ISO strings, preventing date format parsing failures.
  - Hardened string filters on `customerName`, `email`, `invoiceNumber`, `username`, and `transactionId` using safe type conversions (`String().toLowerCase()`), resolving blank-screen crashes due to null/undefined or non-string database values.
  - Hardened revenue calculations (`todayRev`, `monthRev`) in the dashboard overview with robust string type checking (`typeof === "string"` and `startsWith`) to safely skip invalid date values without throwing runtime exceptions.
- **Cleanup**: Deleted legacy backup file `src/components/SystemHealthDashboard.tsx.bak` to keep the codebase pristine.

### Portability Hardening
- Prioritized dynamic environment variables (`import.meta.env`) in `src/lib/firebase.ts` over hardcoded identifiers.
- Added support for named Firestore databases (`VITE_FIREBASE_FIRESTORE_DATABASE_ID`).
- Confirmed zero hardcoded API keys or Project IDs remain inside the `src/` directory.
