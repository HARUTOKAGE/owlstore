# OWL STORE

A responsive storefront built with React, TypeScript, Vite, Tailwind CSS, Framer Motion and Lucide. Customer accounts, product management and orders use Supabase Auth and Postgres. The checkout saves real online order records; it does **not** take payment.

## Run locally

Requirements: Node.js 20.19+ (or 22.12+) and npm 10+.

```bash
npm ci
cp .env.example .env.local
# Set the two Supabase values in .env.local, then:
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

To create a production build locally:

```bash
npm run build
npm run preview
```

## Online accounts and admin setup

The browser app uses the Supabase **publishable/anon key** only. Database Row Level Security protects each table; never put a Supabase secret or service-role key in this project.

1. Create a Supabase project at [supabase.com](https://supabase.com/).
2. Open **SQL Editor → New query**, paste the full contents of [`supabase/setup.sql`](supabase/setup.sql), and click **Run**. It creates the account profiles, product catalog, orders, security policies and order-placement function, and seeds the starter products.
3. In Supabase, open **Project Settings → API**. Copy the **Project URL** and the **publishable key** (or legacy `anon` key). Put them in `.env.local` for local development:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   ```

4. Register with **salehziad04@gmail.com** and confirm that email. The database setup automatically assigns that exact account the admin role. If this account already existed before `setup.sql` was run, the SQL also promotes it. Other signups receive customer access.
5. In **Authentication → URL Configuration**, set **Site URL** to the main address you plan to use. Add every address you will use to **Redirect URLs**: your GitHub Pages URL, your Cloudflare `workers.dev` URL if you use it, and `http://localhost:5173/**` for local testing. For this repository, the Pages address is `https://harutokage.github.io/owlstore/`; the Worker address shown in the Cloudflare dashboard was `https://owlstore.salehziad2019.workers.dev/`.
6. Set these two values in the deployment build environment, then redeploy:

   **GitHub Actions:** in the repository, open **Settings → Secrets and variables → Actions → Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. These values are included in the public website bundle by design; keep database security in the SQL policies and never add a service-role key.

   **Cloudflare Workers Builds:** open the Worker → **Settings → Build → Build variables and secrets**, add the same two variables, and save. Push a new commit or start a new deployment. (If you are using Cloudflare Pages rather than Workers Builds, use **Settings → Variables and Secrets**.)

7. Sign in at `/#/login`. The admin dashboard is at `/#/admin`; it is protected by the database role, not by a hidden link. Customers can register at `/#/register`, see their orders at `/#/account`, and place orders at checkout.

The email address above is intentionally set in the SQL setup because you requested admin access for it. Only the database can assign roles; the signup form cannot grant admin access to an account.

For click-by-click instructions in Arabic, see [`SUPABASE_SETUP_AR.md`](SUPABASE_SETUP_AR.md).

## GitHub Pages deployment

1. Upload the contents of this folder to the root of your GitHub repository, including the hidden `.github` folder.
2. Set **Settings → Pages → Source** to **GitHub Actions**.
3. Add the two Supabase repository variables described above.
4. Push to `main`. The workflow builds and deploys the site to Pages. It derives the Vite base path from the repository name and uses hash-based routing, so routes work beneath a repository URL.

## Store behavior and limitations

- Product search, filtering, saved items, cart, catalog administration and customer order history are included.
- Products and orders are stored in Supabase and shared online. Product edits and order status changes are admin-only through database policies.
- Cart and saved-item preferences remain local to the visitor's browser.
- No card data is collected and no payment is processed. Connect a payment provider and a trusted server-side payment flow before accepting money.
- The contact form and newsletter remain local demo interactions; they are not connected to email services.
- Product photography is included in `src/assets`; the product editor selects from those included images.

## Paths

- `src/auth/` — registration, login, account and session state
- `src/admin/AdminPage.tsx` — protected catalog and order dashboard
- `src/checkout/CheckoutPage.tsx` — authenticated online order placement
- `src/lib/supabase.ts` — browser-safe Supabase client configuration
- `supabase/setup.sql` — database schema, seed catalog, RLS policies and secure order function
- `.env.example` — local configuration template
Supabase configuration completed.
