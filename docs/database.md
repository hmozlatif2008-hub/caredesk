# Database model

The application database target is MySQL with InnoDB. InnoDB is configured explicitly so foreign keys remain enforced even when a local server defaults to MyISAM. All user owned data includes `organisation_id`; API queries always constrain records to the authenticated user’s organisation. The registration flow creates one organisation, owner role, and user in a single transaction. PHPUnit uses in-memory SQLite for isolated tests; local and deployed app environments use MySQL.

Patient records intentionally store contact and scheduling information only. The schema has no free-text patient notes field and does not store diagnoses or prescriptions.

## ERD

```mermaid
erDiagram
  ORGANISATIONS ||--o{ USERS : owns
  ORGANISATIONS ||--o{ ROLES : defines
  ROLES ||--o{ USERS : grants
  ORGANISATIONS ||--o{ PRACTITIONERS : employs
  ORGANISATIONS ||--o{ CONSULTATION_TYPES : offers
  PRACTITIONERS ||--o{ AVAILABILITY_SLOTS : schedules
  ORGANISATIONS ||--o{ PATIENTS : registers
  PATIENTS ||--o{ APPOINTMENTS : books
  PRACTITIONERS ||--o{ APPOINTMENTS : attends
  CONSULTATION_TYPES ||--o{ APPOINTMENTS : categorizes
  ORGANISATIONS ||--o{ AGENTS : configures
  AGENTS ||--o| AGENT_CONFIGURATIONS : has
  AGENTS ||--o{ KNOWLEDGE_BASE : references
  ORGANISATIONS ||--o{ TELEPHONE_NUMBERS : configures
  ORGANISATIONS ||--o{ CALLS : receives
  AGENTS ||--o{ CALLS : handles
  PATIENTS ||--o{ CALLS : may_make
  CALLS ||--o| TRANSCRIPTIONS : has
  CALLS ||--o| CALL_RECORDINGS : has
  ORGANISATIONS ||--o{ MESSAGES : receives
  ORGANISATIONS ||--o{ CLINIC_NOTIFICATIONS : emits
  ORGANISATIONS ||--o{ SUBSCRIPTIONS : pays
  SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : defines
  SUBSCRIPTIONS ||--o{ INVOICES : bills
  ORGANISATIONS ||--o{ AUDIT_LOGS : records
  ORGANISATIONS ||--o{ CONSENTS : stores
```

## Table map

| Table | Purpose and tenant boundary |
| --- | --- |
| `organisations`, `users`, `roles` | Clinic workspace, members, and role permissions. |
| `practitioners`, `consultation_types`, `availability_slots` | Clinic schedule configuration. Once recurring hours are saved, appointment creation enforces them. |
| `patients`, `appointments`, `consents` | Minimum patient contact data, booked visits, and consent records. |
| `agents`, `agent_configurations`, `knowledge_base`, `telephone_numbers` | Agent settings, clinic approved content, and phone line configuration. No live telephony adapter is included. |
| `calls`, `transcriptions`, `call_recordings` | Call history and optional secured media metadata. Recording download routes verify tenant ownership. Seed content is fictional development data. |
| `messages`, `clinic_notifications` | Patient messages and clinic workspace notices. |
| `subscription_plans`, `subscriptions`, `invoices` | Subscription display and billing records. Payment processing is not connected. |
| `audit_logs` | Organization-scoped activity history table. |

Appointments are checked inside a transaction. The service locks the practitioner row, verifies the patient and practitioner belong to the same organization, then rejects overlapping non-cancelled visits for that practitioner.
