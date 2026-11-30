# V339 – Abschreibung-Eingabe und breitere Straf-Toasts

Basis: aktuelles `main`, V338 (`5040be2`).

- **Abschreibung:** Auch direkte Neuzeichnungen während der Punkte-/Reihenfolgeanimation durchlaufen nun die vorhandene zentrale Wurfeingabe. Die rohe zusätzliche Button-Leiste und ihr doppelter Rückgängig-Button erscheinen dadurch nicht mehr unter dem Spielstand. Obere Wurfeingabe, Rückgängig im Titel und Abschlusskorrekturen bleiben erreichbar. Die bestehende Render-Erweiterung wird wiederverwendet; keine neue Buchungsfunktion.
- **Straf-Toasts in App und Dashboard:** Die bisherige Breitenbegrenzung entfällt. Die gemeinsame Tabelle nutzt die verfügbare Bildschirmbreite mit kleinem Rand. Spalten passen sich an; auf schmalen Handys umbrechen die beschrifteten Werte rechts neben dem Spielernamen. Kein horizontales Scrollen. Sammelbuchungen, Farben, Zählanimation und einstellbare Dauer bleiben erhalten.
- Spielregeln, Strafbeträge, Statistiken, Firebase-Daten und historische Kegelabende werden nicht geändert.
- Version, Cache und TV-Kompatibilitätsbundle auf V339 aktualisiert.

## Prüfung

Regression für tatsächlichen App-Start, Wurf, wiederholte direkte Abschreibung-Neuzeichnung und Rückgängig: genau eine obere normalisierte Eingabe, keine zusätzlichen Board-Buttons, unveränderte Anwendungsdaten durch Neuzeichnen. Bestehende Abschreibung- und Sammel-Toast-Tests werden mit ausgeführt. Browserkontrolle mit synthetischen Daten für 390, 768, 1024 und 1920 Pixel Breite; sämtliche Strafspalten ohne seitliches Scrollen.

## Geänderte Dateien

`js/game-inputs.js`, `js/penalty-booking-toasts.js`, `css/penalty-booking-toasts.css`, `js/state.js`, `getraenke-abrechnung.html`, `dashboard.html`, `dashboard-compat.html`, `sw.js`, `tv-compat/dashboard.js`, `tests/v339-app-controls.cjs`, `docs/changelog-v339.md`.
