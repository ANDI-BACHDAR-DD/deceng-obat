# Deceng Obat

A medication schedule for a whole family, without a login and without internet: **[deceng-obat.vercel.app](https://deceng-obat.vercel.app)**. It shows what has to be taken now, how much is left and when a course of antibiotics ends. One tap switches to *Mode Lansia*, with large letters, strong contrast and one medicine at a time. The interface is in Indonesian, because the people it is for read Indonesian labels.

Part of a series with [Deceng PDF](https://deceng-pdf.vercel.app), [Deceng Media](https://deceng-media.vercel.app), [Deceng Link & QR](https://deceng-link-qr.vercel.app) and [Deceng Brankas](https://deceng-brankas.vercel.app).

| | What it does |
| --- | --- |
| [Schedule](https://deceng-obat.vercel.app) | What to take now, what is left, the last day of an antibiotic, and Mode Lansia |
| [Scan](https://deceng-obat.vercel.app/scan) | Reads a pharmacy label with Gemini, or with a parser that needs no internet |
| [Interactions](https://deceng-obat.vercel.app/interactions) | Checks medicines against each other, food, allergies, age and conditions |
| [Syrup](https://deceng-obat.vercel.app/pediatric) | Turns weight and bottle strength into millilitres |
| [Emergency card](https://deceng-obat.vercel.app/emergency-card) | Shows, prints or puts on the lock screen what an emergency room asks for first, and lists what runs out |
| [Several phones](https://deceng-obat.vercel.app/account) | Optional account that keeps one schedule on the phones of a family |

> The app helps people remember. It doesn't replace a pharmacist or a doctor, and the label of the pharmacy always wins.

## How it fits together

```mermaid
flowchart LR
  subgraph phone[Browser on this device]
    SC[Scan a label<br/>photo, sample or typed text] --> PV[Card and prefilled form<br/>unread fields stay empty]
    PV -- "a person confirms" --> ST[Store]
    UI[Dashboard<br/>standard or Mode Lansia] --> ST
    ST -- "shown at once,<br/>taken back if storing fails" --> DB[(IndexedDB<br/>demo and family kept apart)]
    DB --> ST
    ST --> EN[Schedule and stock<br/>pure functions]
    EN --> UI
    RU[Interaction rules<br/>pure functions, offline] --> PV
    RU --> UI
    ST --> RU
    LP[Label parser<br/>Indonesian and Latin, offline] --> PV
    SW[Service worker] -. "opens the app offline" .-> UI
  end
  SC -- "JPEG, max 1600 px" --> API[/api/ai/scan-label/]
  API -- "image and Zod schema" --> GE[Gemini]
  API --> PV
  ST --> RE[Reminder text<br/>and speech text] --> VO[Web Speech, id-ID]
  RE -- "a person presses send" --> WA[WhatsApp]
  ST --> SY[Syrup calculator<br/>pure functions, offline]
  RU -. "names only, on request" .-> AP[/api/ai/check-interactions/] --> GE
  ST --> CA[Emergency card<br/>pure functions, offline] --> PD[PDF, lock-screen picture]
  EN --> SH[What runs out<br/>shopping list] --> WA
  DB <-. "family only, after consent,<br/>last change wins" .-> SY2[Sync engine] <-.-> SB[(Supabase<br/>schema deceng_obat<br/>row-level security)]
```

## Rules worth knowing

- **A day runs from 3 in the morning.** The bedtime dose can be marked after midnight and still counts for the evening before.
- **A dose is recorded once.** Its id is made of medicine, day and slot, so a second press changes nothing.
- **Stock is never subtracted.** What is left is the last count minus the doses since. Undoing a dose therefore puts it back by itself, and two phones can't disagree about it.
- **Antibiotics count down to the last capsule.** Nothing is planned beyond it, and the last day moves when a dose was missed. The app recognises common antibiotics by their Indonesian and English names, and the switch stays in your hands.
- **Medicines as needed** keep a shortest gap and a highest number in any 24 hours, also across midnight. Until then, the button stays locked and says when the next dose is allowed.
- **Late and too soon.** A late dose comes with the advice not to take two at once. A dose shortly after the last one comes with a warning.
- **The sample family** is written around the moment of the visit, so there is always a past week and one dose left to mark. It lives in a database of its own and never touches real notes.

## Scanning a label

A photo is made smaller in the browser (which also drops its location data), read by Gemini through the Vercel AI SDK, and checked against a strict Zod schema. The model is told to copy and never to complete: a dose, a frequency or a quantity that can't be read comes back as `null`, stays empty in the form, and is marked until a person fills it in. Nothing reaches the schedule without that person.

Without a connection or a key, a parser of our own reads typed label text, from “3 x sehari 1½ sendok takar bila demam” to “S 3 dd 1 tab pc prn”. The three sample labels fall back to it by themselves. They are invented, and [`scripts/samples/labels.html`](scripts/samples/labels.html) draws them.

## Checking interactions

[`src/lib/drugs`](src/lib/drugs) holds more than 80 active ingredients, 36 Indonesian brands, and rules for pairs, food and drink, allergies, age and conditions. It runs on the device and gives the same answer every time.

- **Every rule names its source**, and the page links to it (NHS, MHRA, BPOM and others). Rules without a link are plain logic, such as the same ingredient twice.
- **The schedule counts.** Ciprofloxacin and an antacid are a warning at the same hour, and a calm note when the plan already keeps them apart.
- **Unknown is said out loud.** A medicine outside the list is shown as unknown and never as safe.
- **AI only adds.** On request, Gemini gives a second opinion in a box of its own. It can't soften or remove what a rule says.

The list is not complete and no pharmacist has reviewed it. It is a reason to ask one.

## Syrup for a child

[`/pediatric`](src/components/pediatric) turns weight, age and the number on the bottle into millilitres, for the two fever medicines that are sold without a prescription.

| | One dose | At most | Gap | From |
| --- | --- | --- | --- | --- |
| Paracetamol | 10 to 15 mg/kg, never above 500 mg | 4 in 24 hours | 4 hours | 3 months, 4 kg |
| Ibuprofen | 5 to 10 mg/kg, never above 300 mg | 3 in 24 hours | 6 hours | 6 months, 7 kg |

- **The stricter label wins** where sources differ, and the page links to them: product labels in Singapore and the UK, SickKids, NHS and WHO.
- **Rounding stays inside the range.** The lower end goes up and the upper end goes down to what a syringe can measure. A test walks through every weight in steps of 100 g and every bottle.
- **Sometimes the answer is no number.** A baby under 3 months with fever needs a doctor. Ibuprofen is off the table while dengue is possible, and with chickenpox, dehydration or asthma.
- **It checks more than it calculates.** The amount on the label can be moved along the tube, doses of the last 24 hours count from any bottle with the same substance, and the medicine form warns when a syrup doesn't fit the weight.

## Voice and reminders

- **Voice** uses the speech of the browser. Text is rewritten for the ear first: “7,5 ml” becomes “tujuh setengah mililiter, atau satu setengah sendok takar”. Voices on the device come first, a Malay one is the fallback, and an English one is never used. Without any, the app says so.
- **WhatsApp** opens with a finished message through `wa.me`. The last press is always made by a person. Phone numbers stay on the device and are not part of the optional sync.
- **Notifications** work while the app is open, also in the background. There is no push server, so the switch says plainly to set an alarm as well for medicines that matter.

## The emergency card

[`/emergency-card`](src/lib/card) collects what an emergency room asks for first: allergies on top, then conditions, blood type, every medicine with its dose and the time it was last taken, and whom to call.

- **Blood thinners, diabetes medicines and blood pressure medicines are marked**, because they change what happens next in an emergency.
- **An empty list isn't good news.** Without a recorded allergy the card says that none was written down and that somebody should ask.
- **Three ways to carry it:** the screen itself, an A4 PDF for one person or for everybody, and a picture for the lock screen that leaves room for the clock. All three are made on the device and work offline.
- **It carries its date.** Paper and pictures go stale, so both show when they were made.
- **The contact stays on this device.** The name, the number and the note are not part of the sync.

## What runs out

The page also lists the medicines of the whole family by the days that are left. From two days on a medicine counts as low. An antibiotic that ends as planned doesn't, since nobody should buy more of it. The list goes to WhatsApp with one press, and a new pack is added to the last count.

## One schedule on several phones

Optional. Without an account nothing is sent, and the Supabase library isn't even loaded.

- **Signing in sends nothing.** The upload starts after a separate switch that names what will be stored.
- **The last change wins**, for each row by itself. A dose has the same id on every phone, so two people who mark it at the same time record it once.
- **Offline is normal.** Changes wait on the device and follow later. The page says so while they wait.
- **Deleting means deleting.** The server keeps the id of a removed person or medicine, so that other phones learn about it, and [a trigger](supabase/migrations/0003_deceng_obat_forget.sql) clears the names, the health data and the dose history at once. Removing the family from the account stops the sync on the other phones, too. They keep their own copy.
- **Not end-to-end encrypted.** Rows are readable through the API for their owner only, but whoever runs the database could technically read them. The page says this before the switch. [Deceng Brankas](https://deceng-brankas.vercel.app) is the one that encrypts on the device.
- **Never synced:** WhatsApp numbers, emergency contacts, photos of labels and the sample family.

## Privacy

Everything is stored in the browser of the device. Three things leave it, and only after a press of a button: the photo of a label, the names of medicines when somebody asks the AI, and the schedule when somebody turns the sync on. The first two go through this site to Google Gemini. The site neither stores nor logs them, and Google handles them under the terms of the API key. The Content-Security-Policy lets the page itself talk to its own site and to the configured Supabase project, and to nobody else. Some browsers have their maker's server produce the voice, in which case the sentence that is read out goes there. Clearing the data of the browser also clears the notes.

Both endpoints accept requests from this site only, look at the first bytes of a file instead of its name, and limit how often one visitor and all visitors together may ask.

## Run it

```bash
npm install
npm run dev
npm run typecheck && npm run lint && npm test && npm run build
```

The app runs without environment variables. All of them are optional, and [`.env.example`](.env.example) lists them:

| Variable | Meaning | Visible in the browser |
| --- | --- | --- |
| `GEMINI_API_KEY` | Key from [Google AI Studio](https://aistudio.google.com/apikey), for scanning and the second opinion | No, keep it secret |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` by default | No |
| `NEXT_PUBLIC_SUPABASE_URL` | Address of the Supabase project, for the sync | Yes, meant to be |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Its publishable or anon key | Yes, row-level security guards the data |

The service role key is not used. Don't add it: it skips row-level security.

### Turn on the sync

1. Run the three files in [`supabase/migrations`](supabase/migrations) in order. They stay inside a schema of their own, `deceng_obat`, with views in `public`, so the project can be shared with other apps.
2. Set the two `NEXT_PUBLIC_` variables and build again. They are read at build time.
3. In Supabase, open Authentication, URL Configuration, and add `https://your-domain/auth/callback` to the redirect URLs. Confirmation mails, password resets and Google need it.

### Deploy to Vercel

Import the repository and add the variables you want for Production. The build command and the output are the defaults.

The tests cover the interaction rules, the syrup calculator, speech and reminder texts, the label parser, both AI endpoints with a mocked model, the schedule, the stock, the sample family at every hour of a day, the store on an in-memory IndexedDB, the emergency card and its PDF, the migrations with their policies on PostgreSQL in WebAssembly, and two phones that sync through those migrations. [GitHub Actions](.github/workflows/ci.yml) runs the same steps on every push.

## Install it on a phone

- **Android, Chrome:** press “Pasang di perangkat” at the bottom of the page.
- **iPhone, Safari:** Share, then Add to Home Screen.

## Built with

Next.js 15 (App Router), React 19, TypeScript in strict mode, Tailwind CSS 4, Radix UI in the shadcn/ui style, Vercel AI SDK with Gemini, Framer Motion, Zustand, Zod, idb, Supabase, jsPDF with AutoTable, Vitest with fake-indexeddb and PGlite.

## Made by

[Andi Bachdar Dachlan Daimina](https://andi-bachdar-dd.vercel.app) ([LinkedIn](https://www.linkedin.com/in/andi-bachdar-dd-62084a380))
