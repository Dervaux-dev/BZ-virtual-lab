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
