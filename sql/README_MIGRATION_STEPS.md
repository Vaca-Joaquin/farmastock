# Migration Steps — Legacy Inventory → Admin-Scoped Inventory

This folder contains SQL scripts to audit and migrate legacy `medicamentos` records
that have `admin_id IS NULL` into an admin-scoped model. Follow the steps carefully.

1) Audit
   - Open `sql/AUDIT_LEGACY_INVENTORY.sql` and run it in Supabase SQL Editor.
   - Inspect the lists: legacy medications, profiles inconsistencies.

2) Propose assignments
   - Run `sql/PROPOSED_ASSIGNMENT_BY_FIRST_MOVEMENT.sql` to see a proposed admin for each legacy medication.
   - Review the proposals and ensure they make sense.

3) Migrate (safe)
   - After reviewing, run `sql/MIGRATE_LEGACY_TO_PROPOSED_ADMIN.sql` in Supabase. This runs in a transaction and only sets `admin_id` when a proposed admin exists.
   - Verify results with `AUDIT_LEGACY_INVENTORY.sql` again.

4) Quick assign to Joaquín (optional)
   - If you prefer to assign everything to Joaquín, use `sql/ASSIGN_ALL_LEGACY_TO_JOAQUIN.sql`.
   - Replace `<JOAQUIN_UUID>` with the `id` from `auth.users` for `joaquinvaca100@gmail.com`.

5) Enable strict RLS
   - When data is clean, update `NEW_RLS_POLICIES_ADMIN_INVENTORY.sql` to remove `admin_id IS NULL` allowances and apply it in Supabase (SQL Editor).

6) Backup and Rollback
   - Always take a DB snapshot or export before running migration.
   - To rollback, restore from snapshot or use `BEGIN`/`ROLLBACK` in the SQL Editor while testing.
