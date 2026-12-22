-- One saved face per (user_id, workspace_id, name). The face engine saves with
-- upsert(on_conflict="user_id,workspace_id,name"), which Postgres refuses without a unique
-- constraint or index on exactly these columns, so Face ID setup and Characters failed.
--
-- Production already has such a constraint, added by hand on 2026-12-22, possibly under another
-- name. So this skips the step when any unique index or constraint covers exactly these three
-- columns, whatever its name. It never deletes rows: if duplicates exist and no such constraint
-- does, creating the index fails and the duplicates have to be resolved by hand first.
-- The index name is the one Prisma derives from @@unique([userId, workspaceId, name]).
SET lock_timeout = '5s';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_index i
    JOIN pg_class t ON t.oid = i.indrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE t.relname = 'face_embeddings'
      AND n.nspname = current_schema()
      AND i.indisunique
      AND i.indpred IS NULL
      AND i.indexprs IS NULL
      AND (
        SELECT array_agg(a.attname::text ORDER BY a.attname::text)
        FROM unnest(i.indkey::int2[]) AS k(attnum)
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = k.attnum
      ) = ARRAY['name', 'user_id', 'workspace_id']
  ) THEN
    RAISE NOTICE 'face_embeddings already has a unique rule on (user_id, workspace_id, name); skipped';
  ELSE
    CREATE UNIQUE INDEX "face_embeddings_user_id_workspace_id_name_key"
      ON "face_embeddings" ("user_id", "workspace_id", "name");
  END IF;
END $$;

RESET lock_timeout;
