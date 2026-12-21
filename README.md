# Msika ZW — e-Commerce Platform

Msika is a modern, high-performance, and feature-rich React e-Commerce application tailored for Zimbabwe. It features a complete customer storefront, a dedicated seller dashboard for managing listings and orders, and an administrative panel for approving applications.

This codebase is configured to run as a Single Page Application (SPA) powered by Vite, React, TypeScript, and Supabase.

---

## 🚀 Tech Stack

- **Frontend Core**: React 18 (with React Router v7)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Database / Auth**: Supabase (JS client SDK)
- **Tests**: Vitest
- **API backend**: Serverless functions (configured for Vercel/Node.js)

---

## 🔒 Domain Access Control (Domain Guard)

To protect the application's proprietary code, the app features an integrated **Domain Guard** (`src/app/components/DomainGuard.tsx`).

### How It Works:
- **Pre-authorized Domains**: The application executes automatically without credentials on:
  - Localhost / local networks (`localhost`, `127.0.0.1`, `192.168.*`, `*.local`)
  - Official hosting domains: `msika.shop` and `kawerifytech.com` (including their subdomains like `www.msika.shop`)
  - Vercel Preview Deployments: `*.vercel.app`
- **Unauthorized Domains**: If deployed on any other host, visitors are blocked by a premium **Access Denied** passcode gate.
- **Passcode Configuration**:
  - The default gate passcode is `kawerifytech2026`.
  - You can customize this by setting the `VITE_ACCESS_PASSCODE` variable in your production environment or `.env` file.
  - Successfully entering the code sets a verification flag in the visitor's `localStorage` and grants access.

---

## ⚙️ Environment Variables Setup

Create a `.env` file in the root directory by copying `.env.example`:

```bash
cp .env.example .env
```

Define the following environment variables:

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Frontend | Your Supabase project URL (from Settings → API). |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Your Supabase public anonymous key. |
| `VITE_ACCESS_PASSCODE` | Frontend | *(Optional)* Custom passcode for unauthorized domain access (defaults to `kawerifytech2026`). |
| `RESEND_API_KEY` | Serverless API | Your Resend API key, with sending access. |
| `EMAIL_FROM` | Serverless API | The address emails come from, on a domain verified in Resend. |
| `DELIVERY_API_KEY` | Serverless API | Delivery provider integration key. |
| `DELIVERY_WEBHOOK_SECRET` | Serverless API | Secret to verify delivery webhook payloads. |
| `EMAIL_WEBHOOK_SECRET` | Serverless API | Secret to verify inbound email webhook events. |
| `SENTRY_DSN` | Frontend | Sentry DSN key for client error tracking. |
| `SUPABASE_SERVICE_ROLE_KEY` | Serverless API | Supabase service role key (keep secret, server-side only). |

---

## 🛠️ Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Dev Server
Starts the local development server at `http://localhost:5175`.
```bash
npm run dev
```

### 3. Run Test Suite
Runs unit and endpoint tests using Vitest.
```bash
npm run test
# OR check once in CI mode
npm run test:ci
```

---

## 📦 Production Build & Deployment

### Build the Project
Compile TypeScript, lint, and bundle static assets into the `dist/` directory:
```bash
npm run build
```

---

### 🌐 Option A: Deploying to Hostinger (Apache)

1. Build the project locally or in your CI pipeline using `npm run build`.
2. Connect to your Hostinger files via **FTP/SFTP** or using the **Hostinger File Manager**.
3. Upload the *contents* of your `dist/` directory to your target website directory (typically `public_html/`).
4. **SPA URL Routing Support**:
   - Inside the `public` directory, we have configured a `.htaccess` file.
   - Vite copies this file directly into the root of `dist/` during building.
   - This file directs Hostinger's Apache server to fallback all sub-page requests (like `/shop`, `/checkout`, `/orders`) to `/index.html` where React Router handles routing natively. This ensures that reloading the page on any sub-page doesn't throw a "404 Not Found" error.
   
   **.htaccess content:**
   ```apache
   <IfModule mod_rewrite.c>
     RewriteEngine On
     RewriteBase /
     RewriteRule ^index\.html$ - [L]
     RewriteCond %{REQUEST_FILENAME} !-f
     RewriteCond %{REQUEST_FILENAME} !-d
     RewriteCond %{REQUEST_FILENAME} !-l
     RewriteRule . /index.html [L]
   </IfModule>
   ```

---

### ☁️ Option B: Deploying to Vercel

The repository includes a `vercel.json` file mapping backend endpoints in `api/` and routing all other frontend requests to `/index.html`. To deploy:
1. Install Vercel CLI: `npm i -g vercel`
2. Run `vercel` in the project root.
3. Configure the environment variables in your Vercel Dashboard project settings.

---

## ⚖️ License

Proprietary commercial software. Copyright © 2026 Msika & Kawerifytech. All rights reserved. Please refer to the `LICENSE` file for terms.