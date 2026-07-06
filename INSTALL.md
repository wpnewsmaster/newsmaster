# Production Installation Guide

Follow these steps to install the WP NewsMaster backend on your own server.

## 1. Prerequisites
- Node.js 20+ installed
- Nginx installed
- PM2 installed (`npm install -g pm2`)

## 2. Setup
1. Upload your project files to the server (e.g., `/var/www/wp-newsmaster`).
2. Create your `.env` file from `.env.example`.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Build the project:
   ```bash
   npm run build
   ```

## 3. Start Application
```bash
pm2 start ecosystem.config.cjs --env production
pm2 save
```

## 4. Nginx Configuration
Add this to your Nginx site configuration (usually in `/etc/nginx/sites-available/default`):

```nginx
server {
    server_name your-api-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```
