# Creators.app — Login & Booking flows

Frontend assignment: a pixel-matched build of the **Creator Registration & Login** and **Bookings** flows from the Figma file.

**Stack:** React 18 · TypeScript · Vite · React Router · plain CSS (design tokens taken from Figma) · Phosphor Icons (the icon set used in the design) · Geist / Inter / Manrope fonts via Fontsource.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

## Deploy (Vercel)

1. Push this folder to a GitHub repository.
2. On vercel.com → **Add New → Project** → import the repo.
3. Framework preset: **Vite** (build `npm run build`, output `dist`). Click **Deploy**.

`vercel.json` already rewrites all routes to `index.html`, so deep links like `/bookings/availability` work.

## Screens & routes

| Route | Figma frames |
|---|---|
| `/` | Landing Page — Lo-Fi (Dummy) |
| `/signin` | 3a Sign In or Sign Up (empty, filled, invalid email error) |
| `/signin/phone` | 3a Sign In via Phone (empty, filled) |
| `/signin/password` | 3b Existing account (empty, filled, incorrect password error) |
| `/signin/create-password` | 3c New account (empty, filled, weak password error) |
| `/signin/verify` | 3e OTP verification (empty, filled, incorrect code error) |
| `/signin/reset`, `/signin/reset-sent` | 3b-recovery-1 / 3b-recovery-2 |
| `/profile` | 3f Profile completion (empty, filled, photo required, file too large, username taken, crop photo, upload failed, PRO-002 with photo) |
| `/website` | 3g Your Website (Preview + Customize) — colour and font pickers update the preview live |
| `/bookings` | C0 first-time intro → C1 Calls landing, C23 details side panel, C36 decline modal, C32 after-decline toast, C49 ⋯ menu |
| `/bookings?call=soon` / `?call=live` | C48 Join window open / C50 Call has started |
| `/bookings/availability` | C5 Availability, C25 + Add hours, C26 / C26b Copy hours, C27 Add unavailable days, C40 / C40b Saving + toast, C41 / C42 unsaved-changes modals, Pricing tab |
| `/home` | C51 Upcoming call notification → "Remind me in 5 min" → C51b Call started notification |

## Demo data

| What | Value |
|---|---|
| Existing account email | `aanya@example.com` (any other valid email → new-account flow) |
| Password for existing account | `Creator@123` (anything else shows the "Incorrect password" state) |
| New-account password rule | 8+ characters with a letter, a number and a symbol |
| OTP code | `482916` (any other code shows the error state) |
| Taken usernames | `priya`, `rohan`, `creator`, `admin` |
| Photo upload | PNG/JPG under 5 MB opens the cropper; other files show the error state |

Google / Apple buttons skip straight to profile completion. State (profile, availability, setup progress) is saved in `localStorage`; clear it to start over.
