# BZ Virtual Lab — Tech Stack & Pitch Guide

Use this as a factual reference for technical questions. It describes the current repository, not a promise that every deployment or production-hardening step is complete.

## 30-second overview

BZ Virtual Lab is a cross-platform science learning app with a browser client and an Expo/React Native mobile client. Both use a shared TypeScript core package for the experiment catalog and simulation logic. The Express API is the current default; a FastAPI implementation with the same JSON contract is available in `apps/server-py` for the planned Python migration. Storage can be in-memory, a local JSON file, or PostgreSQL when configured.

## Stack at a glance

| Layer | Technologies | What they do here |
|---|---|---|
| Web client | React 18, TypeScript, Vite, React Router | Browser application and navigation |
| Interactive lab UI | React Konva / Konva, Chart.js / react-chartjs-2, Tailwind CSS 4 | Experiment workspace, visualizations, and styling |
| Mobile client | React Native 0.88, Expo 58, Expo Router | Android/iOS application and file-based navigation |
| Shared application state | Zustand | Client-side session and experiment state |
| Shared science/domain package | TypeScript `@bz/core` | Catalogs, translations, formulas, and physics/chemistry/biology simulation code reused across apps |
| API | Node.js, Express 5, TypeScript | Authentication, catalog, billing, and experiment API |
| Migration API | Python, FastAPI, Pydantic, Uvicorn | Parallel implementation with the same JSON contract at `apps/server-py` |
| Validation | Zod | Request payload schemas |
| Authentication | bcryptjs, JSON Web Tokens | Password hashing and signed API tokens |
| Persistent storage option | Supabase JS client / psycopg PostgreSQL | Optional database-backed user profiles, experiments, and billing records |
| Mobile credential storage | Expo SecureStore | Stores the mobile session/token on device |
| Localization | i18next, react-i18next | English, French, and Kinyarwanda resources |
| Testing | Vitest; Supertest for API tests | Unit, integration, and API behavior checks |
| Repository structure | npm workspaces | Shared packages and apps in one monorepo |

### Version details in the manifests

- Web: React/React DOM 18.3, TypeScript 5.6, Vite 5.4.
- Mobile: React 19.3, React Native 0.88, Expo 58, TypeScript 6.
- API: Express 5, TypeScript 5.6, Zod, Supabase JS 2.
- Migration API: FastAPI, Pydantic 2, Uvicorn, psycopg 3, NumPy/SciPy/SymPy.
- Shared core: TypeScript 5.6 and Vitest 2.

Versions above are the declared project dependencies; check the lockfile and deployment environment before quoting them as deployed versions.

## How the parts fit together

```text
Browser (React/Vite) ─────┐
                          ├──> @bz/core (shared catalog + simulation logic)
Mobile (Expo/React Native)┘
          │
          ├──> Express API ──> memory store / Supabase (when configured)
          └──> FastAPI ───────> memory store / local JSON / PostgreSQL (when configured)
```

The web development server proxies `/api` requests to the local API. The mobile app uses `EXPO_PUBLIC_API_URL` and currently falls back to `http://10.15.122.7:4000/api` for this development network. The API binds to `0.0.0.0`, validates incoming data, handles auth and experiment routes, and accesses data through a store interface.

## What is implemented

- Web and mobile app entry points and subject/lab experiences.
- A shared core package consumed by the web, mobile, and server workspaces.
- Physics, chemistry, and biology simulation modules, plus catalogs and periodic-table-related core functionality.
- API routes for auth, catalog, and experiments.
- Registration/login with bcrypt password hashes and JWTs.
- Experiment CRUD operations in the storage layer.
- In-memory storage for development and a Supabase-backed store implementation.
- A FastAPI migration path with auth, catalog, experiments, billing, school codes, payment polling, and WebSocket telemetry backed by memory, a local JSON file, or PostgreSQL.
- English, French, and Kinyarwanda translation resources.

## What not to overclaim

- **Persistent accounts depend on configuration.** If the API uses its in-memory store, data is temporary and disappears when the process restarts. A configured Supabase database is needed for persistent shared accounts and experiments.
- **Do not say it is deployed or production-ready based only on this repository.** Deployment, monitoring, backups, and production configuration need to be verified separately.
- **Do not say teachers have reviewed it.** The scientific validation report is marked draft and teacher sign-off is pending.
- **Do not describe every science model as high fidelity.** The engine is a teaching model with documented assumptions and unimplemented curriculum topics; consult the validation report before making accuracy claims.
- **The Supabase service-role key is privileged.** It belongs only in the server environment, never in either client app. The schema notes that backend service-role access bypasses Row Level Security.
- **Mobile localhost is device-relative.** On a physical phone, `localhost` means the phone, not the development computer. Configure `EXPO_PUBLIC_API_URL` to an address reachable from the device and ensure the API is running.
- **Production secrets must be set explicitly.** The API has a development fallback JWT secret; production must use a strong private secret and appropriate environment configuration.

## Likely questions and clear answers

### “Why did you choose this stack?”

“The shared TypeScript core lets the web app, mobile app, and API use the same domain types and science logic. React supports the browser UI, Expo/React Native supports mobile, and Express provides a straightforward API boundary. The FastAPI implementation in `apps/server-py` is the incremental migration path toward native Python science libraries; Supabase/PostgreSQL is optional persistence rather than a requirement for the local demo.”

### “How do web and mobile stay consistent?”

“They both depend on the `@bz/core` workspace package for shared catalogs, translations, and simulation code. The clients can still have platform-specific screens and state handling.”

### “What happens when a student runs an experiment?”

“The student assembles catalog items in the lab UI. The experiment is represented as typed items and connections, then the shared simulation engine produces readings and observations for the interface to display.”

### “How do you validate the science?”

“We have formula-level and simulation integration tests, and a curriculum validation report with reference-value comparisons. The report records limitations and is still a draft: qualified teacher review is a release gate, not a completed claim.”

### “Can students use it offline?”

“The mobile app includes a guest/offline entry path, but that is not the same as full offline synchronization. Account registration, login, and server-backed data require the API to be reachable.”

### “Where are passwords stored?”

“The API hashes passwords with bcryptjs and returns a JWT after successful registration or login. On mobile, the session is stored with Expo SecureStore. The Supabase service key is server-side only.”

### “Can it scale?”

“The code separates the API from persistence behind a store interface, and there is a Supabase-backed implementation. That gives us a path beyond in-memory development storage. Production capacity, availability, and scaling claims still require deployment design and load testing.”

### “What are the main risks or next steps?”

“The key gates are production deployment and secret management, confirmed persistent database configuration, device-reachable mobile API configuration, teacher sign-off, and expanding science coverage while documenting model assumptions.”

## Demo-day troubleshooting scenario

If registration shows `fetch failed` or cannot connect to `localhost:4000`:

1. Start the Express API and confirm its health endpoint responds at `/api/health`.
2. The current mobile fallback is `http://10.15.122.7:4000/api`. For another network, set `EXPO_PUBLIC_API_URL` to the development computer’s reachable LAN IP and API port; the phone and computer must be on a reachable network.
3. For an Android emulator, use the emulator's host-loopback address (commonly `10.0.2.2`) instead of `localhost`.
4. Restart Expo after changing the environment variable, and check firewall/network settings if the API remains unreachable.
5. If the API is using in-memory storage, explain that demo-created accounts are temporary.

Do not present any credentials or test accounts as permanent unless they were created against the actual configured persistent environment.

## Evidence and source of truth

The repository's [scientific validation report](./scientific-validation-report.md) describes the simulation scope, test evidence, assumptions, and pending teacher review. Dependency manifests under `apps/` and `packages/core/` are the source of truth for the declared stack.
