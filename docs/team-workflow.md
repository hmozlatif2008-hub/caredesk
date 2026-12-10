# Team workflow for a 19 person project

This structure keeps the requested team size while limiting active implementation owners in each phase.

## Ownership

- **Database (all 19):** agree on table names, tenancy rules, migrations, and seed data before frontend or API changes. One reviewer from each domain signs off the ERD and indexes.
- **Frontend (maximum 5 active implementers):** design system and shell; dashboard and reporting; appointments and calendar; patients and calls; agents, settings, and notifications. The other 14 support accessibility review, documentation, acceptance scenarios, and provider research.
- **Backend (maximum 3 active implementers):** authentication/tenancy/security; patients/practitioners/appointments; calls/agents/dashboard/engagement. Remaining members handle integration review, data validation, docs, and security review.

## Git flow

1. Keep `main` releasable. Branch from current `main` using `codex/<area>-<short-task>` or the team’s equivalent.
2. Keep one domain per pull request. Include migration notes, API request/response examples, and screenshots for UI changes.
3. Require a domain owner plus a security/data reviewer for tenant or patient data changes.
4. Rebase or merge `main` before review; run formatter, automated checks, and migration checks locally.
5. Use fictional seed data only. Never include patient exports, access tokens, passwords, or provider credentials in commits.

## Suggested team split

| Work area | Implementers | Review/support |
| --- | ---: | --- |
| Database and ERD | 19 contributors in review groups | Domain representative per table cluster |
| React product UI | 5 | 14 UX, accessibility, acceptance, and documentation |
| Laravel API | 3 | 16 integration, security, data validation, and documentation |
