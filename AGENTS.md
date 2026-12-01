# Agents.md (openXeco ATLAS connector)

## Project overview

This pnpm workspace contains the Fastify backend in `packages/backend` and the Next.js frontend in `packages/frontend`. See the [README](./README.md) for the technology stack and local setup.

## Entry points and implementation boundaries

- **Backend routes.** Start at `packages/backend/src/routes/index.ts` to see which routes are registered and their URL prefixes. Follow each handler to its action.
- **Backend logic.** Put new business logic in `packages/backend/src/actions/`. Obtain explicit human approval before removing implementations or interfaces.
- **Frontend API calls.** Next.js handles `/api/*` requests in `packages/frontend/src/app/api/`. Backend routes use paths such as `/entities` and `/openxeco`. Use `packages/frontend/src/lib/api-client.ts` for authenticated backend calls from server actions and route handlers.

## Secrets

Never open, read, search the contents of, or print any `.env` file or any file whose name, path, or purpose suggests it may contain secrets. This includes `.env.*` files, credentials files, private keys, and token files. Exclude them from content searches, including searches of hidden or Git-ignored files. Use configuration schemas and variable names in source code to understand what the application expects.

## Commands and working directories

- Use the Node.js version in `.nvmrc` and the pnpm version pinned in the root `package.json` under `packageManager`.
- Run application development through the root `pnpm dev`, `pnpm dev:backend`, or `pnpm dev:frontend` scripts, which load the root `.env`. Running the frontend package script directly does not perform that environment loading.
- Run backend tests from the repository root with `pnpm --filter @openxeco/atlas-connector-backend test`; append a package-relative test path to focus the run: `pnpm --filter @openxeco/atlas-connector-backend test <test-path>`. The package script already runs `vitest run`, and pnpm runs it in the backend directory. When bypassing pnpm and invoking the Vitest binary directly, use `packages/backend` as the working directory because `vitest.config.ts` resolves `@` against `process.cwd()/src`.
- **Code style.** Write application code in TypeScript. Follow the repository’s [Biome configuration](./biome.json) for formatting and lint rules. See the [contributing guide](./CONTRIBUTING.md#code-style) for the style and typecheck workflow.
- Check selected files from the repository root with `pnpm exec biome check <paths>`; add `--write` only for intended formatting changes. Biome handles both lint and formatting; organizing imports is disabled.
- Use `pnpm --filter @openxeco/atlas-connector-frontend typecheck` for frontend checks: it runs `next typegen` before `tsc`. Bare `tsc` can miss the prerequisite generation of `RouteContext` and route types.
- CI installs with `pnpm install --frozen-lockfile`, then runs `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` as independent matrix jobs. There is no enforced order between checks.
- If pnpm/Corepack fails before a check starts, installed binaries are a fallback: from `packages/backend`, `./node_modules/.bin/vitest run <test-path>` or `./node_modules/.bin/tsc --noEmit`; from the repository root, `./node_modules/.bin/biome check <paths>`. Separate wrapper failures from check failures.

## Verification caveats

- Current behavioral acceptance is manual: perform available manual checks and report flows still needing human verification. Existing backend Vitest tests and CI checks remain available; passing them is separate evidence from manual verification. Browser automation is future work unless explicitly requested.
- Backend action tests use injected fakes and mocked upstream calls; ATLAS helpers live in `src/actions/atlas/test-support`. These tests do not establish live provider compatibility or actual database transaction behavior.
- Tests that import backend configuration can load `.env` and validate it at module import time. Set required test environment values before importing such modules; inspect `src/config/schema.ts` rather than assuming `NODE_ENV=test` disables validation.
- Backend typechecking includes tests, while the production build excludes tests and `test-support`. A successful build does not establish that test fixtures typecheck. The frontend currently has no test script.

## Database and deployment

- Before starting the backend or running database commands, verify the effective database destination is `localhost`, `127.0.0.1`, or a verified local Docker database service such as `db`. Remote databases are outside the authorized scope. Backend startup and automatic migrations are authorized for these local databases. If you cannot verify that the database target is local without reading a protected file, ask the user to confirm the target before proceeding.
- Drizzle CLI reads `process.env.DATABASE_URL` with a localhost fallback; it does not use the application's `.env` discovery. Load the intended environment explicitly and verify the target before running database commands. For example, from the repository root: `pnpm exec env-cmd -f .env -- pnpm --filter @openxeco/atlas-connector-backend db:migrate`.
- Backend builds need both TypeScript compilation and `tsc-alias`; use the package build script. Production startup resolves SQL migrations under `src/db/migrations` even though JavaScript runs from `dist`; preserve the Dockerfile's separate migration copy.
- `docker-compose.dev.yml` builds the production targets and runs compiled applications despite its name. It is not the watch-mode setup.
