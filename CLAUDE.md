# ESTATEROIET

Real-estate site for Roi Et province, rental first. Read README.md for architecture and deployment.

## Workflow

The owner asked that every project change be committed, pushed to `main` and deployed through GitHub Pages without asking again. Before pushing run:

```sh
npm run typecheck && npm run build && npm run build:netlify && npm run build:pages && npm run check:pages
```

After pushing, confirm the live site updated.

## Rules

- The repository is public. Never commit keys, `.env`, `.dev.vars`, customer data, real contracts or the Angsana New font.
- Keep the existing design, the uppercase name ESTATEROIET and rental as the default search.
- `public/` is served by both hosts. Paths in `public/app.js` go through `cfg.base` and `cfg.api`; HTML paths stay root-absolute and `scripts/build-pages.mjs` rewrites them.
- Admin and signing pages run only on Netlify (`netlify/`), which reuses the route handlers in `app/api`. SQL must work on both SQLite and Postgres. Admin identity comes only from `lib/estate/auth.ts`; never trust client-supplied identity headers.
- `/demo/` on Pages is the real admin and signing UI answered by `demo/demo-api.js` from localStorage. Keep it free of real data and of any call to the real API.
- Only the actions in `publicActions` (`app/api/estate/route.ts`) may be called cross-origin.
- The rental example is marked as reserved and must not become bookable or use photos of another house.
- Do not show the example PDFs on the home page.
