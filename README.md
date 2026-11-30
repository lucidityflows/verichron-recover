# Recover

**A multi-tenant debt recovery platform for collection agencies and the consumers who owe them, built by one person between June 2025 and March 2026, and never launched.**

Recover was built toward a pilot with three small agencies. In early 2026 its author, Robert Torres, decided not to take it to market, and its cloud environments were shut down in May 2026. It is published here as a code example: twelve backend services, six front ends and the end-to-end tests that prove the rules they keep. The repository was cleaned of real details before publication.

## Read first

- **[Recover](https://lucidityflows.github.io/recover-white-paper.pdf)**, the white paper: why it was built, what it became, why it stopped, and what it taught.
- **[Recover: Design of a Multi-Tenant Debt Recovery Platform](https://lucidityflows.github.io/recover-technical-paper.pdf)**, the technical paper: every major design decision, with a status register that checks each claim against this code ([on GitHub](https://github.com/lucidityflows/lucidityflows.github.io/blob/main/content/recover-white-paper/WHITE-PAPER.md), [register](https://github.com/lucidityflows/lucidityflows.github.io/blob/main/content/recover-white-paper/STATUS.md)).

The design documents in `docs/` were written while the system was being built and describe more than was finished. Where they and the code differ, the register says which is which: Implemented, Partial, Designed only or Not built.

---

## What it shows

1. **Agencies kept apart; consumers allowed across.** Every staff token is fenced to one agency and checked on every request. A consumer who owes debts to several agencies signs in once and sees them together, through a separate read model built only from events, so no agency-facing query crosses the line. The consumer owns their own information and decides what each agency receives.
2. **Contact rules enforced at the moment of sending.** Every collection email and text message is checked on the server immediately before dispatch: permitted hours in the consumer's time zone, contact frequency, and requests to stop. Voice calls were not yet checked when development ended.
3. **The money kept apart from the daily work.** The debt ledger holds no collector, queue or dial-attempt state, so reassigning work never touches the financial record.
4. **A model that proposes and a person who decides.** Imported creditors are matched to a platform-wide list with Vertex AI, with a deterministic fallback. Nothing is merged automatically; every likely match goes to a person.
5. **A history that shows when it has been changed.** Audit records are linked by SHA-256 to the previous record about the same entity, so a partial edit breaks the chain.
6. **Tests that prove promises, not functions.** The journey tests start from a written list of system rules ([`e2e/docs/system-rules.md`](e2e/docs/system-rules.md)): what an agency needs, what compliance requires, and what the product promises. Each test is tied to the rule it proves and runs against the whole system in Docker. CI runs 160 journey cases: 156 pass, one is skipped (the consumer lifecycle, which waited on the deferred consumer portal) and three are marked to-do (dunning stop-work cases, written but not enabled).

---

## System topology

A PNPM monorepo: 12 NestJS services, 6 React (Vite) front ends and 13 shared packages. Each service is a bounded context with its own logical PostgreSQL database; in staging these shared one Cloud SQL instance, with separate instances planned after the pilot. Services communicate through Google Cloud Pub/Sub events and request/reply orchestration, with HMAC-signed internal HTTP calls.

### Backend services (`apps/api-*`)

| Service | Context | Storage | Responsibility |
| :--- | :--- | :--- | :--- |
| **`api-users`** | Identity and access | PostgreSQL | Platform, agency-staff and consumer identities; roles and permissions; context switching ([README](apps/api-users/README.md)) |
| **`api-organizations`** | Agencies and policy | PostgreSQL + Redis | Agency lifecycle and onboarding, teams, compliance settings, real-time notifications ([README](apps/api-organizations/README.md)) |
| **`api-debts`** | Debt ledger | PostgreSQL + Redis | Debts and portfolio imports, statute-of-limitations calculation, creditor list and AI matching ([README](apps/api-debts/README.md)) |
| **`api-debtors`** | Consumer records | PostgreSQL | Consumer identity and personal data, consent preferences, linking consumers to their sign-in ([README](apps/api-debtors/README.md)) |
| **`api-transactions`** | Money and legal state | PostgreSQL | Stripe payments and installment plans, settlement offers, bankruptcy records ([README](apps/api-transactions/README.md)) |
| **`api-collectors`** | Collector work | PostgreSQL + Redis | Work queues, the single view of a consumer, skills, territories and activity ([README](apps/api-collectors/README.md)) |
| **`api-communications`** | Sending | PostgreSQL + MongoDB | Email and SMS, with contact rules checked at the moment of sending; message log ([README](apps/api-communications/README.md)) |
| **`api-voice`** | Telephony | PostgreSQL | Twilio calling on each agency's own account; in progress when development ended ([README](apps/api-voice/README.md)) |
| **`api-workflows`** | Rules | PostgreSQL + Redis | What to automate and when: dunning cadences and stage transitions, with delayed jobs on BullMQ ([README](apps/api-workflows/README.md)) |
| **`api-automations`** | Execution | — | How automated assignments and escalations run ([README](apps/api-automations/README.md)) |
| **`api-analytics`** | Reporting | Redis | Analytics assembled across services by event orchestration |
| **`api-audits`** | Audit | Partitioned PostgreSQL | Hash-chained audit records, chain verification, audit packages built in the background; long-term archive in progress ([README](apps/api-audits/README.md)) |

### Front ends (`apps/ui-*`)

| Application | For | What it is |
| :--- | :--- | :--- |
| **`ui-ops`** | Platform staff | Agency onboarding, roles, the shared creditor list, communications sandbox, system health, audit log |
| **`ui-managers`** | Agency managers | A calm control panel ("quiet power"): analytics, portfolio imports, teams, compliance settings, audit requests and reports |
| **`ui-collectors`** | Collectors | A workbench for one consumer's full history, and a "flow state" mode for working call after call |
| **`ui-consumers`** | Consumers | A calm cross-agency portal. Screens built; connecting them to the services was planned for after the pilot |
| **`ui-auth`** | Everyone | Shared sign-in that hands each person to the right front end |
| **`ui-marketing`** | Prospective agencies | Public product site |

### Shared packages (`packages/*`)

* **`@verichron/auth`**: token guards and request-context extractors for the three kinds of user.
* **`@verichron/security`**: HMAC-SHA256 signing of internal service calls.
* **`@verichron/events`**, **`event-publisher`**, **`event-subscriber`**: event contracts and Pub/Sub transport.
* **`@verichron/event-orchestrator`**: request/reply over Pub/Sub with correlation IDs and timeouts.
* **`@verichron/api-client`**, **`contracts`**, **`enums`**: shared types and generated API clients.
* **`@verichron/error-handling`**: a shared exception hierarchy with machine-readable codes.
* **`@verichron/testing`**, **`eslint-config`**, **`tsconfig`**: shared tooling.

---

## Design documents

Start with the [project overview](docs/PROJECT-OVERVIEW.md) and the [API design principles](docs/DESIGN_PRINCIPLES.md). These documents record the intended design; the technical paper's register records what was built.

* **Multi-tenancy:** [Multi-agency consumer access](docs/MULTI-ORG-DEBTOR-COMPLIANCE-STRATEGY.md) · [Redis read model](docs/architecture/REDIS-READ-MODEL.md) · [Centralized authentication](docs/Centralized-Auth.md)
* **Compliance and audit:** [Communication compliance ("block, don't flag")](docs/COMMUNICATION-COMPLIANCE-STRATEGY.md) · [Audit service proposal](docs/proposals/AUDITS-API-PROPOSAL.md) · [Platform admin audit supplement](docs/proposals/PLATFORM-ADMIN-AUDIT-CASE-SUPPLEMENT.md)
* **Domain:** [Debt lifecycle entities](docs/architecture/DEBT-LIFECYCLE-ENTITIES.md) · [Creditor matching with Vertex AI](recent-docs/APPROVED-VERTEX-AI-IMPORT-STRATEGY.md) · [Collector workstation](docs/architecture/COLLECTOR-WORKSTATION.md) · [Event orchestration](docs/architecture/EVENT-ORCHESTRATION.md) · [Redis standardization proposal](docs/proposals/REDIS-STANDARDIZATION-PROPOSAL.md)

---

## Running it locally

Requires Node 22, pnpm 9 and Docker.

```bash
# Install, build the shared packages, then install again to link their builds
pnpm install
pnpm --filter "{packages/*}" build
pnpm --filter "{libs/*}" build
pnpm install

# Lint and unit tests
pnpm lint
pnpm test

# Journey tests: start the full stack in Docker, migrate, seed, run
pnpm e2e:setup
pnpm e2e migrate
pnpm e2e seed
pnpm e2e:test
```

The same sequence runs in CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

---

## Author and license

* **Robert Torres**, sole developer. Founder of [Verichron Inc.](https://verichroninc.com), which now makes Verichron, a forensic tool that runs entirely on the user's own computer. [GitHub `@lucidityflows`](https://github.com/lucidityflows) · `robert.torres@verichroninc.com`
* **License:** Copyright © 2025–2026 Verichron Inc. All rights reserved. Published for reading as a code example; see [LICENSE](LICENSE).
