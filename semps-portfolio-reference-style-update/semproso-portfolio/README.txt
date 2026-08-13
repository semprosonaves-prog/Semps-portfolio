SEMPROSO NAVES PORTFOLIO — VIEWER + ADMIN

FILES
- index.html        Public viewer-only portfolio
- admin.html        Private admin dashboard
- config.js         Supabase connection values
- supabase-setup.sql Database + storage setup
- styles.css        Viewer design
- script.js         Viewer logic
- admin.css         Admin design
- admin.js          Admin CRUD/upload logic

HOW IT CONNECTS
Both index.html and admin.html use the same Supabase project.
Admin saves projects to the projects table and uploads media to portfolio-media storage.
Viewer reads that same projects table, so changes appear automatically whenever the viewer page loads/reloads.

ONE-TIME SETUP
1. Create a Supabase project.
2. In Supabase SQL Editor, paste/run supabase-setup.sql.
3. In Authentication > Users, create your admin email/password user.
4. In Project Settings > API, copy your Project URL and anon/public key.
5. Put those two values into config.js.
6. Upload this whole folder to your web host.

PUBLIC LINK
Use index.html as your public portfolio.
Do NOT share admin.html publicly as your normal portfolio link.
Authentication still protects write access even if someone discovers the admin URL.

IMPORTANT
The anon/public key is safe to include in browser code when Row Level Security policies are enabled (the SQL setup enables them). Never place your Supabase service_role key in config.js or any browser file.

CONNECTED: Supabase project/database/storage/realtime are configured. Images use Supabase (10 MB max). Videos should use external URLs. Create an Authentication user before admin login.
