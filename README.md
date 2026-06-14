# facebook-clone

A learning-project Facebook clone: SvelteKit + Tailwind frontend, PocketBase backend.

## Run locally

1. Backend (see `pocketbase/README.md` to download the binary):
   ```bash
   cd pocketbase && ./pocketbase serve
   ```
   Create the first superuser at http://127.0.0.1:8090/_/ , then seed sample users:
   ```bash
   npm run seed
   ```

2. Frontend:
   ```bash
   npm install
   npm run dev
   ```
   App: http://localhost:5173

## Tests

```bash
npm run test:unit   # vitest
npm run test:e2e    # playwright (requires PocketBase running)
```

## Docs

- Design spec: `docs/superpowers/specs/2026-06-14-facebook-clone-pocketbase-design.md`
- Plans: `docs/superpowers/plans/`
