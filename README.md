# AI Medical Call Center

CareDesk is a Laravel API and React workspace for clinic operations: patient contact records, appointment scheduling, call history, agent configuration, message drafts, notifications, and subscription records. Message drafts are saved but not delivered. The receptionist simulator uses fixed preview replies; no AI model, speech service, SIP provider, real call capture, or payment processor is connected.

## Languages and stack

- **PHP** — Laravel 13 REST API, Sanctum cookie authentication, Eloquent, and request validation
- **JavaScript (JSX)** — React 18 frontend, Vite, React Router, Axios, React Hook Form, Recharts, and Lucide
- **CSS** — Tailwind CSS and custom interface styles
- **HTML** — Vite application shell
- **Database** — MySQL for the application; PHPUnit uses an isolated in-memory SQLite database

## Run locally

### Backend

```powershell
cd backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
php artisan key:generate
```

The checked-in `.env.example` targets MySQL on `127.0.0.1:3306` and explicitly uses InnoDB so foreign keys and relational constraints work even when the server default is MyISAM. Create the `care_desk` database with `utf8mb4` and `utf8mb4_unicode_ci`, enable PHP’s `pdo_mysql` extension, and update `DB_USERNAME` and `DB_PASSWORD` for your MySQL account. The sample uses `root` with no password as a local default. Keep the session cookie host-only (`SESSION_DOMAIN=null`) and use `SANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173` for local browser authentication. Vite proxies `/api` and `/sanctum` to Laravel so the browser can use either local hostname without cross-origin cookie issues. SQLite remains available for isolated development or testing by setting `DB_CONNECTION=sqlite`.

```powershell
composer install
php artisan migrate --seed
php artisan serve
```

The development seeder creates a fictional Northstar Medical workspace. Sign in with `admin@northstar.example` and the demo password `ChangeMe123!`. Use this account only in a local development database; change it before any shared deployment.

### Frontend

In a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. Configure `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS`, and the browser API URL together when using another host. For email password reset, configure an actual mail transport; local `MAIL_MAILER=log` writes reset links to the application log.

## Data and security

- Every clinic-owned resource query is scoped to the authenticated `organisation_id`.
- Patient fields are limited to contact and visit coordination; the schema does not include free-text patient notes.
- Appointment create/update checks patient and practitioner ownership and prevents overlapping non-cancelled appointments for the same practitioner.
- Message composition stores an unsent draft. Email and SMS delivery require a configured provider.
- The AI simulator is clearly marked as a preview. It cannot place calls, access a live LLM, diagnose, prescribe, or create appointments.
- Call recording metadata is private; a tenant-checked download endpoint serves the media only when a stored file exists.

See [database model](docs/database.md), [API routes](docs/api.md), [verification notes](docs/testing.md), [implementation plan](docs/implementation-plan.md), and [team workflow](docs/team-workflow.md).

## Development checks

```powershell
cd backend
php artisan test
```

```powershell
cd frontend
npm run build
```
