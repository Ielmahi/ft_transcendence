BEGIN;

-- Remove bookings first because their user and provider relations restrict deletion.
DELETE FROM "bookings"
WHERE "customer_id" IN (SELECT "id" FROM "users" WHERE "role" = 'admin')
   OR "provider_id" IN (
     SELECT p."id" FROM "provider_profiles" p
     JOIN "users" u ON u."id" = p."user_id"
     WHERE u."role" = 'admin'
   );

-- Other related records are removed by their ON DELETE CASCADE constraints.
DELETE FROM "users" WHERE "role" = 'admin';

CREATE TYPE "Role_new" AS ENUM ('customer', 'provider');
ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "role" TYPE "Role_new"
  USING ("role"::text::"Role_new");
ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";
ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'customer';

COMMIT;
