# Documentation Agent Guide

These rules cover every tracked Markdown file, including `README.md`,
`DESIGN.md`, `CONTRIBUTING.md`, and the agent guides. The
[documentation map](README.md) shows which page owns a topic; update that page in
the same change as the behavior.

## Writing Rules

Docs describe the current system and its current decisions, not how it got
there.

- Write in present tense. Do not narrate change: no "previously", "no longer",
  "now", "was removed", version-dated asides, or before/after comparisons.
- When behavior changes, rewrite the affected section as if it had always been
  this way. Search for every statement the change contradicts, including the
  user guide, operations pages, and `README.md`.
- Compatibility that still runs is current behavior. State it as a rule, not as
  a story.
- State each fact in one place and link to it.
- Reference pages contain no TODOs, plans, or roadmaps.
- Examples use reserved domains, documentation IP ranges, and synthetic names.

## History and Decisions

- Pending changes go in [unreleased notes](history/unreleased.md), and release
  summaries in `docs/history/<tag>.md`.
- A lasting change to runtime dependencies, persistence, deployment, or product
  boundaries gets an [ADR](decisions/index.md). Amend an accepted decision by
  linking a new one.

## Agent Guides

Root rules load in every session, so a rule goes in the narrowest guide that
covers it and appears in only one. Keep the root guide near 80 lines and each
area guide under 4,000 characters. Prefer a
[source rule](development/testing.md#source-rules) to prose, and link to the doc
section that holds the detail.

## Validation

Run `make docs-check`. It resolves local links and heading anchors, so renaming a
heading also means updating the links to it.
