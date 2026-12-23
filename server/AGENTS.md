# Server Agent Guide

The root [`AGENTS.md`](../AGENTS.md) invariants apply here. Browser files follow
[`web/AGENTS.md`](web/AGENTS.md).

## Ownership

- `main.go` composes HTTP, validation, and sessions; `store.go` owns persistence;
  `icons.go` owns outbound requests and image validation. They stay one
  `package main`. Extract a module when an actual workflow warrants it, not for
  speculative layering.
- Run Go commands from the repository root, after `make web-build`: Go embeds the
  generated `web/app.js`.

## Requests

- For a route that changes saved data, copy `updateService` in `main.go` and its
  store method `update`: `readJSON`, validate, one store call, `storeError`,
  `writeJSON`. Register it through `a.editor`, as for any route that triggers an
  outbound request.
- Keep the same-origin checks, body limits, and unknown-field rejection. Reading
  the collection without a password is intentional.
- Errors from the validation helpers reach the user, so write them as complete
  sentences. Log store and network errors, and answer with a generic message
  that reveals no upstream response, path, or credential.

## Persistence

- Hold the store lock, build the next value, and pass it to `commit` or
  `commitSite`. They persist first and update memory only on success; nothing
  else assigns saved state after startup.
- Keep temporary files in the destination directory, so publication is a rename
  on one filesystem.
- Each JSON file has its own schema version, independent of `VERSION`.

## Outbound Requests

- Use `newIconClient` and `fetchBytes`. Private LAN targets are intentional;
  loopback, link-local, multicast, and unspecified addresses are not.
- Reject embedded credentials, validate every redirect, and dial the address
  that was validated instead of resolving the name again.
- Keep the time, size, and concurrency bounds, and pass the request context on.
- Validate the contents of every fetched or uploaded image before storing it.

## Tests

`main_test.go` drives the real handler: build it with `testApp`, which uses a
temporary directory, and send requests with `request`. A change to saved data
covers a restart, a failed write, and files from before the change.

## Which Section To Open

| Change | Section |
| --- | --- |
| A route or its request contract | [Request Contracts](../docs/architecture/index.md#request-contracts) |
| Stored fields, limits, or compatibility | [Data Model](../docs/architecture/data-model.md) |
| Authentication, sessions, or mutations | [Requests and Sessions](../docs/development/security.md#requests-and-sessions) |
| Icon fetching or image validation | [Outbound Icons](../docs/development/security.md#outbound-icons) |
| An environment variable | [Configuration](../docs/operations/configuration.md) |
| What a check covers | [Testing](../docs/development/testing.md) |
