# v1.6.0 owner-managed authentication foundation

This branch adds server-side foundations for the requested account model.

Included:
- user_profiles table with owner/user roles, active status and phone metadata.
- Auth trigger assigns owner only to the exact email albablya510@gmail.com; all others default to user.
- RLS allows each authenticated user to read only their own profile; clients cannot write roles.
- owner-create-user Edge Function validates the access token and checks both the profile role and exact owner email before creating a phone/password account using the server-only service role key.

Deployment prerequisites:
1. Apply supabase/migrations/20261224000100_owner_managed_auth.sql.
2. Configure SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY as Edge Function secrets. Never expose service role key in VITE variables.
3. Deploy supabase/functions/owner-create-user and supabase/functions/owner-manage-users. The second function lists accounts and enables/disables non-owner accounts; it also bans/unbans their Auth sessions.
4. Enable phone/password authentication in Supabase; phone numbers must be E.164, e.g. +9647XXXXXXXXX.
5. Create/sign in the primary owner account with albablya510@gmail.com so the trigger assigns the role. If it already existed before this migration, assign the owner role once through a trusted SQL/admin operation after verifying ownership.

Status: this branch does not yet change the browser login form to split email/phone login and does not yet add the owner management UI. Those frontend integration tasks and live Supabase deployment remain pending.
