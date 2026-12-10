# Test and verification notes

Run backend feature and unit tests with:

```powershell
cd backend
php artisan test
```

The suite covers authentication and account registration, patient and message tenant isolation, patient persistence, appointment overlap rejection, availability suggestions and weekly schedules, role permission enforcement, profile updates, and password changes.

Build the frontend with:

```powershell
cd frontend
npm run build
```

The production build splits chart code into its own chunk. Check the UI at small phone, tablet, and desktop widths before deployment. The local database seeder uses fictional clinic data and should only be run in development.

The application targets MySQL and requires PHP’s `pdo_mysql` extension. On this workstation, migrations and the fictional seed completed against MySQL 8.4.7; all 30 tables use InnoDB. PHPUnit uses in-memory SQLite and currently passes 16 tests with 52 assertions. The local Vite proxy smoke check returned 204 for CSRF, 200 for demo login, 200 for the authenticated user endpoint, and 422 for an intentionally empty registration request. Before deployment, apply migrations and smoke-check against the target server version and credentials.
