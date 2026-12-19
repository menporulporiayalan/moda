# Supabase web beta

The Next.js web app uses Supabase when both public variables are configured at build time. Leave both unset to use the separate FastAPI migration service. Do not use the Supabase URL as MODA_API_ORIGIN. The Expo client and legacy Python accounts still use separate data. No existing wardrobe is copied by this setup.

1. In the dedicated Supabase project, review and run [the migration](migrations/202612190001_moda.sql) once in SQL Editor. It creates a private JPEG bucket, a versioned wardrobe table and owner-only policies. Check that there are no other broad storage policies granting public access.
2. In a separate private SQL Editor query, replace the example addresses below with the verified sign-in addresses. Keep the real addresses out of Git.

```sql
insert into moda_private.invites(email)
values (lower('first@example.com')), (lower('second@example.com'))
on conflict do nothing;
```

3. Enable email authentication, new user signups and email confirmation. In Authentication → URL Configuration, set Site URL to the web origin and add its exact /auth/callback URL to Redirect URLs. Invitation checks gate wardrobe and photo access. They do not prevent others from registering Auth accounts. The database check requires confirmed email. Email addresses must match the invite list.
4. In Vercel project settings, add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for Production. Use the same values as apps/web/.env.local. Never put a service-role key in a browser environment. Redeploy after changing settings. Project root is apps/web with shared workspace files included.
5. Open a private browser window. A signed-out GET /api/session should return 401 JSON. The home page should show Log in. Sign up and open the confirmation link in the same browser, then log in. Confirm an uploaded dress can be viewed after refresh. Verify a second user cannot list the first user's wardrobe or access private object paths. A generated signed photo link is valid for one hour. Do not share it.
6. Before inviting others verify email delivery, account recovery, deletion of data and photos, and actual RLS isolation. These are release checks. The private beta is separate from the FastAPI account management tools.
