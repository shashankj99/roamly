<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Roamly project context

Roamly is a travel agency portal with a public travel site, customer accounts, admin and agent/staff workspaces, and vehicle rental offers from multiple providers. A supplier portal is optional for a later phase. The project is in planning. Keep changes to documentation unless implementation is requested.

| Context | When to read it |
| --- | --- |
| [Project overview](.agents/project-overview.md) | When onboarding or checking how the website, accounts, and workspaces fit together. |
| [Product requirements](.agents/product-requirements.md) | Before scoping a feature or checking what the client asked for. |
| [Business workflows](.agents/business-workflows.md) | Before mapping enquiries, quotes, bookings, rentals, payments, or status transitions. |
| [Roles and permissions](.agents/roles-and-permissions.md) | Before deciding who can see a record or perform an action. |
| [Domain model](.agents/domain-model.md) | Before naming business records, defining relationships, or drafting a schema. |
| [Delivery plan](.agents/delivery-plan.md) | When sequencing work and identifying dependencies or release review steps. |
| [Decisions and open questions](.agents/decisions-and-open-questions.md) | Before relying on a business rule or architecture assumption, and when recording a decision. |
| [Design system](.agents/design-system.md) | Before designing or changing the public site, customer account, dashboard, shared components, or UI interactions. |
| [Design research](.agents/design-research.md) | When revisiting a design pattern, comparing alternatives, or tracing a design decision to Lekha or a travel reference. |
| [System architecture](.agents/system-architecture.md) | Before making data model, persistence, deployment, authorization, or integration decisions. SQLite is the database for this release. |

Open the context files relevant to the task. Treat open business and architecture decisions as proposals until confirmed.
