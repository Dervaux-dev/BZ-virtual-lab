# BZ Virtual Lab

**A curriculum-oriented virtual science laboratory for secondary-school learners.** BZ Virtual Lab gives students a place to explore physics, chemistry, and biology through interactive practicals and experiments on the web and mobile.

**Project links:** [Open the web app](https://bz-virtual-lab.vercel.app) · [Watch the project video](https://drive.google.com/file/d/1UhisxRnm1kifvylXMWWYtQf-Eg8x7232/view?usp=sharing)

## The problem

Science is learned by doing: setting up apparatus, making a prediction, observing what happens, and explaining the result. In many classrooms, however, practical learning is constrained by the availability and cost of equipment and materials, limited lab time, and the challenge of giving every learner enough guided practice. Students may understand a formula on paper without getting repeated opportunities to use it in an experiment.

These barriers are especially important when a school has limited lab resources or when students need to revisit a practical outside a scheduled lesson. A digital lab cannot replace every real experiment, but it can make structured practice more available and let learners repeat supported activities at their own pace.

## The solution

BZ Virtual Lab brings curriculum-linked science activities into a browser and a mobile app. Learners choose a subject, work through guided practicals, assemble virtual equipment, change properties, run a model, and examine readings, observations, charts, or feedback.

The project is designed around a practical learning loop:

1. **Prepare:** review the goal, materials, and procedure; make a prediction.
2. **Explore:** arrange apparatus or specimens and interact with the experiment.
3. **Observe:** run the activity and inspect the resulting readings or visual changes.
4. **Explain:** connect the observations to the science concept.
5. **Check learning:** answer questions and revisit the practical as needed.

## What learners can do

- Explore physics, chemistry, and biology learning paths.
- Assemble and configure virtual lab equipment on an interactive bench.
- Work through guided practicals, including interactive fractional distillation and acid-base titration content.
- Use focused workstations for circuit building and microscope/specimen exploration.
- View supported equipment and lab spaces in 2D or 3D, with lighter rendering paths for devices that cannot handle full 3D.
- Study with English, French, or Kinyarwanda interface and practical content.
- Save a local web lab draft so bench work can be restored after a reload, including when offline.
- Use guest access for exploration; signed-in flows also support saved experiments and classroom access features when the API is configured.

Teachers have a web dashboard for assigning practical tasks and viewing recorded student lab runs. School administrators can manage school access codes when the server is configured for that feature.

## What makes the approach innovative

### Curriculum and interaction meet in one workflow

The experience connects a practical's instructions and questions with the interactive activity itself. Learners can move from prediction to apparatus setup and observation without losing the context of what the practical is meant to teach.

### Built for access across devices and languages

The product has both a browser client and an Expo mobile client, with English, French, and Kinyarwanda resources. It also includes 2D and 3D experiences and device-aware graphics choices, making the same learning goal reachable across a wider range of hardware.

### Shared, inspectable science logic

Catalogs, formula helpers, and simulation logic are organized in the shared `@bz/core` package. Web, mobile, and API code can use common domain definitions, and formula-driven models can be tested against explicit reference values instead of hiding calculations inside presentation code.

### Practice that can be repeated

Digital practicals let students retry steps and questions, change inputs, and observe how a model responds. This supports rehearsal and exploration when a physical lab is unavailable, while keeping real-world lab work important for skills the software cannot reproduce.

## Scientific scope and evidence

The simulations are **teaching models**, not complete replicas of physical or chemical systems. Their value is in helping students reason about selected curriculum relationships under stated assumptions. For example, some chemistry calculations use fixed reagent values and equal-molarity neutralisation assumptions; biology reporting is descriptive rather than a quantitative biological model. The implementation does not model every real-world effect.

The repository includes a draft [scientific validation report](docs/scientific-validation-report.md) describing tested formulas, curriculum cases, tolerances, and model boundaries. That report records 54 automated tests and 16 curriculum validation cases as passing in its documented run. Qualified teacher sign-off is still pending, so the project does not claim that its content has been teacher-reviewed.

## How it works

```text
Web client (React + Vite) ─┐
                           ├── @bz/core: catalogs, practicals, formulas, simulations
Mobile client (Expo) ──────┘
               │
               └── Express API ── in-memory store or Supabase, when configured

Optional parallel API implementation: FastAPI (apps/server-py)
```

The web client is the primary interactive browser experience. The mobile client provides an Expo/React Native application. The Express API handles account, experiment, classroom, and related server features; local development can use in-memory storage, while persistent shared data requires configured database services. A FastAPI implementation is also present as a parallel API path.

## Repository map

| Path | Purpose |
| --- | --- |
| `apps/web` | React browser application, interactive lab, practicals, teacher and school-admin experiences |
| `apps/mobile` | Expo / React Native application |
| `packages/core` | Shared TypeScript catalogs, translations, formulas, and simulation logic |
| `apps/server` | Express API and optional Supabase-backed storage |
| `apps/server-py` | FastAPI implementation and Python API tests |
| `docs/scientific-validation-report.md` | Validation evidence, assumptions, and sign-off status |
| `docs/tech-stack-pitch-guide.md` | Technology reference and guidance on accurate project claims |
| `subjects` | Curriculum source documents used by the project |

## Run locally

### Requirements

- Node.js and npm
- Python 3 for the optional Python API and its tests
- Expo-compatible tooling for mobile development

Install the root workspaces:

```sh
npm install
```

Start the browser app:

```sh
npm run dev --workspace=bz-virtual-lab-frontend
```

Vite serves the app at `http://localhost:5173`. Its `/api` requests are proxied to `http://localhost:4000`, so start the Express API in a second terminal for account or server-backed features:

```sh
npm run dev --workspace=bz-virtual-lab-backend
```

The web lab also has local draft behavior, but accounts and shared server data require a reachable API. Persistent storage requires the relevant server-side database configuration.

Start the mobile development server from the nested Expo workspace:

```sh
npm --prefix apps run start --workspace=@bz/mobile
```

For mobile API access, set `EXPO_PUBLIC_API_URL` to an API address the device can reach. On a physical phone, `localhost` points to the phone itself, not the development computer.

Run the Python API (optional):

```sh
python -m pip install -r apps/server-py/requirements.txt
python -m uvicorn app.main:app --app-dir apps/server-py --reload --port 8000
```

The Python API is separate from the web Vite proxy configuration; point a client at it explicitly if you want to use it.

## Checks

The root scripts run workspace checks where available:

```sh
npm test
npm run typecheck
npm run build
```

Run the curriculum validation harness after building the shared core:

```sh
npm run build --workspace=@bz/core
node packages/core/scripts/validate-curriculum.js
```

## Important boundaries

- Simulation outputs depend on each model's assumptions; consult the validation report before using them as evidence about real experimental systems.
- Teacher review is pending in the validation report.
- Account persistence depends on API and database configuration; in-memory development storage is not durable.
- Deployment, monitoring, backups, and production security need separate verification. Repository code alone does not establish production readiness.

Set `EXPO_PUBLIC_API_URL` to the reachable API base URL when using online account or billing features. The lab bench can also run locally without an API connection.

## Presentation and validation references

- [Judge Q&A prep](docs/judge-qa.md) — rehearsed answers for demo day, including "did you build this yourself?"
- [Tech stack and pitch guide](docs/tech-stack-pitch-guide.md) — factual stack reference and overclaim warnings
- [Scientific validation report](docs/scientific-validation-report.md) — test evidence, model assumptions, and pending teacher sign-off
- [Server feature notes](apps/server/features.md)
- [Server tools and setup notes](apps/server/tools.md)

## School administrator setup

Apply the schema in `apps/server/supabase/schema.sql` (or `apps/server-py/db/schema.sql`) before enabling school access codes. Configure `SCHOOL_ADMIN_API_KEY` on the API, then provision the first administrator with:

```sh
curl -X POST "$API_URL/auth/admin/school" \
  -H "X-School-Admin-Key: $SCHOOL_ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"School Admin","email":"admin@school.example","password":"change-me","schoolName":"Example Secondary School"}'
```

The administrator can then sign in at `/school-admin` to create codes with optional expiry and user limits, deactivate codes, and print student instructions. Keep `SCHOOL_ADMIN_API_KEY` server-only.
