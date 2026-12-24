# Uni was dann? – Backend

REST API for the Uni was dann? admin panel and public API for the mobile app.

Stack: Node.js, Express 5, TypeScript, MongoDB (Mongoose), JWT, Nodemailer, Multer.

Admin panel: https://github.com/Tomar-aman/uniwasdann_admin

## Try it without MongoDB

```bash
npm install
npm run dev:memory   # http://localhost:4000, in-memory DB, data is lost on exit
```

Demo login: `admin@uniwasdann.local` / `Admin12345!`

## Setup

1. Copy `.env.example` to `.env` and set:
   - `MONGO_URI`
   - `JWT_SECRET`: long and random, required in production
   - `API_URL`, `ADMIN_URL`, `CORS_ORIGINS`
   - `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`
2. Create the first super admin: `npm run seed:admin`
3. Run the server:
   - development: `npm run dev`
   - production: `npm run build && npm start`
4. Enter SMTP in the admin panel under **Settings**.
   - Until then e-mails are only logged on the server.
   - The panel shows "No e-mail was sent" together with the details, so they can be passed on by hand.

Uploads are stored in `uploads/`. Back it up together with the database.

## Roles

**Super admin.** There can be several. A super admin can:
- manage everything: company accounts, companies, jobs, job types, industries, cities and admins;
- change their own password and the SMTP settings.

**Company user.** Logs in at the same login URL and can:
- edit only their own company ("My company");
- manage only their own jobs ("My jobs");
- change their own password.

The backend enforces this: any request for another company's data is refused.

**Soft delete everywhere.** Deleted items appear under "Show deleted" and can be restored.
- Deleting a company also deletes its jobs and its login.
- Restoring the company brings all of them back.

## API overview

All routes are under `/api`.

**Admin panel (needs `Authorization: Bearer <token>`)**

| Route | Who |
|---|---|
| `POST auth/login`, `POST auth/forgot-password`, `POST auth/reset-password` | public |
| `GET auth/me`, `POST auth/change-password` | logged in |
| `accounts` (company logins) – list, create, edit, `send-reset`, delete, restore | super admin |
| `admins` – list, create, edit, delete, restore | super admin |
| `companies` – list, get, create, edit, delete, restore, `GET companies/:id/qr.png`, `GET companies/me` | super admin: all; company user: own (no create/delete) |
| `jobs` – list, get, create, edit, delete, restore | super admin: all; company user: own |
| `job-types`, `industries`, `cities` – list (`?all=true` for dropdowns), create, edit, delete, restore | read: logged in; write: super admin |
| `settings/smtp`, `settings/smtp/test` | super admin |
| `dashboard` | super admin |
| `POST uploads?kind=image\|document` (multipart field `files`) | logged in |

**Mobile app (public, read-only, only active and not deleted data)**

| Route | Notes |
|---|---|
| `GET public/cities`, `GET public/job-types` | |
| `GET public/companies?city=&search=&page=&limit=` | |
| `GET public/companies/:id` | company with its active jobs. **The QR code contains this id.** |
| `GET public/jobs?city=&jobType=&company=&search=&page=&limit=` | |
| `GET public/jobs/:id` | |

Lists return `{ items, total, page, limit }`. Errors return `{ message, details? }`.
