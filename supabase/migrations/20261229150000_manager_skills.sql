-- Managers' Skills page (2026-12-29): let a manager save skills for their own team.
-- NOT APPLIED: R wants this later (2026-12-30).
-- Only adds permissions. No table, column or saved record is changed, and the two-factor rule on both tables still applies.

-- 1. Add a new skill to the list everyone picks from. Renaming and deleting stay with Admin and HR.
create policy skill_catalog_insert_manager on public.skill_catalog for insert to authenticated
  with check ((select private.has_role(array['manager'])));

-- 2. Add and remove skills of the people who report to them, and nobody else.
create policy employee_skills_insert_manager on public.employee_skills for insert to authenticated
  with check ((select private.has_role(array['manager'])) and private.in_my_team(employee_id));
create policy employee_skills_delete_manager on public.employee_skills for delete to authenticated
  using ((select private.has_role(array['manager'])) and private.in_my_team(employee_id));
