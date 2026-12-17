# API

Express API for the website content, image uploads, enquiries and admin login.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start with automatic reload, reads `.env` |
| `npm run build` / `npm start` | Compile to `dist/` and run it (environment variables must be set) |
| `npm run db:migrate` | Create or update the database tables |
| `npm run db:generate` | Generate a migration after changing `src/db/schema.ts` |
| `npm run db:seed` | Optional: store the default English content in the database |
| `npm run admin -- create <email>` | Create a **superadmin** account (further admins are created in the dashboard) |
| `npm run admin -- reset <email>` | Set a new password and sign that admin out everywhere |
| `npm run typecheck` | Check types |
| `npm test` | Tests, see below |

In production use `node dist/migrate.js` and `node dist/cli/admin.js <create|reset> <email>`.

## Endpoints

- Public: `GET /api/health`, `GET /api/content/:locale`, `POST /api/enquiry`, `GET /uploads/*`
- Login: `POST /api/auth/sign-in/email`, `POST /api/auth/sign-out`, `GET /api/auth/get-session`, `POST /api/auth/revoke-sessions`
- Admin only: `/api/admin/content/:locale/:key`, `/api/admin/content/:key` (several languages at once), `/api/admin/enquiries`, `/api/admin/upload`, `/api/admin/me`, `/api/admin/password`
- Superadmin only: `/api/admin/users` (list, create admin, delete admin)

Roles: `superadmin` (everything, plus managing accounts) and `admin` (content, enquiries, own password). Accounts created in the dashboard are always `admin` and active immediately; superadmins cannot be deleted from the dashboard. There is no public sign-up. A session ends after `ADMIN_SESSION_MAX_HOURS` (default 8) and is never extended. Requests that change data must come from an origin listed in `CORS_ORIGINS` or `FRONTEND_URL`.

Behind a reverse proxy set `TRUST_PROXY` to the number of proxies, otherwise the login rate limit cannot tell visitors apart.

## Email notifications

Optional. Every enquiry is stored and shown in the dashboard; the email is only a notification. Settings are in `.env`, see `.env.example`. Restart the API after changing them. A failed delivery is logged as `mail failed: ...`.

### Microsoft 365

Needs an administrator of the Microsoft 365 tenant. Reference: [Microsoft: authenticate SMTP using OAuth](https://learn.microsoft.com/en-us/exchange/client-developer/legacy-protocols/how-to-authenticate-an-imap-pop-smtp-application-by-using-oauth).

1. Microsoft Entra admin center: register an application. Note the tenant ID and client ID, and create a client secret.
2. In the application, add the permission *Office 365 Exchange Online* > *Application permissions* > `SMTP.SendAsApp`, then grant admin consent.
3. In PowerShell:
   ```powershell
   Install-Module -Name ExchangeOnlineManagement
   Import-Module ExchangeOnlineManagement
   Connect-ExchangeOnline -Organization <TENANT_ID>
   # OBJECT_ID comes from "Enterprise applications", not from "App registrations"
   New-ServicePrincipal -AppId <CLIENT_ID> -ObjectId <OBJECT_ID>
   Get-ServicePrincipal | fl
   # <SERVICE_PRINCIPAL_ID> is the identifier shown by Get-ServicePrincipal
   Add-MailboxPermission -Identity "sender@your-domain" -User <SERVICE_PRINCIPAL_ID> -AccessRights FullAccess
   ```
4. Make sure authenticated SMTP is enabled for the sender mailbox.
5. Set `MAIL_PROVIDER=microsoft`, `MAIL_FROM`, `NOTIFY_EMAIL`, `OAUTH_TENANT_ID`, `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`.

The client secret expires. Renew it in time.

### Google (Gmail or Google Workspace)

1. Google Cloud console: create a project, configure the OAuth consent screen and create an OAuth client of type *Web application* with the redirect URI `https://developers.google.com/oauthplayground`.
2. Open the [OAuth Playground](https://developers.google.com/oauthplayground), enable *Use your own OAuth credentials* in its settings, authorize the scope `https://mail.google.com/` with the sender account and exchange the code for a refresh token.
3. Set `MAIL_PROVIDER=google`, `MAIL_FROM` (that account), `NOTIFY_EMAIL`, `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `OAUTH_REFRESH_TOKEN`.

While the consent screen is in *Testing* status, add the sender as a test user. Refresh tokens then expire after about 7 days.

## Tests

`npm test` needs a running API and **an empty database used only for testing** (the tests delete content). Set `DATABASE_URL`, `BETTER_AUTH_SECRET` and `TEST_BASE_URL`, and start the API with `TRUST_PROXY=1`. The email test (`test/mail.test.ts`) runs without any of these.
