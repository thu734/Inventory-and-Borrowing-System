# SYS-01 — Shared Database Foundation

## Scope

SYS-01 provides the shared PostgreSQL/Prisma foundation for F-01 through F-10. It defines persistence and integrity only; it does not implement catalog, borrowing-request, or checkout endpoints.

The schema contains `User`, `Session`, `EquipmentModel`, `Asset`, `BorrowRequest`, and `Loan`. Availability is derived from `Asset.serviceability` and the absence of an active Loan. An active Loan has `returnedAt IS NULL`.

## Setup

Use the [README](../README.md) for locked installation (`npm ci`), configuration, explicit migrations/seed and the guarded full PostgreSQL runner. Host commands require Node >=24.14.0 <25; Docker setup has its own prerequisites. Use only development or owned disposable databases. Seed values are supplied privately through ignored local configuration; existing identities and transactions are preserved.

Foundation assertions, seed-preservation tests and migration tests use different setup requirements. The guarded runner provisions their separate databases and cleans only its owned resources; `npm run test:db` is not a substitute for that full lifecycle. Actual outcomes and versions are recorded in [traceability](traceability.md).

## Shared interfaces

F-01 consumes `User.normalizedEmail`, `User.displayName`, `User.passwordHash`, `User.role`, `User.isActive`, and all `Session` fields through its `PrismaAuthStore` adapter. F-02 reads `EquipmentModel` and `Asset`; F-04 uses `BorrowRequest` and `Loan`. Feature branches must use this schema and migration rather than duplicate models or migrations.

The partial unique index `Loan_one_active_per_asset` enforces at most one active Loan per Asset. The composite Loan foreign key also requires the Loan borrower and asset to match its BorrowRequest. Checkout must still perform an atomic domain transaction and translate a uniqueness conflict into its approved safe conflict response.

<a id="dependency-audit"></a>

## Dependency exposure

Recorded runtime/build dependency exposure and owner dispositions are maintained in the [acceptance record](sprints/sprint-3/evidence/wp08-acceptance-handoff.md#dependency-exposure). Historical audit results are not current measurements.
