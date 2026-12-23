# ADR-0004: TypeScript Browser Script

Status: Accepted. Amends the frontend build decision in
[ADR-0001](ADR-0001-lightweight-runtime.md); the rest of that decision stands.

## Context

The browser script grew to several hundred lines with shared mutable state,
draft values that distinguish `undefined`, `null`, and empty, and API shapes
defined in Go. A syntax check could not catch a mistyped field, a missing null
check, or a wrong element ID.

## Decision

Write the browser script in strict TypeScript at `server/web/app.ts` and compile
it with `tsc` to `server/web/app.js`. The `typescript` package, pinned in
`package.json` and `package-lock.json`, is the only npm dependency. There is no
bundler, framework, or minifier, and the output stays a single classic script at
the same `/app.js` URL.

Do not commit the compiled script. Make targets and the Docker build generate it
from source. Go embeds assets by name, so compiling without it fails immediately
instead of producing a server with a missing script.

## Consequences

The runtime is unchanged: one Go process with embedded local assets, and no
Node.js or npm package in the image. Building from source now needs Node.js and,
once per compiler version, access to the npm registry. `go run ./server` in a
fresh checkout needs `make web-build` first; `make run` handles it.

Types for API responses and page elements are declared by hand. They describe
what the server and `index.html` provide but are not checked against them.
