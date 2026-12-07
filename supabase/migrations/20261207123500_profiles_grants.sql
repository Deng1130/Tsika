-- Grant explicit table-level privileges on public.profiles for authenticated users.
-- Row Level Security policies still enforce row-level access (SELECT onboarded/own, UPDATE own only).

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;
