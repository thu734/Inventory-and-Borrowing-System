#!/bin/sh
set -eu

# Deploy all pending migrations, then rerun the idempotent F-06 guard on every
# release. The guard locks, repairs and validates before the job can succeed.
npm run db:migrate
./node_modules/.bin/prisma db execute \
  --schema prisma/schema.prisma \
  --file prisma/migrations/20261129090000_f06_writer_guard/migration.sql
