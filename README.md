# BZ Virtual Lab

BZ Virtual Lab is a monorepo for a curriculum-oriented virtual science lab. The shared `@bz/core` package provides equipment catalogs and physics, chemistry, and biology simulation engines used by the web and mobile applications.

## Workspaces

- `packages/core` — shared catalogs, localization, and simulation engines
- `apps/web` — browser-based virtual lab
- `apps/mobile` — Expo / React Native application
- `apps/server` — TypeScript API
- `apps/server-py` — Python API and simulation service

## Development checks

```sh
npm test
npm run typecheck
npm run build
```

The documented curriculum validation cases can be run after building the core package:

```sh
npm run build --workspace=@bz/core
node packages/core/scripts/validate-curriculum.js
```

Start the mobile development server with:

```sh
npm run mobile
```

Set `EXPO_PUBLIC_API_URL` to the reachable API base URL when using online account or billing features. The lab bench can also run locally without an API connection.

## Presentation and validation references

- [Judge Q&A prep](docs/judge-qa.md) — rehearsed answers for demo day, including "did you build this yourself?"
- [Tech stack and pitch guide](docs/tech-stack-pitch-guide.md) — factual stack reference and overclaim warnings
- [Scientific validation report](docs/scientific-validation-report.md) — test evidence, model assumptions, and pending teacher sign-off

## School administrator setup

Apply the schema in `apps/server/supabase/schema.sql` (or `apps/server-py/db/schema.sql`) before enabling school access codes. Configure `SCHOOL_ADMIN_API_KEY` on the API, then provision the first administrator with:

```sh
curl -X POST "$API_URL/auth/admin/school" \
  -H "X-School-Admin-Key: $SCHOOL_ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"School Admin","email":"admin@school.example","password":"change-me","schoolName":"Example Secondary School"}'
```

The administrator can then sign in at `/school-admin` to create codes with optional expiry and user limits, deactivate codes, and print student instructions. Keep `SCHOOL_ADMIN_API_KEY` server-only.
