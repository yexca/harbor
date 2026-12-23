# Contributing

Read [AGENTS.md](AGENTS.md) and the area guide it names for the files you change.

Keep changes focused and maintain English across the application and docs.
Harbor deliberately uses Go's standard library and one TypeScript browser script
compiled without a bundler. Tooling must not add a production runtime or further
frontend build requirements without a clear need.

## Workflow

1. Create a focused branch from `main`.
2. Implement the change and update the documentation that owns the behavior.
3. Run the appropriate [Makefile checks](docs/development/testing.md).
4. Run `make sensitive-check`, stage only intended files, and review
   `git diff --cached` and `git diff --cached --check`.
5. Commit through your configured signing setup, using the
   [commit format](docs/development/commit-and-release.md#commit-format).

Do not commit runtime data, real service endpoints, credentials, personal paths,
or generated build/test artifacts. Use `example.com`, `*.example`, and
documentation IP ranges for examples; use `localhost` only for local setup.

Local setup is in [development](docs/development/local-dev.md). Merge, version,
and release conventions are in [commit and release](docs/development/commit-and-release.md).
For vulnerabilities, follow [SECURITY.md](SECURITY.md).
