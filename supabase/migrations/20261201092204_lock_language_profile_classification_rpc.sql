-- The classification RPC is called only by the server-side admin action.
-- Explicitly revoke exposed API roles; a PUBLIC revoke alone is not enough
-- when existing role grants have already been materialized in the project.
revoke all on function public.save_learning_target_classification(uuid, uuid, uuid[], uuid[], uuid[])
  from public, anon, authenticated;

grant execute on function public.save_learning_target_classification(uuid, uuid, uuid[], uuid[], uuid[])
  to service_role;
