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

## Programs (Train tab › book icon › Library)
**FST-7 Version Skinny Bitch**: an FST-7 bro split, one body part a day: Chest, Back, Shoulders, Legs, Arms.
Five exercises a day with 3-4 hard sets each (shrugs and calves ride along on shoulder day), about 45 minutes each.
Inspired by Hany Rambod's FST-7 and Chris Bumstead: heavy compounds first, slow negatives and deep
stretches, then a 7-set FST-7 finisher. Hamstrings get 7 sets a week. Rest is 2:00 on the heavy
compounds, 1:30 on everything else and 0:45 on FST-7 sets (set automatically). Tap **Start program** to run
it, or **Save copy** to tweak exercises first.
The "~min" shown in Train, Today and the Library counts every set as ~45 s of work plus its rest, with no padding.

## Meal plan (Meals tab)
The bulk meal plan (5 meals a day). By default the same meals every day, which keeps the grocery list short.
- **Jour** — tick meals as eaten (they count toward the day's calories), extras, water.
- **Plan** — the day's meals; turn off "Mêmes repas chaque jour" to plan day by day. **Ajuster à mes cibles**
  picks the meals that land on your calorie and protein targets with the shortest, cheapest list.
- Tap any meal for its recipe, the other options and adjustable quantities.
- **Épicerie** — grocery list from the plan (1 or 2 weeks), tick in store, share.
- **Prep** — Sunday and Wednesday prep with batch quantities.
- **Suivi** — weight trend vs goal and a coach that says when to add or remove 200 kcal.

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
