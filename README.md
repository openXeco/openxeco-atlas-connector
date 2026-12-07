# openXeco ATLAS Connector

Current version: [1.0.0 release notes](docs/releases/1.0.0.md)

The openXeco ATLAS Connector helps manage cybersecurity cluster registrations for ECCC membership. Users can create
registrations directly or import openXeco form submissions as drafts, then synchronize registrations with the
[European Cybersecurity ATLAS API](https://eccc-atlas.eu).

This project is part of [openXeco](https://github.com/openXeco) platform, and it's developed and maintained
by [NC3 - The National Cybersecurity Competence Center Luxembourg](https://nc3.lu)

## Tech Stack

- **Frontend** — Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, and SWR
- **Backend** — Node.js, TypeScript, Fastify, and Zod
- **Database** — PostgreSQL with Drizzle ORM
- **Deployment** — Docker Compose

## Quick Start (development)

### Prerequisites

- Node.js 24 (see `.nvmrc`)
- pnpm 12
- Docker with Docker Compose

From the repository root, install dependencies and copy the example configuration:

```bash
pnpm install
cp .env.example .env
```

Generate two independent secrets with OpenSSL. Copy each command's output into the matching variable in `.env`.

```bash
openssl rand -hex 32     # JWT_SECRET (64 characters, minimum 32)
openssl rand -base64 24  # FRONTEND_SECRET_KEY (exactly 32 UTF-8 bytes)
```

For ATLAS synchronization, replace the example ATLAS URL and credentials with those for your instance.
For openXeco imports, set `OXE_BASE_URL` to your openXeco API URL and `OXE_FORM_ID` to the numeric ID of the registration form.

```bash
docker compose up -d db      # start PostgreSQL
pnpm dev                     # frontend: localhost:3000, backend: localhost:3001
```

To start the backend and frontend separately, run each command from the repository root in its own terminal:

```bash
pnpm dev:backend     # http://localhost:3001
pnpm dev:frontend    # http://localhost:3000
```

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before creating the administrator. After the backend starts
successfully and applies its migrations, run this command from the repository root in a second terminal:

```bash
pnpm --filter @openxeco/atlas-connector-backend seed:admin
```

If you keep the example credentials, sign in with `admin@atlas-connector.local` and `admin123456`, then change the password.

## Project Structure

```
packages/
├── backend/
│   └── src/
│       ├── actions/                 # domain actions, including ATLAS sync and openXeco import
│       ├── app.ts                   # Fastify application bootstrap
│       ├── config/                  # configuration and environment validation
│       ├── db/                      # Drizzle schema, relations, and migrations
│       │   └── migrations/
│       ├── index.ts                 # API entrypoint and migration startup
│       ├── middleware/              # error handling and auth guards
│       ├── routes/                  # auth, entities, health, openXeco, settings, sync, taxonomies, users
│       ├── scripts/                 # seed and migration scripts
│       ├── types.ts                 # shared backend types
│       └── utils/                   # JWT, password, and other shared backend helpers
└── frontend/
    ├── public/                      # Next.js public assets
    │   └── fonts/                   # bundled fonts
    └── src/
        ├── app/                     # App Router pages, server actions, and route handlers
        ├── assets/                  # openXeco logos
        ├── components/              # Tailwind/shadcn UI components
        ├── data/                    # data helpers
        ├── lib/                     # API, session, SWR, and utility modules
        ├── schema/                  # validation schemas
        ├── proxy.ts                 # route protection
        └── types.ts                 # shared frontend types
```

## Architecture

### Authentication Flow

When a user signs in, the backend verifies their credentials. The frontend server stores the session in an encrypted
cookie and uses it to make authenticated requests on the user’s behalf. It refreshes access when needed. Signing out
clears the session cookie.

### Taxonomy Hierarchy

The connector syncs taxonomies from ATLAS so users can classify registrations. The registration form groups thematic
areas by knowledge domain and subdomain.

## Commands

```bash
# quality
pnpm lint
pnpm lint:fix
pnpm typecheck
pnpm test
pnpm build

# backend maintenance
pnpm --filter @openxeco/atlas-connector-backend db:push       # apply schema
pnpm --filter @openxeco/atlas-connector-backend db:generate   # generate migration (development)
pnpm --filter @openxeco/atlas-connector-backend db:migrate    # run migrations
pnpm --filter @openxeco/atlas-connector-backend db:studio     # Drizzle Studio UI (development)
pnpm --filter @openxeco/atlas-connector-backend seed:admin    # to be called only for first-user generation
```

Drizzle reads `DATABASE_URL` from the shell environment and otherwise uses its localhost default. To use the local
database configured in the root `.env`, run the command through `env-cmd` from the repository root. For example:

```bash
pnpm exec env-cmd -f .env -- pnpm --filter @openxeco/atlas-connector-backend db:migrate
```

> IMPORTANT: The backend runs committed migrations whenever it starts, so `db:migrate` does not need to be run separately.

## API

With the backend running locally, open the interactive API reference at [http://localhost:3001/openapi](http://localhost:3001/openapi).
It lists the available endpoints and shows which require a bearer token. Managing users and application settings requires an administrator account.

## ECCC Registration Fields

Each registration records the organisation’s English and national-language names, department, cluster type, address,
contact details, and designated contact person. It also captures headquarters and ownership details, expertise and goals,
and classifications such as thematic areas, sectors, technologies, use cases, and fields of activity.

The form records Article 138 compliance, data sharing and data protection consent, and confirmation that the form is
complete. During synchronization, the connector maps its Article 138 field to the field named Article 136 in ATLAS.

## Entity Status and Synchronization

**Registration status** tracks moderation. A registration can be saved as a draft, marked ready for publication, or
marked for rejection. ATLAS can report that it has been published, rejected, or returned for revision.

**Synchronization status** tracks whether local changes have reached ATLAS. Creating or editing a registration marks
it `pending_push`. A successful synchronization marks it `synced`. If synchronization fails, the connector records
`failed` and, when available, indicates whether the records conflict or the linked ATLAS record could not be found.

## openXeco V1 Synchronization

Connect to openXeco V1 and refresh the submissions list to fetch responses from the configured registration form.
You can review each submission, correct its details before import, or reject it. Submissions that pass validation
can also be imported in bulk.

Each imported submission becomes a local draft registration. You can review the draft before synchronizing it with ATLAS.

## Deployment

Both [docker-compose.dev.yml](./docker-compose.dev.yml) and [docker-compose.prod.yml](./docker-compose.prod.yml)
run compiled applications. For local development with hot reload, follow [Quick Start](#quick-start-development).

For production, configure `.env` so `DATABASE_URL` points to the `db` service and `BACKEND_INTERNAL_URL` is
`http://backend:3001`. Start the stack from the repository root.

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

After the backend applies its migrations, export `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your shell and pass them
to the command that creates the first administrator.

```bash
docker compose -f docker-compose.prod.yml exec -e ADMIN_EMAIL -e ADMIN_PASSWORD backend node dist/scripts/seed-admin.js
```

## Environment

See [.env.example](./.env.example) for configuration variables and example values for local development and Docker Compose.

## License

[BSD-2-Clause](./LICENSE)

## Contributing

See [Contributing](./CONTRIBUTING.md)

## AI usage

We use AI tools to help write code and documentation for the openXeco ATLAS Connector. Human judgment guides what we build and how we build it. Before pushing changes, we carefully review every line of code, including code written with AI assistance.

## Roadmap

- Import multiple registrations from a JSON file.
- Add multi-factor authentication (MFA).
- Integrate with openXeco CORE V2 once available.
