# Testing and Validation

The [Makefile](../../Makefile) is the canonical local and CI entry point. Choose
the smallest target that covers the change.

| Target | Scope |
| --- | --- |
| `make format` | Apply gofmt to repository Go files |
| `make format-check` | Fail on unformatted Go files without modifying them |
| `make test` | Go behavioral tests |
| `make test-race` | Go tests with the race detector; needs a compatible C compiler |
| `make vet` | Go static checks |
| `make backend-check` | Formatting, vet, and Go tests |
| `make web-check` | Strict type check of the browser TypeScript; not a browser integration test |
| `make web-build` | Compile `server/web/app.ts` to the `app.js` that Go embeds |
| `make docs-check` | Existence and containment of local Markdown link targets, and their heading anchors |
| `make source-check` | [Source rules](#source-rules) and the dependency list |
| `make scripts-test` | Repository privacy, link, and source checks and release tag, registry, and output validation |
| `make sensitive-check` | Index and non-ignored working files, including prospective untracked files |
| `make ci-local` | Backend, web, docs, source rules, checker tests, and a compiled local build |
| `make docker-build` | Build the production image as `harbor:check` by default |
| `make docker-smoke` | Build and exercise an isolated production container |
| `make ci` | `ci-local`, race testing, and Docker smoke; the Linux Actions sequence |

GitHub Actions invokes `make ci` and `make sensitive-check` on `main` pushes,
pull requests, manual CI runs, and version tags through the reusable release
validation job. Local validation does not imply that a remote CI run has occurred.
Targets that compile Go or check the browser script install the pinned TypeScript
compiler first when needed. There is no bundling step.

## Coverage and Browser Checks

Go tests cover CRUD across restarts, concurrent writes, write failures, invalid
configuration preservation, editing sessions, request validation, home visibility
compatibility, embedded assets, icon discovery, unsafe image/address rejection, and
finishing requests during shutdown.

For optional coverage, run `go test -cover ./...`. Add tests for observable
contracts or regressions, not line-by-line implementation details.

For UI changes, run `make web-check`, start an isolated preview, and exercise the
affected flow in a browser. Verify home/All apps visibility, add/edit/delete,
failed icon fetches, Settings preferences, keyboard dismissal, focus, and narrow
viewport scrolling as relevant. Type checking alone does not verify these flows:
element IDs and API shapes are declared in `app.ts`, not derived from the markup
or the Go types.
For motion changes, also check rapid open/close, switching between Settings,
All apps and the editor, nested delete cancellation, and reduced motion. Search
must keep the home cards intact and, in Edit mode, retain the final add tile.
Check that closing the editor restores the search and scroll position, that a toast
stays visible above a full All apps panel, and that selecting text past the edge of a
form keeps it open. Save a service while its icon is being fetched. Check both themes
and a narrow touch viewport; blur should remain confined to glass surfaces.
In the service editor, focus and refocus Name, including an 80-character value,
at narrow widths and short viewport heights. Only the form body should scroll
vertically; the header and actions remain visible, with no horizontal scrollbar.
Close the editor after scrolling down and reopen it: Name should be visible at
the top without shifting the page sideways.

## Source Rules

`make source-check` enforces the project rules that source text can prove. The
rules are the `sourceRules` table in [check.mjs](../../scripts/check.mjs):

| Rule | Use instead |
| --- | --- |
| Go code creates an HTTP client, request, or dialer | `newIconClient` and `fetchBytes` |
| Go code writes or renames a file | `writeAtomic` |
| Go code marks template content as trusted | `html/template` escaping |
| Browser code parses HTML | Created elements and `textContent` |
| Browser code calls `fetch` | `api` |
| Browser code reads or writes browser storage | `storageGet` and `storageSet` |
| Browser code uses `any` or a TypeScript suppression | A declared or narrowed type |
| Text outside tests uses a non-English script | English |

It also fails on any Go module and on any npm package other than `typescript`.
Go test files are exempt.

`allowed` counts the canonical uses in the file that owns each helper, so a second
use fails even there. Raise a count only when the canonical helper itself needs
another call. There is no inline suppression. Change a rule or the dependency
list together with the decision that justifies it, and cover a new rule in
`scripts/check.test.mjs`.

The rules match text, not program behavior: an aliased import or an indirect call
can pass. Reviewing the diff remains necessary.

## Docker Smoke Isolation

The smoke script creates a unique container with a dynamically assigned
loopback-only port and an anonymous `/data` volume. It verifies static assets,
password-protected writes, service creation/deletion, home visibility, persistence
across restart, and session invalidation. It never mounts deployment data or
contacts configured NAS services. The test service uses a reserved example URL.

Success, failure, and handled interruption remove the test container and its
anonymous volume. Forced process termination can prevent cleanup; inspect any
reported `harbor-smoke-*` resource before manually removing it.

## Documentation and Privacy Check Limits

The Markdown checker recognizes ordinary inline links/images and reference
definitions, skips fenced code, and checks local destinations and the headings
that their fragments name. It does not fetch external URLs or implement a full
Markdown parser.

The privacy scanner checks both staged content and existing non-ignored working
files. It flags common credential patterns, personal absolute paths, runtime
data filenames, and non-example HTTP(S) URLs. Binary content is not inspected
for embedded metadata. It prints locations and rule names instead of secrets.

Public references belong in [the exact URL allowlist](../../scripts/privacy-allowlist.json)
with owner files and a reason. It never suppresses credential/path findings.
Use reserved example domains or documentation IP ranges for ordinary fixtures;
literal prohibited addresses are appropriate only when testing address rejection.

Release script tests use synthetic registry names and temporary output files;
they never log in or push an image. Validate workflow syntax with `actionlint`
when editing `.github/workflows/`. Real registry authentication and multi-registry
publication require a configured GitHub Actions release run.

This is a heuristic and can miss secrets or flag intentional examples. Review
the actual staged diff and every allowlist change before committing. Ignoring a
file does not make it safe to share.
