# Harbor Documentation

Documentation is organized by what the reader needs to do. All pages are English;
there are no locale directories or translation workflows.

| Task | Entry point |
| --- | --- |
| Understand the scope | [Overview](overview.md) |
| Start and use Harbor | [User guide](user/index.md) |
| Deploy with Docker | [Docker](operations/docker.md) |
| Configure the server | [Configuration](operations/configuration.md) |
| Back up or recover data | [Data and reliability](operations/data.md) |
| Diagnose a problem | [Troubleshooting](operations/troubleshooting.md) |
| Secure a deployment | [Deployment security](operations/security.md) |
| Understand modules and requests | [Architecture](architecture/index.md) |
| Understand persistence | [Data model](architecture/data-model.md) |
| Develop and validate | [Local development](development/local-dev.md), [testing](development/testing.md) |
| Change sensitive code | [Secure development](development/security.md) |
| Commit or prepare a release | [Commit and release](development/commit-and-release.md) |
| Review lasting decisions | [ADRs](decisions/index.md) |
| Review release-oriented changes | [History](history/index.md) |

Repository contracts: [Agent guide](../AGENTS.md) with area guides for the
[server](../server/AGENTS.md), [browser](../server/web/AGENTS.md), and
[documentation](AGENTS.md), [design](../DESIGN.md),
[contributing](../CONTRIBUTING.md), [security reporting](../SECURITY.md),
[privacy](../PRIVACY.md), and [asset provenance](../ASSETS.md).

Keep current behavior in the page that owns it. Use ADRs for durable decisions
and history for release summaries, not as substitutes for current documentation.
