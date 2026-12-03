Technology	Purpose
React	Reusable interface panels (toolbar, library, properties, results)
TypeScript	Safer code, catches mistakes in formulas early
Vite	Fast build tool and development server
Tailwind CSS	Quick, consistent, responsive styling
Zustand	Keeps track of the app’s state (what is on the bench, settings)
i18next	Multiple languages, e.g. English with Kinyarwanda or French
Svelte (alternative)	Lighter option to React if low-spec devices become a problem

2. Workspace and simulation

Technology	Purpose
Konva.js (react-konva)	Drag-and-drop virtual bench
SVG	Circuit diagrams and simple drawings
Matter.js	Physics mechanics (motion, forces, pendulums)
Custom circuit solver	Electricity calculations (current, voltage, resistance)
Custom ray-tracing code	Lenses and mirrors
TypeScript rules engine with JSON data	Chemistry reactions and element data, reviewable by teachers
Chart.js	Graphs such as titration curves
OpenSeadragon	Zoomable microscope slide images for biology
Three.js (later)	3D cell and organ models

3. Storage and offline use

Technology	Purpose
IndexedDB with Dexie.js	Saving experiment layouts on the device (larger limit than localStorage)
Progressive Web App (PWA)	Installable app that works offline
Workbox (vite-plugin-pwa)	Caching, so the app loads without internet

4. Quality and delivery

Technology	Purpose
Vitest	Tests every formula against known correct answers
Playwright	Tests the interface automatically
GitHub	Version control for the code
GitHub Actions	Automatic builds and tests
Cloudflare Pages or Netlify	Free hosting for the app

5. Later phase (accounts and cloud)

Technology	Purpose
Node.js	Backend server
PostgreSQL	Database for accounts and results
Supabase (alternative)	Ready-made database and logins, so you don’t build a backend yourself