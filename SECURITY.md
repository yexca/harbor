# Security Policy

Harbor is a personal NAS start page. The current development branch receives
security fixes.

Viewing the collection is public to anyone who can reach the server. The optional
administrator password protects modifications and icon requests, not reading
service addresses. Home visibility is not an authorization boundary.

See [deployment security](docs/operations/security.md),
[secure development](docs/development/security.md), and [PRIVACY.md](PRIVACY.md)
for the implemented boundaries and data flows.

## Reporting

Report an undisclosed vulnerability privately on GitHub: open the repository's
security tab and select **Report a vulnerability**. Do not open a public issue,
and do not assume an email address found in Git history is a security contact.

Include the affected version or commit, prerequisites, synthetic reproduction
steps, expected/actual behavior, and impact. Do not attach passwords, session
cookies, real service configurations, or unredacted logs.

Authentication bypasses, unsafe icon processing, unauthorized network access,
script injection, and data corruption are relevant reports. Test only systems
you own or have permission to assess.
