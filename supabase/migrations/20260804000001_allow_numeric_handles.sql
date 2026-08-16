-- Allow handles to start with a digit (e.g. "1000", "007agent").
-- Previously enforced by users_handle_no_leading_number_check; matching
-- client-side rule removed from lib/handle-validation.ts.

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_handle_no_leading_number_check;
