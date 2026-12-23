# Agent Guide

Harbor is a lightweight, self-hosted start page for a NAS: one Go process that
serves an embedded HTML, CSS, and TypeScript interface over a JSON file store.

## Where To Read Next

Before changing files under a path, read its guide, then open only the doc
sections it names.

| Path | Guide |
| --- | --- |
| Go files in `server/` | [`server/AGENTS.md`](server/AGENTS.md) |
| `server/web/` | [`server/web/AGENTS.md`](server/web/AGENTS.md) |
| `docs/`, any tracked Markdown | [`docs/AGENTS.md`](docs/AGENTS.md) |
| `scripts/`, `Makefile`, Docker files, `.github/` | The matching section of [Testing](docs/development/testing.md) |
| A commit, merge, version, or release | [Commit and Release](docs/development/commit-and-release.md) |

## Product Invariants

- The interface, errors, code comments, and documentation are English. There is
  no i18n layer.
- The runtime is one Go process with embedded local assets. Prefer the standard
  library. A dependency or build system needs an explicit requirement that the
  existing stack cannot reasonably handle, and an [ADR](docs/decisions/index.md).
- Automatic LAN/WAN switching, health polling, service discovery, media
  proxying, multi-user accounts, and synchronization are out of scope. Stop and
  discuss before adding any of them.
- Each service has one HTTP(S) address. `hidden` only affects the home screen:
  hidden services stay in All apps and the public API. Never imply that hiding
  a card restricts access.
- Saved data survives every change. Existing files keep loading, including
  services without `hidden`; a failed write keeps the previous file and memory
  state; an invalid file stops startup and is never replaced. A format change
  needs an explicit compatibility path and regression coverage.
- One process owns one data directory.
- Icon fetching is the only outbound traffic, always through the
  [bounded icon transport](server/AGENTS.md#outbound-requests).

## Validation

The [Makefile](Makefile) is canonical. Run the smallest sufficient target.

| Change | Target |
| --- | --- |
| Markdown | `make docs-check` |
| Go behavior / concurrency | `make backend-check` / `make test-race` |
| Browser source | `make web-check`, then exercise the affected flow in a browser |
| Any source or dependency | `make source-check` |
| `scripts/` | `make scripts-test` |
| Docker or runtime | `make docker-smoke` |
| Everything portable / the full Linux CI | `make ci-local` / `make ci` |

- When a check fails, fix the code. Do not loosen a rule, raise an `allowed`
  count, extend the privacy allowlist, or weaken a test to pass without the
  user's agreement.
- Turn a correction that source text can prove into a
  [source rule](docs/development/testing.md#source-rules), not another line here.
- Tests protect behavior, state transitions, or a regression. Do not add
  snapshot or implementation-mirroring tests for prose or visual changes. Use
  temporary directories, isolated containers, and reserved example domains and
  IP ranges; never test against saved NAS data.
- Before every commit, run `make sensitive-check` and read the staged diff. The
  scan is a heuristic, not proof that a change contains no private information.

## Release and Handoff

- Commit through the configured signing. If the signing agent is unavailable,
  stop and ask; never disable signing or replace the signer.
- A commit subject is `<type>(<scope>): <description>`, such as
  `fix(icons): preserve the previous icon after a failed fetch`
  ([Commit Format](docs/development/commit-and-release.md#commit-format)).
- Merge into `main` only when the user asks, and say whether you squash and why
  first ([Merging Into Main](docs/development/commit-and-release.md#merging-into-main)).
- Do not push, open or update a pull request, or post publicly without the
  user's explicit approval. Pushing a version tag publishes images.
- Never invent identifiers: versions come from [VERSION](VERSION), and issue and
  pull request numbers from the repository or the user.
- Keep runtime data, backups, credentials, personal endpoints and paths,
  screenshots of real collections, and local test artifacts out of Git.
- Report what changed, which checks ran, and any checks that could not run.
