# REST API

The API is rooted at `/api`. Private routes use Laravel Sanctum session cookies and require an active member of an organization. Mutating and read routes use organization role permissions in addition to tenant-scoped queries.

## Authentication

| Method | Route | Access |
| --- | --- | --- |
| POST | `/register` | Public; creates a clinic, owner role, and owner account. |
| POST | `/login` | Public; starts a session. |
| POST | `/logout` | Authenticated. |
| GET | `/user` | Authenticated. |
| PUT | `/profile/password` | Authenticated; validates current password before changing it. |
| POST | `/forgot-password` | Public; uses configured mail transport. |
| POST | `/reset-password` | Public; requires a valid reset token and a 12 character password. |

## Clinic operations

| Method | Route | Permission |
| --- | --- | --- |
| GET | `/dashboard/stats` | Active clinic member |
| GET | `/dashboard/recent-calls` | `calls.view` |
| GET | `/dashboard/upcoming-appointments` | `appointments.view` |
| GET/POST | `/patients` | `patients.view` / `patients.manage` |
| GET/PUT/PATCH/DELETE | `/patients/{id}` | View / manage |
| GET/POST | `/rendez-vous` | `appointments.view` / `appointments.manage` |
| GET/PUT/PATCH/DELETE | `/rendez-vous/{id}` | View / manage; DELETE cancels the appointment. |
| GET | `/availability` | `appointments.view`; takes practitioner, date, and optional duration. |
| GET | `/availability/schedule` | `appointments.view`; reads weekly hours for one clinic practitioner. |
| PUT | `/availability` | `appointments.manage`; replaces one practitioner’s weekly hours. |
| GET/POST/PUT/DELETE | `/practitioners` | View / manage; DELETE archives the practitioner. |
| GET | `/appels`, `/appels/{id}` | `calls.view` |
| GET | `/appels/{id}/recording` | `calls.view`; tenant-checked private download. |
| GET/POST/PUT/DELETE | `/agents`, `/knowledge-base` | `agents.manage` |
| GET | `/messages`, `/messages/{id}` | `messages.view`; list results omit message bodies. |
| POST | `/messages` | `messages.manage`; creates a stored draft only, with no email/SMS delivery. |
| DELETE | `/messages/{id}` | `messages.manage`; removes unsent drafts only. |
| GET/POST/PUT | `/users`, `/roles` | `settings.manage`; user access and roles are scoped to the clinic. |

## Engagement, settings, and billing

Private routes also include notifications, clinic settings, profile, users, roles, subscription plans, current subscription, and invoices. Role permissions can include `patients.view`, `patients.manage`, `appointments.view`, `appointments.manage`, `calls.view`, `agents.manage`, `messages.view`, `messages.manage`, and `settings.manage`. The owner role receives `*`.

Paginated endpoints use Laravel’s standard `{data, links, meta}` shape. Validation errors return HTTP 422 with field errors. Resource lookups return 404 when the requested id is outside the authenticated clinic.
