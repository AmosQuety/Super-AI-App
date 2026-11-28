# Proposal: apply production schema changes with migrations, not `db push`

Status: proposal only, nothing here has been run. Written 2026-11-01 for the owner to decide.

## Problem

Render's build command is
`cd ../packages/ai-orchestrator && npm install && npm run build && cd ../../backend && npm install && npx prisma db push && npx prisma generate && npx tsc`.
`prisma db push` compares `schema.prisma` with the live Supabase database on every deploy and changes the database to match. That means:

- No reviewable, version-controlled record of what changed in production, which our own database rules require ("never modify production schemas without a migration").
- No rollback script for a schema change.
- A schema edit merged to `master` changes the live database on the next deploy with no separate approval step. (Prisma refuses changes that lose data unless forced, but the approval is implicit.)
- The repository's `backend/prisma/migrations/` folder is not used by Render. It also has no baseline, so it cannot build a fresh database (the local development database was built with `db push` for the same reason).

## Proposal

Move production to `prisma migrate deploy`, which applies only migration files that are committed and not yet recorded as applied. Steps, in order:

1. **Rehearse on a copy, never on production.** Dump the production schema and data (or use a Supabase branch) into a scratch database. Every step below runs there first.
2. **Prove the baseline matches reality.** Compare the live schema with `schema.prisma`:
   `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code`
   (run against the copy). It must report no difference before going on. Anything it reports is drift to resolve by hand first.
3. **Create a baseline migration** that represents the schema as it is now:
   `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/0_baseline/migration.sql`.
   Review it, and fold in what Prisma cannot express in `schema.prisma`: the `vector` extension and the vector and full-text-search indexes from `20260418_vector_fts_indexes` (its UP section only). Confirm on the copy that `db push` would not drop those objects today and that the baseline keeps them.
4. **Record the baseline as already applied** on the copy and then on production (no SQL runs):
   `npx prisma migrate resolve --applied 0_baseline`.
5. **Change the Render build command** to use `npx prisma migrate deploy` instead of `npx prisma db push`. Check that migrations can run through the connection the build uses: the build log shows the Supabase pooler on port 5432; migrations should use a direct connection (`DIRECT_URL`), not a transaction-mode pooler.
6. **Working rule from then on:** change `schema.prisma`, run `npx prisma migrate dev --name <what>` locally, commit the generated migration, and the deploy applies it. A destructive migration (drop, rename, type change) needs the owner's explicit approval and a written rollback note in the migration's folder.
7. **Remove or archive** the older migration files that predate the baseline, or keep them under `prisma/migrations_archive/`, so a new developer is not misled.

## Rollback of this change itself

Set the Render build command back to `npx prisma db push`. The `_prisma_migrations` table that step 4 creates is harmless and can stay.

## Risks and what to check

- The baseline must match production exactly; step 2 exists for this. A wrong baseline is the main risk.
- Objects outside `schema.prisma` (vector columns, extensions, hand-made indexes) must be covered by the baseline, or a later `migrate dev` will try to drop them.
- `migrate deploy` does not create the shadow database that `migrate dev` needs; development keeps using the local database.
- The free Render plan sleeps when idle; migrations run during the build, not at start-up, so this does not change.

## Effort

About one to two hours including the rehearsal on a copy. Do it in a quiet period and keep the Supabase point-in-time recovery or a fresh dump available before step 4 on production.
