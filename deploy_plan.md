# 🚀 100% Automated Zero-Touch Deployment Guide — Sydney Funeral Printing V2

> **Zero Server Commands Needed**: You do not need to SSH into the server or run commands manually. 
> Pushing to the `main` branch on GitHub will automatically set up Docker, Nginx, SSL, Self-Hosted MongoDB, Local Media Storage, and launch the site live!

---

## 📋 Status Checklist

- [x] **Step 1: Domain DNS** ➡️ `sydneyfuneralprinting.com.au` points to `76.13.22.47`
- [x] **Step 2: GitHub Repository Secrets** ➡️ Added all 17 secrets
- [x] **Step 3: GitHub Repository Variables** ➡️ Added `DOMAIN`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`
- [ ] **Step 4: Push to GitHub** ➡️ Trigger the automated deployment

---

## 🔒 Your GitHub Configuration Summary

### Secrets Configured (17 total):
- `VPS_HOST`: `*(configured in GitHub Secrets)*`
- `VPS_USER`: `deploy` (or `root` on initial host)
- `VPS_PASSWORD` / `VPS_SSH_KEY`: *(configured in GitHub Secrets)*
- `VPS_PORT`: `22`
- `MONGO_PASSWORD`: *(configured)*
- `JWT_SECRET`: *(configured)*
- `JWT_REFRESH_SECRET`: *(configured)*
- `SUPER_ADMIN_EMAIL`: `admin@sydneyfuneralprinting.com.au`
- `SUPER_ADMIN_PASSWORD`: *(configured in GitHub Secrets)*
- `EMAIL_FROM`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_PORT`, `EMAIL_HOST`: *(configured)*
- `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`: *(configured)*

### Variables Configured (3 total):
- `DOMAIN`: `sydneyfuneralprinting.com.au`
- `NEXT_PUBLIC_SITE_URL`: `https://sydneyfuneralprinting.com.au`
- `NEXT_PUBLIC_API_URL`: `https://sydneyfuneralprinting.com.au/api/v1`

---

## 🚀 How to Deploy

Whenever you are ready to deploy, run from your local terminal:

```bash
git add .
git commit -m "feat: automated self-hosted deployment"
git push origin main
```

### ⚙️ What GitHub Actions Will Do Automatically:
1. **Build & Package**: Compiles the Next.js standalone frontend and Express backend into lean Docker images and pushes them to GHCR.
2. **Connect to VPS**: Connects securely to `76.13.22.47` as `root` using your `VPS_PASSWORD`.
3. **Auto-Bootstrap VPS**: Installs Docker Engine, Compose v2, Nginx, Certbot, and enables firewall rules (if fresh server).
4. **Auto-Generate Environment**: Creates `/srv/sfp/.env` with your MongoDB database connection, JWT tokens, Stripe keys, and SMTP settings.
5. **Auto-Provision SSL**: Automatically requests and installs a free Let's Encrypt SSL certificate for `sydneyfuneralprinting.com.au`.
6. **Launch Stack**: Starts **Self-Hosted MongoDB** (capped at 512MB RAM), **Backend API**, and **Next.js Frontend**.
7. **Persist Storage**: Safely mounts `sfp_mongo_data` for database records and `sfp_uploads` for local media files.
8. **Automate Maintenance**: Sets up daily compressed database backups to `/srv/backups/mongo/` with 7-day auto-rotation and prunes dangling Docker images.