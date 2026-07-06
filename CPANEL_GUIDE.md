# cPanel Node.js Deployment Guide (v1.3.0)

Follow these exact steps to deploy WP NewsMaster on your cPanel hosting.

## 1. Prepare for Upload
1. Run `npm run build` locally (in AI Studio).
2. The `dist` folder and `app.js` are the most important files.
3. Zip the following files/folders:
   - `dist/`
   - `scripts/` (for Netlify redirects)
   - `src/` (required for some dynamic lookups)
   - `data/` (create an empty folder if it doesn't exist)
   - `app.js`
   - `package.json`
   - `package-lock.json`
   - `.env.example`

## 2. cPanel Setup
1. Log in to cPanel.
2. Go to **Setup Node.js App**.
3. Click **Create Application**.
4. Set **Node.js version** to 20 or 22.
5. Set **Application root** to a folder (e.g., `api.deshnetrow.com`).
6. Set **Application URL** to your desired subdomain/domain.
7. Set **Application startup file** to `app.js`.
8. Click **Create**.

## 3. Upload and Install
1. Use **File Manager** to upload your Zip file to the Application Root folder.
2. Extract the Zip file.
3. Go back to **Setup Node.js App**.
4. Click the **Edit** icon for your app.
5. Click **Run NPM Install**. Wait for it to finish.
6. Scroll down to **Environment variables** and add:
   - `NODE_ENV`: `production`
   - `PORT`: `3000` (or leave empty if cPanel handles it)
   - `ADMIN_PASSWORD`: [Your Password]
   - `JWT_SECRET`: [Random String]
   - `LICENSE_SECRET`: [Random String]
   - `FRONTEND_URL`: `https://wpnewsmaster.netlify.app`
   - `GEMINI_API_KEY`: [Your Key]
   - `PIPRAPAY_API_KEY`: [Your Key]

## 4. Netlify Configuration
1. Go to **Netlify Dashboard** > Site Settings.
2. Update `VITE_PRODUCTION_API_URL` to your cPanel URL (e.g., `https://api.deshnetrow.com`).
3. Trigger a new deploy.

## 5. Verification Checklist
- [ ] Visit `https://your-domain.com/api/health` -> Must return `{"status":"ok"}`.
- [ ] Visit `https://your-domain.com/api/version` -> Must show `backend: "production-hosting"`.
- [ ] Check Login: Try logging in to the Admin Dashboard from the Netlify site.
- [ ] Check Payment: Try initiating a test checkout.
