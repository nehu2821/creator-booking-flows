# Creators.app: Login & Booking Flows

A frontend build of the **Creator Registration & Login** and **Bookings** flows from the assignment Figma file. The main goal was to match the design closely, so colours, type, spacing, radii and icons are taken directly from the Figma file.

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

> Progress is saved in your browser. Use an incognito window, or clear site data, to start again from the beginning.

## Demo data

| What | Value |
|---|---|
| Existing account email | `aanya@example.com` (any other valid email starts the new-account flow) |
| Password for the existing account | `Creator@123` (anything else shows the "Incorrect password" state) |
| New-account password rule | 8+ characters, including a letter, a number and a symbol |
| OTP code | `482916` (any other code shows the error state) |
| Taken usernames | `priya`, `rohan`, `creator`, `admin` (these show the "username taken" state with suggestions) |
| Profile photo | A PNG or JPG under 5 MB opens the cropper. Other files show the "file too large" state. |
| Call states | `/bookings?call=soon` shows the join window; `/bookings?call=live` shows the call in progress |

Google and Apple sign-in are simulated and go straight to profile completion.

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

## Tech stack

| Area | Choice | Why |
|---|---|---|
| UI | React 18 + TypeScript | Typed, component-based screens |
| Build | Vite | Fast dev server and small production build |
| Routing | React Router v6 | Every screen has its own URL, so reviewers can link straight to it |
| Styling | Plain CSS with CSS variables | Figma tokens mapped one-to-one (text, border, surface, ink and more); no UI kit to fight against |
| Icons | Phosphor Icons | The same icon set used in the Figma file |
| Fonts | Geist, Inter, Manrope, Figtree, DM Sans, Urbanist (Fontsource) | The fonts used in the design, self-hosted |
| State | React Context + `localStorage` | Profile, availability and setup progress survive a page refresh |
| Hosting | Vercel | Auto-deploys from `main`; `vercel.json` rewrites routes so deep links work |

## How the design was matched

- **Tokens first.** Colours, radii and type sizes come from the Figma variables and are defined once in `src/styles.css` (for example `--text-primary`, `--border`, `--ink`).
- **Real assets.** The brand mark, social logos, avatars and images were exported from Figma. Icons use the matching Phosphor set.
- **Checked against the design.** Each screen was screenshotted at 1440px and compared side by side with its Figma frame, then adjusted for spacing and size.
- **Every state.** Errors, disabled buttons, hover/focus, empty states, toasts and modals are all implemented, not only the main path.

## Project structure

```
src/
├── main.tsx              # Routes
├── store.tsx             # App state (Context + localStorage) and time helpers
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
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve the production build
```

## Notes & assumptions

- **Frontend only.** As the brief asked, there is no backend. Authentication, OTP, payments and bookings use demo data and are saved in the browser.
- **Frames that differ.** Some Figma frames show slightly different versions of the same page. For example, the calls landing shows stats cards, while the side-panel frame shows Brands/Fans tabs and message previews. The build combines them into one consistent page.
- **Screens with no Figma frame.** The Pricing tab and the Brands list have no dedicated frames, so they were designed in the same visual style.
- **Desktop first.** The designs are 1440px desktop frames, and that is the main target. Layouts also adapt down to mobile widths.
