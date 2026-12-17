# Creators.app: Login & Booking Flows

A full-stack build of the **Creator Registration & Login** and **Bookings** flows from the assignment Figma file. The main goal was to match the design closely, so colours, type, spacing, radii and icons are taken directly from the Figma file. Behind the UI is a real API and Postgres database: accounts, profiles, availability and bookings are all saved on the server.

**🔗 Live demo:** https://creator-booking-flows.vercel.app
**📁 Repository:** https://github.com/nehu2821/creator-booking-flows

| Sign in | Bookings |
|---|---|
| ![Sign in](docs/screenshots/01-sign-in.jpg) | ![Bookings](docs/screenshots/04-bookings.jpg) |
| **Request details (side panel)** | **Availability & pricing** |
| ![Request details](docs/screenshots/05-request-details.jpg) | ![Availability](docs/screenshots/06-availability.jpg) |
| **OTP verification** | **Website preview** |
| ![OTP](docs/screenshots/02-otp.jpg) | ![Website preview](docs/screenshots/03-website-preview.jpg) |

---

## Quick tour for reviewers

The app is fully clickable. These paths cover every major screen:

1. **Existing account:** go to `/signin`, enter `aanya@example.com`, then the password `Creator@123`. This opens Bookings.
2. **New account:** enter any other email, then a password such as `Creator@99`. This opens profile completion, then the website preview, then the dashboard.
3. **Phone login:** click "Use Mobile Number", enter any 10-digit number, then the OTP `482916`. This opens profile completion.
4. **Bookings setup:** click "Set up bookings", change any day, then "Save availability". Go back to Bookings to see the calls dashboard.
5. **Requests:** switch between the Brands and Fans tabs, open "View details", try Decline (opens a modal) or Accept (shows a toast with Undo).
6. **Notifications:** open `/home`. An upcoming-call notification appears; "Remind me in 5 min" turns into the "call started" notification a few seconds later.

> The shared demo account (`aanya@example.com`) is reset to the designed starting state every time someone logs in to it, so every reviewer sees the same screens. Accounts you create yourself keep their data.

## Demo data

| What | Value |
|---|---|
| Existing account email | `aanya@example.com` (any other valid email starts the new-account flow) |
| Password for the existing account | `Creator@123` (anything else shows the "Incorrect password" state) |
| New-account password rule | 8+ characters, including a letter, a number and a symbol |
| OTP code | `482916` (any other code shows the error state) |
| Taken usernames | `aanya` (the demo account) and reserved names such as `admin` show the "username taken" state with suggestions |
| Profile photo | A PNG or JPG under 5 MB opens the cropper. Other files show the "file too large" state. |
| Call states | `/bookings?call=soon` shows the join window; `/bookings?call=live` shows the call in progress |

Google and Apple sign-in, the SMS code and the reset email are simulated (see [Backend](#backend)). Every other action is saved to the database.

## Screens & routes

| Route | Figma frames covered |
|---|---|
| `/` | Landing page (lo-fi dummy) |
| `/signin` | 3a Sign in or sign up: empty, filled, invalid-email error |
| `/signin/phone` | 3a Sign in via phone: empty, filled |
| `/signin/password` | 3b Existing account: empty, filled, incorrect-password error |
| `/signin/create-password` | 3c New account: empty, filled, weak-password error |
| `/signin/verify` | 3e OTP verification: empty, filled, incorrect-code error, resend timer |
| `/signin/reset`, `/signin/reset-sent` | 3b Password recovery, steps 1 and 2 |
| `/profile` | 3f Profile completion: empty, filled, photo required, file too large, username taken, crop photo, upload failed, filled with photo |
| `/website` | 3g Your website: live preview, with colour and font pickers |
| `/bookings` | C0 first-time intro; C1 calls landing with Brands/Fans tabs; C23 request side panel; C36 decline modal; C32 decline toast; C49 ⋯ menu |
| `/bookings?call=soon`, `?call=live` | C48 join window open; C50 call has started |
| `/bookings/availability` | C5 weekly hours; C25 add hours; C26/C26b copy hours; C27 unavailable days (calendar with booked-call warning); C40/C40b saving and toast; C41/C42 unsaved-changes modals; Pricing tab |
| `/home` | C51 upcoming-call notification; C51b call-started notification |

## Backend

The API runs as a **Vercel Serverless Function** in the same repository, backed by **PostgreSQL (Neon)**.

```
Browser ──fetch /api/*──▶ api/handler.ts (Vercel Function) ──SQL──▶ Neon Postgres
          httpOnly cookie     └─ api/_lib/routes.ts  (router + validation)
                              └─ api/_lib/http.ts    (JWT session, body parsing)
                              └─ api/_lib/db.ts      (Neon in production, PGlite locally)
                              └─ api/_lib/schema.ts  (tables + seed data)
```

**What is real**
- Email + password accounts. Passwords are hashed with bcrypt; sessions are signed JWTs in an `httpOnly`, `SameSite=Lax` cookie (7 days).
- Phone sign-in creates or finds an account by phone number.
- Profile (name, unique username with suggestions, photo), website colour and font.
- Weekly hours (validated: no overlaps), booking rules, prices, time zone, unavailable days (overlap check).
- Booking requests: accept, decline (with reason and message), cancel, cancel all, and **undo**, using a status state machine (`pending → accepted / declined`, `accepted → cancelled`).
- Every query is parameterised, and every booking query is scoped to the signed-in user.

**What is simulated** (no paid providers are connected)
- The SMS code is always `482916`, and no SMS is sent.
- Google / Apple sign-in creates a fresh demo account instead of using OAuth.
- "Send reset link" answers success without sending an email.

**Database tables:** `users`, `availability` (JSONB week, rules and pricing), `unavailable_days`, `bookings`. They are created automatically on first request, and every new account gets the sample requests and calls from the Figma file.

### API reference

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/check-email` | Does an account exist for this email? |
| `POST` | `/api/auth/signup` · `/api/auth/login` · `/api/auth/logout` | Email + password session |
| `POST` | `/api/auth/otp/send` · `/api/auth/otp/verify` | Phone sign-in |
| `POST` | `/api/auth/social` · `/api/auth/reset` | Simulated OAuth and reset email |
| `GET` | `/api/me` | Current user |
| `PUT` | `/api/profile` · `/api/site` | Profile, and website colour/font |
| `GET` `PUT` | `/api/availability` | Weekly hours, rules, pricing, time zone |
| `POST` `DELETE` | `/api/unavailable-days[/:id]` | Unavailable days |
| `GET` | `/api/bookings` | Pending requests and upcoming calls |
| `POST` | `/api/bookings/:id/accept` · `/decline` · `/cancel` | Change a booking |
| `POST` | `/api/bookings/cancel-all` · `/api/bookings/undo` | Bulk cancel and undo |
| `GET` | `/api/health` | Database check |

## Tech stack

| Area | Choice | Why |
|---|---|---|
| UI | React 18 + TypeScript | Typed, component-based screens |
| Build | Vite | Fast dev server and small production build |
| Routing | React Router v6 | Every screen has its own URL, so reviewers can link straight to it |
| Styling | Plain CSS with CSS variables | Figma tokens mapped one-to-one (text, border, surface, ink and more); no UI kit to fight against |
| Icons | Phosphor Icons | The same icon set used in the Figma file |
| Fonts | Geist, Inter, Manrope, Figtree, DM Sans, Urbanist (Fontsource) | The fonts used in the design, self-hosted |
| State | React Context, with the server as the source of truth | The UI updates instantly and rolls back if the API refuses |
| API | Node.js + TypeScript on Vercel Functions | One function routes every `/api/*` call |
| Database | PostgreSQL (Neon); PGlite for local development | Real SQL, zero setup locally |
| Auth | bcrypt + JWT (`jose`) in an httpOnly cookie | No tokens exposed to JavaScript |
| Hosting | Vercel | Auto-deploys from `main`; `vercel.json` sends `/api/*` to the function and everything else to the app |

## How the design was matched

- **Tokens first.** Colours, radii and type sizes come from the Figma variables and are defined once in `src/styles.css` (for example `--text-primary`, `--border`, `--ink`).
- **Real assets.** The brand mark, social logos, avatars and images were exported from Figma. Icons use the matching Phosphor set.
- **Checked against the design.** Each screen was screenshotted at 1440px and compared side by side with its Figma frame, then adjusted for spacing and size.
- **Every state.** Errors, disabled buttons, hover/focus, empty states, toasts and modals are all implemented, not only the main path.

## Project structure

```
api/
├── handler.ts            # The one Vercel Function (all /api routes)
└── _lib/                 # Router, session, database, schema + seed data
server/dev.ts             # Local API server (npm run dev)
src/
├── main.tsx              # Routes (dashboard pages require sign-in)
├── api.ts                # Typed API client
├── store.tsx             # Session state, auth guard and time helpers
├── styles.css            # Design tokens and all styles
├── components/
│   └── Shell.tsx         # Sidebar, dashboard layout, toast, avatars, nav guard
└── pages/
    ├── Landing.tsx       # Lo-fi landing page (also the blurred auth background)
    ├── Auth.tsx          # Email, phone, password, OTP, reset screens
    ├── Profile.tsx       # Profile completion, photo crop and upload errors
    ├── Website.tsx       # Website preview and customise
    ├── Bookings.tsx      # Intro, calls dashboard, side panel, decline modal
    ├── Availability.tsx  # Weekly hours, copy, unavailable days, rules, pricing
    └── Home.tsx          # Dashboard home with call notifications
public/assets/            # Images and icons exported from Figma
```

## Run locally

```bash
npm install
npm run dev        # web on http://localhost:5173 + API on :3001
npm run build      # type-check (app + API) and build
```

No database setup is needed locally: without `DATABASE_URL`, the API uses PGlite, an embedded Postgres stored in `./.data`. To use a real database, copy `.env.example` to `.env` and set `DATABASE_URL`.

## Deploy (Vercel)

1. Import the repository in Vercel (framework preset: **Vite**).
2. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it. This adds `DATABASE_URL` to every environment.
3. Optional: add a `JWT_SECRET` environment variable (any long random string). Without it, a secret is derived from the database URL.
4. Redeploy. Tables and the demo account are created on the first request; `/api/health` confirms the connection.

## Notes & assumptions

- **Beyond the brief.** The brief asked for the frontend; the backend was added to make every flow real. Paid providers (SMS, OAuth, email) are simulated, as listed under [Backend](#backend).
- **Frames that differ.** Some Figma frames show slightly different versions of the same page. For example, the calls landing shows stats cards, while the side-panel frame shows Brands/Fans tabs and message previews. The build combines them into one consistent page.
- **Screens with no Figma frame.** The Pricing tab and the Brands list have no dedicated frames, so they were designed in the same visual style.
- **Desktop first.** The designs are 1440px desktop frames, and that is the main target. Layouts also adapt down to mobile widths.
