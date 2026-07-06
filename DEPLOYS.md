# Final Production Migration to Own Hosting (v1.3.0)

Your application is now ready for a full-scale production deployment on your own server (VPS/Node Hosting). This backend will handle all payments, licenses, and API requests independently.

## Phase 1: Server Requirements
- **Runtime**: Node.js 20+
- **Process Manager**: PM2
- **Reverse Proxy**: Nginx (for SSL/HTTPS)
- **SSL**: Required (e.g. Let's Encrypt)

## Phase 2: Backend Deployment
1. **Upload Files**: Transfer the project to your server.
2. **Install & Build**:
   ```bash
   npm install
   npm run build
   ```
3. **Configure Environment**: Create `.env` from `.env.example`.
4. **Start with PM2**:
   ```bash
   pm2 start ecosystem.config.cjs --env production
   ```

## Phase 3: Netlify Integration
1. **Netlify Environment Variables**:
   - `VITE_PRODUCTION_API_URL`: `https://your-api-domain.com` (Your actual server URL)
2. **Proxy**: The build process will automatically generate a `_redirects` file that proxies `/api/*` to your new server.

## Phase 4: Verification (Live Check)
Call these endpoints on your LIVE domain to confirm:
- `https://wpnewsmaster.netlify.app/api/health` -> Should return JSON status 200.
- `https://wpnewsmaster.netlify.app/api/version` -> Should show v1.3.0 and `backend: "production-hosting"`.

## Security Features Added
- **Helmet**: Production-grade security headers.
- **CORS**: Restricted to your Netlify domain.
- **Rate Limiting**: Protects your API from abuse (100 req/15min).
- **Graceful Shutdown**: Handled via PM2/Node SIGTERM.

