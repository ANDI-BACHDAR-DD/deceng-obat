# Deceng Obat

A medication schedule for a whole family, on one phone and without a login: **[deceng-obat.vercel.app](https://deceng-obat.vercel.app)**. It shows what has to be taken now, how much is left and when a course of antibiotics ends. One tap switches to *Mode Lansia*, with large letters, strong contrast and one medicine at a time. The interface is in Indonesian, because the people it is for read Indonesian labels.

Part of a series with [Deceng PDF](https://deceng-pdf.vercel.app), [Deceng Media](https://deceng-media.vercel.app), [Deceng Link & QR](https://deceng-link-qr.vercel.app) and [Deceng Brankas](https://deceng-brankas.vercel.app).

**Status: phase 1 of 4.** Done: design system, Mode Lansia, local database, sample family, daily dashboard, adding and editing medicines, optional database schema. Next: label scanner and interaction checker (2), syrup calculator, voice and WhatsApp reminders (3), emergency card and sync between phones (4).

> The app helps people remember. It doesn't replace a pharmacist or a doctor, and the label of the pharmacy always wins.

## How it fits together

```mermaid
flowchart LR
  subgraph phone[Browser on this device]
    UI[Dashboard<br/>standard or Mode Lansia] --> ST[Store]
    ST -- "shown at once,<br/>taken back if storing fails" --> DB[(IndexedDB<br/>demo and family kept apart)]
    DB --> ST
    ST --> EN[Schedule and stock<br/>pure functions]
    EN --> UI
    SW[Service worker] -. "opens the app offline" .-> UI
  end
  DB -. "phase 4, optional" .-> SB[(Supabase<br/>schema deceng_obat<br/>row-level security)]
```

## Rules worth knowing

- **A day runs from 3 in the morning.** The bedtime dose can be marked after midnight and still counts for the evening before.
- **A dose is recorded once.** Its id is made of medicine, day and slot, so a second press changes nothing.
- **Stock is never subtracted.** What is left is the last count minus the doses since. Undoing a dose therefore puts it back by itself, and two phones can't disagree about it later.
- **Antibiotics count down to the last capsule.** Nothing is planned beyond it, and the last day moves when a dose was missed. The app recognises common antibiotics by their Indonesian and English names, and the switch stays in your hands.
- **Medicines as needed** keep a shortest gap and a highest number in any 24 hours, also across midnight. Until then, the button stays locked and says when the next dose is allowed.
- **Late and too soon.** A late dose comes with the advice not to take two at once. A dose shortly after the last one comes with a warning.
- **The sample family** is written around the moment of the visit, so there is always a past week and one dose left to mark. It lives in a database of its own and never touches real notes.

## Privacy

Everything is stored in the browser of the device. The Content-Security-Policy of this phase lets the page talk to its own site and to nobody else. Clearing the data of the browser also clears the notes.

The schema in [`supabase/migrations`](supabase/migrations) is there for the optional sync of phase 4, and nothing uses it yet. Its rows are readable for whoever runs the database, unlike in Deceng Brankas, and only for their owner through the API.

## Run it

```bash
npm install
npm run dev
npm run typecheck && npm run lint && npm test && npm run build
```

No environment variables are needed. The tests cover the schedule, the stock, the sample family at every hour of a day, the store on an in-memory IndexedDB, and the migrations with their policies on PostgreSQL in WebAssembly. [GitHub Actions](.github/workflows/ci.yml) runs the same steps on every push.

## Install it on a phone

- **Android, Chrome:** press “Pasang di perangkat” at the bottom of the page.
- **iPhone, Safari:** Share, then Add to Home Screen.

## Built with

Next.js 15 (App Router), React 19, TypeScript in strict mode, Tailwind CSS 4, Radix UI in the shadcn/ui style, Framer Motion, Zustand, Zod, idb, Vitest with fake-indexeddb and PGlite.

## Made by

[Andi Bachdar Dachlan Daimina](https://andi-bachdar-dd.vercel.app) ([LinkedIn](https://www.linkedin.com/in/andi-bachdar-dd-62084a380))
