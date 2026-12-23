# Party Einladungsliste

## Zweck
PWA fürs Android-Handy: Kontakte laden, wie bei Tinder durchswipen (rechts = einladen, links = nicht einladen) und die Zusammenfassung als Excel (.xlsx) über das Android-Teilen-Menü in OneDrive speichern.

Live: https://schaxi.github.io/party-einladungsliste/ (GitHub Pages, Repo `schaxi/party-einladungsliste`, Branch `main`, Root)

## Tech-Stack
- Statisches HTML/CSS/Vanilla-JS, **kein Build-Schritt**, keine Abhängigkeiten außer `vendor/xlsx.full.min.js` (SheetJS 0.20.3, lokal eingebunden)
- Kontakte: Contact Picker API (`navigator.contacts.select`, nur Chrome Android + HTTPS) oder .vcf-Import (eigener Parser)
- Speicherung: `localStorage` (Key `party-einladungsliste-v1`); Kontaktdaten verlassen das Gerät nie
- Export: SheetJS → `File` → `navigator.share({files})`, Fallback Download
- PWA: `manifest.webmanifest` + `sw.js` (Network-first, Cache als Offline-Fallback)

WAT-Framework wird nicht verwendet (klassische Web-App).

## Befehle
- Lokal starten: `python -m http.server 8000` im Projektordner → http://localhost:8000 (localhost zählt als sicherer Kontext, Contact Picker gibt es am Desktop aber nicht → .vcf-Import zum Testen)
- vCard-Parser testen: `node -e "const V=require('./js/vcard.js');console.log(V.parse(require('fs').readFileSync('test.vcf','utf8')))"`
- Deploy: `git push` auf `main` – GitHub Pages baut automatisch (1–2 Min.)

## Struktur
- `index.html` – drei Screens (Start/Import, Swipe, Zusammenfassung) + Menü-Dialog
- `js/app.js` – Zustand, Rendering, Events, Persistenz
- `js/swipe.js` – Pointer-Gesten und Fling-Animation der Karte
- `js/vcard.js` – vCard-Parser (2.1/3.0/4.0, Zeilenfaltung, QUOTED-PRINTABLE)
- `js/export.js` – Excel-Aufbau (Blätter „Eingeladen“ / „Nicht eingeladen“) und Teilen
- `sw.js`, `manifest.webmanifest`, `icons/`

## Konventionen & Stolperfallen
- UI-Texte auf Deutsch.
- **Bei Änderungen an App-Dateien `VERSION` in `sw.js` erhöhen** und neue Dateien in `FILES` eintragen.
- `navigator.share` braucht eine Nutzer-Geste: Die Excel-Datei synchron bauen, vor `share()` kein `await` auf langsame Dinge.
- Duplikate werden über Name + letzte 9 Ziffern der ersten Telefonnummer (sonst E-Mail) erkannt. Kontakte nur mit Namen (ohne Nummer/E-Mail, z. B. aus WhatsApp Web) gelten als doppelt, sobald der Name existiert; kommt später derselbe Name mit Nummer, wird der vorhandene Eintrag ergänzt.
- `WhatsApp-Kontakte.vcf` im Projekt-Root: einmalig aus WhatsApp Web ausgelesene Kontaktnamen (538, nur Namen) zum Import in die App. Nicht im Repo (`*.vcf` ignoriert).
- Offene (nicht geswipte) Kontakte kommen nicht in die Excel.
- `*.vcf` / `*.xlsx` sind in `.gitignore`: niemals echte Kontaktdaten committen (Repo ist öffentlich).
