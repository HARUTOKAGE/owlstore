# OWL STORE

A responsive storefront built with React, TypeScript, Vite, Tailwind CSS, Framer Motion and Lucide. Customer accounts, product management and orders use Supabase Auth and Postgres. Checkout saves online order records; it does **not** take payment.

## Run locally

Requirements: Node.js 20.19+ (or 22.12+) and npm 10+.

```bash
npm ci
cp .env.example .env.local
# Add your Supabase project URL and publishable/anon key to .env.local
npm run dev
```

In Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

To make and preview a production build:

```bash
npm run build
npm run preview
```

## Supabase setup

The browser app uses only the Supabase **publishable/anon key**. Keep database Row Level Security enabled. Never add a Supabase secret or service-role key to this project or GitHub.

1. Create a Supabase project at [supabase.com](https://supabase.com/).
2. If this is a **new, empty project**, open **SQL Editor → New query**, paste [`supabase/setup.sql`](supabase/setup.sql), then click **Run**. This creates profiles, the EGP product catalog, categories, order tables, security rules, photo storage and the secure checkout function.
3. If you already ran the earlier OWL STORE setup on your existing project, **do not rerun `setup.sql`**. Instead, open **SQL Editor → New query**, paste [`supabase/migrations/20261204_catalog_egp_admin.sql`](supabase/migrations/20261204_catalog_egp_admin.sql), and click **Run once**. This adds editable categories and admin photo uploads, converts the old USD product prices and saved order amounts to EGP once, and sets checkout shipping to EGP 650 (free for orders of EGP 8,100 or more). The migration is safe to rerun and will not convert prices twice.
4. After that, run [`supabase/migrations/20261204_sold_out_controls.sql`](supabase/migrations/20261204_sold_out_controls.sql) in a **separate new query**. It adds the sold-out control and allows admins to permanently remove products. Removed products are unlinked from past orders while their saved names and prices remain in the order history.
5. Open **Project Settings → API**. Copy the **Project URL** and **publishable key** (or legacy `anon` key). For local development, put them in `.env.local`:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   ```

6. Register with **salehziad04@gmail.com** and confirm the email. The database assigns that account admin access; all other new signups get customer access. Sign in to the website using that admin account.
7. In Supabase **Authentication → URL Configuration**, set your Site URL and add the website addresses to Redirect URLs: `https://harutokage.github.io/owlstore/**`, your Cloudflare `workers.dev` URL if used, and `http://localhost:5173/**` for local testing.
8. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the website build environment:
   - **GitHub Actions:** Repository **Settings → Secrets and variables → Actions → Variables**.
   - **Cloudflare Workers Builds:** Worker **Settings → Build → Build variables and secrets**.

   Save changes and redeploy after adding the values.
9. Sign in at `/#/login`. Open the admin dashboard at `/#/admin`. Customers can register at `/#/register`, view orders at `/#/account`, and place orders at checkout.

The admin email is set in trusted database code; visitors cannot choose their own role in the signup form. The admin page can add and edit products, set prices in EGP, upload replacement product photos (JPG, PNG, or WebP up to 5 MB), and add or remove categories. Products can be marked sold out or permanently removed; existing order history is retained when products are removed. A category can be removed only after its products have been moved or deleted. Product and category changes are shared with the storefront.

## GitHub Pages deployment

1. Upload the contents of this folder to the root of your GitHub repository, including the hidden `.github` folder.
2. In GitHub, choose **Settings → Pages → Source → GitHub Actions**.
3. Add the two Supabase variables described above to the repository Actions variables.
4. Push to `main`. The included workflow builds and deploys the site. Vite derives its base path from the repository name, and hash-based routing supports the repository URL.

The intro animation plays on each website load. Visitors with reduced-motion enabled see a reduced-motion version.

## Store behavior and limits

- Product catalog, categories, orders and uploaded product photos are stored in Supabase and shared online. Database policies limit catalog management, category changes, order status changes, and photo upload/deletion to the admin account.
- Cart and saved-item preferences stay in each visitor's browser.
- Checkout records an order but does not process payments. Connect a payment provider and a trusted server-side payment flow before accepting money.
- The contact form and newsletter are local demo interactions and do not send email.
- The EGP starter catalog uses an approximate conversion from its original USD prices. You can edit every price in the admin dashboard.

## Project paths

- `src/auth/` — registration, login, account and session state
- `src/admin/AdminPage.tsx` — catalog, category, photo and order dashboard
- `src/checkout/CheckoutPage.tsx` — authenticated order placement
- `src/lib/supabase.ts` — browser-safe Supabase configuration
- `supabase/setup.sql` — database setup for a new project
- `supabase/migrations/` — updates for an existing project
- `.env.example` — local configuration template

Arabic setup notes are also available in [`SUPABASE_SETUP_AR.md`](SUPABASE_SETUP_AR.md).
