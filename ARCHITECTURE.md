# WP NewsMaster - System Architecture

WP NewsMaster Admin Portal is a robust, lightweight, and modern React dashboard built using TypeScript and styled with Tailwind CSS. It is fully integrated with Firebase for Authentication and Firestore cloud database storage.

## 1. Directory Structure

```text
├── .env.example                 # Template for required environment variables
├── firebase-applet-config.json # Base config for local previews/builds
├── firestore.rules              # Firebase Security Rules for data isolation
├── package.json                 # Project dependencies and build scripts
├── vite.config.ts               # Vite bundler and asset configuration
├── src/
│   ├── App.tsx                  # Main client-side router and state orchestrator
│   ├── main.tsx                 # React application mount entry point
│   ├── index.css                # Global styles with Tailwind CSS directives
│   ├── plugin-files.ts          # Embedded source code files of the WordPress plugin
│   ├── components/              # Modular UI panels and page layouts
│   │   ├── AboutPage.tsx        # Standard informational page
│   │   ├── AdminCustomerRegistry.tsx # Admin customer overview
│   │   ├── AdminOrderManager.tsx # Admin order review, approvals, and metrics
│   │   ├── AdminPaymentSettings.tsx # Admin payment keys and Cloudinary uploads
│   │   ├── AdminSeoSettings.tsx # Metadata management panel
│   │   ├── CheckoutModal.tsx    # Plan selection and customer order submission
│   │   ├── ContactPage.tsx      # Customer support portal
│   │   ├── CustomerAuthModal.tsx # Authentication forms (Login/Signup/Recovery)
│   │   ├── CustomerDashboardPortal.tsx # Customer license lookup, stats, and download area
│   │   ├── DashboardConsole.tsx # Integrated Workspace / Console for simulated operations
│   │   ├── FileExplorer.tsx     # Custom browser view of WordPress plugin files
│   │   ├── Footer.tsx           # Layout footer
│   │   ├── LandingPage.tsx      # Main public-facing home sales page
│   │   ├── PublishedPosts.tsx   # Simulated auto-publisher active listings
│   │   ├── SystemHealthDashboard.tsx # Simulator system metrics, logging, and cron status
│   │   └── UserGuidePage.tsx    # Technical setup documentation
│   └── lib/                     # System service layers and utilities
│       ├── api-helper.ts        # Fetch wraps for production-ready API connectivity
│       ├── auth-service.ts      # Account creation, validation, and profile management
│       ├── firebase.ts          # Unified single-instance Firebase loader and validation
│       ├── order-service.ts     # Client order requests, history queries, and updates
│       ├── seed-service.ts      # Cloud database initializer with default settings & plans
│       └── simulator-service.ts # Core simulated backend handling license activation, crons, and logs
```

## 2. Shared Core Services

To preserve consistency, all services share the exact same Firebase credentials and initialization instance defined in `src/lib/firebase.ts`.

- **AuthService (`src/lib/auth-service.ts`)**: Direct wrapper over Firebase Auth and a custom `users` Firestore collection. Manages guest sessions, registration, login states, and account attributes.
- **OrderService (`src/lib/order-service.ts`)**: Client-facing CRUD operations on the `orders`, `invoices`, and `payments` Firestore collections.
- **SimulatorService (`src/lib/simulator-service.ts`)**: Implements simulated licensing pipelines, domain verification logic, cron trigger updates, system diagnostic logs, and plan structures.
- **SeedService (`src/lib/seed-service.ts`)**: Handles database seed injection. Safe to run multiple times, automatically populating default plans, initial configurations, and setup preferences.

## 3. Data Integrity & Collections

WP NewsMaster maintains robust document relationships inside Firestore:
- `users`: Customer profiles, system roles (`admin`, `customer`), and license limits.
- `plans`: Available subscriptions, trial patterns, pricing, limits, and order lists.
- `orders`: Purchase orders, billing addresses, submitted screenshots, and verification status.
- `licenses`: Issued licenses containing domains, expirations, plan associations, and activations.
- `invoices` & `payments`: Commercial records synchronized with user order status.
- `settings`: Cloud configurations for Cloudinary CDN, SEO values, and system parameters.

## 4. Component Boundaries

Each view component functions as an isolated presentation layer, depending purely on states fed by the main orchestrator (`src/App.tsx`) and standard services. They remain lightweight and clean, preventing memory leaks, and eliminating re-render triggers.
