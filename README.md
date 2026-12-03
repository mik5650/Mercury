# Mercury 3

Premium training log — workouts, progression, nutrition, body.

## Use it
Open `dist/index.html` in a browser (double-click works), or host the `dist/` folder
anywhere static (GitHub Pages, Netlify) and "Add to Home Screen" on your phone.

## Android app (APK)
Download **[apk/Mercury.apk](apk/Mercury.apk)** on the phone and open it to install
(allow "Install unknown apps" for your browser or Files app when Android asks).

- Rest timer outside the app: a silent live countdown (lock screen too) with **+30 s** and **Skip**,
  then a heads-up alert when the rest ends — even with the screen off. Allow notifications on first
  launch; toggle it in Settings › Rest notification.
- Hold a weight or reps cell and drag down to copy it to the sets below.
- Tap a set number to mark it warm-up, drop set or failure and note its RPE. Warm-ups stay out of
  volume, records and progression.
- Weekly auto-backup to `Documents/Mercury` on the phone (keeps the last 4). After a reinstall,
  Settings › Restore and pick the newest file.
- Health Connect (Settings): finished workouts, estimated active calories and weigh-ins are sent to
  your health app. Write-only.
- Backup / CSV / share card open Android's share sheet (save to Drive, Files, send…).
- Data lives inside the app. To move data from the browser version: Settings › Backup there,
  then Settings › Restore in the app.

Rebuild after changes: `npm run apk` → `apk/Mercury.apk`. Needs JDK 21 + Android SDK 36
(this machine uses a portable copy in `~/.mercury-toolchain`) and the `signing/` folder.
**Keep `signing/` safe and private** — it holds the key that lets new versions install over
the old one without losing data. It is not in git.

## Meal plan (Meals tab)
The bulk meal plan (5 meals a day, recipe variants) with sub-tabs:
- **Aujourd'hui** — today's meals: tick them as eaten (they count toward the day's calories and macros), swap a variant, add extras, water, tonight's prep reminders.
- **Semaine** — pick a variant per meal per day; **Optimiser** picks the week that lands each day on your calorie and protein targets while keeping variety.
- **Épicerie** — grocery list computed from the week (1 or 2 weeks), tick in store, share/copy.
- **Prep** — Sunday and Wednesday prep sessions, batch quantities, storage tips.
- **Recettes** — adjust quantities to your real products; everything recalculates.
- **Suivi bulk** — weight trend vs goal, measured rate, and a coach that tells you when to add or remove 200 kcal (it checks you actually ate the plan first).

## Publish it (GitHub Pages)
Every push to `main` builds the app and publishes it via `.github/workflows/pages.yml`.
One-time setup on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
The app is then live at `https://<your-username>.github.io/<repo>/`.

## Edit it
```
npm install
npm run watch     # rebuilds dist/ on every save
npm run serve     # http://localhost:5174
npm run build     # production build → dist/index.html (single file)
```

Source lives in `src/`: `screens/` (Today, Train, Progress, Meals, Body), `sheets/` (modals),
`ui/` (design kit, icons, anatomy), `lib/` (data, programs, mealplan). Styles: `src/styles.css`.
Data is stored in the browser (`localStorage`, key `mercury_v1`) and migrates automatically from v1/v2.
The previous version is archived in `mercury-v2-backup.zip`.
