# Contributing to the openXeco ATLAS Connector

Use this guide to report bugs, propose features, and submit pull requests for the connector. To run it locally,
follow the [Quick Start](./README.md#quick-start-development).

---

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](./code_of_conduct.md). Please read it before contributing.

---

## How Can I Contribute?

### Reporting Bugs

Open a GitHub issue and include:

- The connector version and the affected workflow, such as openXeco import or ATLAS synchronization.
- The steps to reproduce the issue, what you expected, and what happened.
- Your setup, including whether you used `pnpm dev` or Docker Compose.
- Relevant error messages or screenshots, with credentials, tokens, and personal data removed.

### Suggesting Features

Open a GitHub issue describing what you’re trying to do, how the connector handles it today, and what you’d like to
change. If you’ve considered alternatives, mention them.

### Pull Requests

Fork the repository and create a feature branch from `main`. Follow the project’s coding standards, add tests where
applicable, and update any affected documentation. Before opening your pull request, follow the
[Pull Request Process](#pull-request-process).

**AI-assisted contributions.** AI tools may assist with a contribution, but we do not accept pull requests produced
entirely by AI. Contributors must make a substantive contribution to the design or implementation and be able to explain
and revise the proposed changes. Reviewing, testing, or submitting AI-generated work alone does not meet this requirement.

---

## Coding Standards

### Code Style

The [Biome configuration](./biome.json) defines the project’s formatting and lint rules. From the repository root,
run `pnpm lint` to check the code or `pnpm lint:fix` to apply automatic fixes.

### TypeScript

Write application code in TypeScript. Before committing, run `pnpm typecheck` from the repository root to check both
the backend and frontend.

### Git Commit Messages

Use clear, descriptive commit messages:

```
feat: add user registration endpoint
fix: resolve database connection timeout
docs: update authentication guide
refactor: simplify repository structure
```

**Prefixes:**

- `feat` - New feature
- `fix` - Bug fix
- `docs` - Documentation changes
- `style` - Code style changes (formatting, no logic)
- `refactor` - Code refactoring
- `test` - Adding or updating tests
- `chore` - Maintenance tasks

---

## Testing

### Running Tests

Run these commands from the repository root:

```bash
# Run the full test suite
pnpm test

# Run one backend test file, using a path relative to packages/backend
pnpm --filter @openxeco/atlas-connector-backend test src/actions/atlas/push-entity.test.ts
```

### Writing Tests

Place backend tests beside the code they cover in `*.test.ts` files. Follow nearby Vitest examples and name each
test after the behavior it verifies, such as `it('preserves explicit cancellation', ...)`.

---

## Documentation

Update the README when a change affects setup, configuration, deployment, or a user workflow. For backend API changes,
update the affected Fastify route schemas so the generated reference at `/openapi` reflects the change.

---

## Pull Request Process

### Before Submitting

1. Sync your fork with `main`.
2. From the repository root, run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
3. If your change affects a user workflow, exercise it in the local development environment.

### PR Description

Summarize what changed and why. Link any related issue, using `Fixes #123` if the pull request resolves it. List the
automated checks you ran and describe any workflow you tested manually.

### Review Process

- All PRs require review before merging
- Address feedback promptly
- Keep PRs focused and reasonably sized

---

## Questions?

For bugs and feature requests, open a GitHub issue. For general questions about contributing, contact a developer
listed in [AUTHORS.md](./AUTHORS.md).

---

## License

By contributing to the openXeco ATLAS Connector, you agree that your contributions will be licensed under the [BSD-2-Clause license](./LICENSE).
