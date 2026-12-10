# AI Medical Call Center — implementation plan

## Initial inspection

- The workspace contained only Git metadata; there was no application source or installed project dependency to preserve.
- Node.js 24, npm 11, PHP 8.5, and Composer 2.10 are available.
- PHP has both `pdo_mysql` and SQLite support. The application targets MySQL; PHPUnit uses isolated in-memory SQLite.
- The requested stack is React, Vite, Laravel, Sanctum, Eloquent, and MySQL.

## Delivery sequence

1. **Data model and tenancy:** define a normalized ERD and MySQL-compatible migrations, tenant ownership, relational constraints, and realistic fictional seeds.
2. **Project foundations:** establish the React/Vite app and Laravel API, environment examples, code conventions, and setup instructions.
3. **Design system and navigation:** implement the responsive clinic dashboard shell, accessible controls, reusable form/table/status components, and a restrained navy/cyan healthcare visual system.
4. **Core workflows:** connect authentication, patients, practitioners/availability, appointments, call history, AI agent configuration/simulator, messages, notifications, and dashboard reporting to API services.
5. **Remaining product areas:** cover subscription/invoices and organization/user/role/profile/security/language settings with working navigation and data-backed forms/lists where the API supports them.
6. **Security and business rules:** enforce tenant isolation, authorization, validation, safe patient data minimization, and appointment-overlap prevention in backend services/requests/policies.
7. **Verification and handoff:** run available project checks, fix errors found, document exact commands and remaining external dependencies; do not represent simulated voice/LLM features as live integrations.

## Product decisions

- This is an authenticated operations application, so its primary experience is a dashboard and task-oriented navigation. The generated design search favored a marketing landing page pattern, which does not fit the product; that pattern will not be applied to authenticated screens.
- Use the generated calm healthcare palette and readable typography as a starting point, with stronger navy text and surfaces where needed to preserve WCAG text contrast. Use Lucide SVG icons, visible keyboard focus, reduced-motion support, and responsive layouts.
- Patient-facing AI remains a simulator until a real provider is configured. It will not diagnose, prescribe, or imply that a call or external AI request occurred.
- MySQL is the application database target. A working local database configuration must be explicit; no browser storage will substitute for persistence.

## Current status

- [x] Inspect workspace and runtimes
- [x] Generate/persist initial visual design guidance
- [x] Write implementation plan
- [x] Scaffold frontend and backend
- [x] Implement database/API and product workflows
- [x] Connect and verify the application
- [x] Complete setup and security documentation

## Delivered implementation

- Laravel REST API with Sanctum session authentication, tenant scoping, role permissions, request validation, audit logging, relational migrations, and fictional clinic seed data.
- React workspace connected through Axios with protected navigation, authentication screens, dashboard reporting, patients and appointments, daily/weekly/monthly calendar, calls/transcripts, agent configuration and knowledge base, stored unsent message drafts, notifications, subscription/invoice views, and clinic/user/role/profile/security/language settings.
- Team access supports account creation, role assignment/deactivation, role permission edits, and self-service password changes. Message drafts are never represented as delivered.
- Appointment services enforce clinic ownership, saved weekly practitioner availability, and overlap prevention. Patient resources expose only the contact and scheduling fields used by the interface.
- AI, voice, speech, telephony, and billing boundaries are represented as provider interfaces or truthful preview/configuration screens. No external provider is presented as connected.
- Setup, API, database ERD, testing, and team ownership documentation are in `README.md` and `docs/`.

## Verification and deployment requirements

- `npm run build`: passed; the call activity chart is a separate lazy-loaded bundle.
- MySQL migrations and seed: passed on local MySQL 8.4.7; all 30 tables use InnoDB and fictional clinic data loaded.
- `php artisan test`: 16 tests and 52 assertions passed on isolated SQLite. PHP `pdo_mysql` is available.
- Final on-screen browser review was blocked when the Windows Computer Use helper could not determine Chrome’s current URL. The production build passed, but a person should still review the screens at phone, tablet, and desktop widths.
- Real AI, voice/telephony, outbound email/SMS, billing, and two-factor services still need provider selection and credentials before those capabilities can be live.
