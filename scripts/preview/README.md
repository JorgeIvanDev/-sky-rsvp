# CNIDARIA preview deployments (Vercel)

GitHub Pages (`main`) is the live application. Vercel only hosts sandboxed previews of branches.

**Pinned in `vercel.json`** (overrides the dashboard for any commit that contains it):

| Setting | Value |
| --- | --- |
| Framework preset | Other (`"framework": null`) |
| Install command | none needed (no dependencies) |
| Build command | `node scripts/preview/build.mjs vercel-preview` |
| Output directory | `vercel-preview` |
| `main` deployments | disabled (`git.deploymentEnabled.main = false`) |
| Environment variables | none. Never add Supabase keys |

**Dashboard settings** (they apply to commits *without* `vercel.json`, such as `main` and PR #2 today):

- Root Directory `./`, Framework Preset **Other**.
- Build Command `node scripts/preview/build.mjs vercel-preview`, Output Directory `vercel-preview`. A commit without the script then fails to build instead of deploying an unsandboxed copy.
- Ignored Build Step (custom): `test -f scripts/preview/build.mjs && exit 1 || exit 0` (exit 0 skips the build). Only commits that carry the sandboxed build deploy.

**What the build guarantees** (it refuses to finish otherwise): `cnidaria-sandbox.js` is the first script on every page, so every backend write is answered locally and only reads reach Supabase. The Google sign-in endpoint is unreachable from every served file. No tests, docs or SQL are served. Pages are `noindex`.

Verify a build locally: `node scripts/preview/build.mjs vercel-preview`, then serve `vercel-preview/` and run `scripts/browser/journey-full.cjs`.
