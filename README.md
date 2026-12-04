# OWL STORE

A responsive, dark editorial storefront built with React, TypeScript, Vite, Tailwind CSS, Framer Motion and Lucide. It includes product browsing, filtering, sorting, saved items, a persistent cart and a clearly marked demo checkout.

## Requirements

- Node.js 20.19 or newer (or Node.js 22.12 or newer)
- npm 10 or newer

## Run locally

```bash
npm ci
npm run dev
```

Vite prints the local address. Open it in a browser to explore the store. To check the production build locally:

```bash
npm run build
npm run preview
```

## Publish to GitHub Pages

1. Extract the ZIP and upload the contents of `owl-store` to the root of a GitHub repository. Keep the `.github` folder and its workflow.
2. Push the files to the repository's `main` branch.
3. In GitHub, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source.
4. Open the **Actions** tab. The workflow builds and deploys the site on each push to `main`; its first run can also be started with **Run workflow**.
5. When the deployment completes, use the Pages URL shown in the workflow run or repository Pages settings.

The workflow derives Vite's base path from the repository name, so built assets resolve under `https://<account>.github.io/<repository>/`. The app uses hash-based routes, so product and store pages also work when opened or refreshed on GitHub Pages. For local builds, Vite uses `/` by default. If you build manually for a repository subpath, set `VITE_BASE_PATH=/<repository>/` before `npm run build`.

## Store behavior

- Search, category and price filters, and sorting operate on the included product catalog.
- Add, remove and adjust quantities in the bag. Cart contents and saved items persist in this browser's local storage.
- Checkout validates the delivery form and presents an order confirmation. It is a demo: it does not request card details or process real payments.
- Contact notes and newsletter signups are stored locally in the browser; no server or mailing list is connected.
- Product photography is included in `src/assets`; the OWL mark is the local `owl-mark.svg` asset.

## Project layout

```text
owl-store/
├── .github/workflows/deploy.yml
├── src/
│   ├── assets/          # Local product and editorial photography
│   ├── App.tsx          # Store pages, navigation and shopping interactions
│   ├── index.css        # Tailwind layers and global styles
│   ├── products.ts      # Product catalog and money formatting
│   └── styles.css       # Store design system and responsive layouts
├── index.html
├── package.json
├── package-lock.json
├── tailwind.config.js
└── vite.config.ts
```
