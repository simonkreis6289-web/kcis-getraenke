# V355 – Kegel-Börse, Vier gewinnt und Der Tresor

Drei zusätzliche Spiele auf Basis von main V354. Bestehende Spielregeln und historische Abende werden nicht migriert oder nachträglich berechnet.

## Spiele

- **Kegel-Börse (Einzel):** Virtuelles Kapital, bestätigter und synchronisierter Einsatz, 10/25/50/75/100-%-Schnellwahl, individuelle Prozentsätze, fünf Standardrunden, Ausscheiden bei null, Ranggruppen mit geteilter Platzierung und wählbaren 1./2./3. Verlierern. Virtuelle Punkte auf zwei Nachkommastellen; Restkapital unter dem Mindesteinsatz bleibt einsetzbar. Keine Geldbuchung aus dem Kapital. Diagramme, Avatare und animierte Gewinne/Verluste.
- **Vier gewinnt (Seiten):** 7×6 Felder, Gruppen/Sitzordnung als Vorgabe, manuelle Mannschaftswechsel ausschließlich für diese Partie. Feste Spalten 1–7, freie Wahl bei 8/9, optionaler Zusatzwurf desselben Werfers bei 9, bis zu zwei Kranzsteine. Siegprüfung nach jedem Stein, alle vier Richtungen, volle Spalten und Unentschieden. Einzelne Platzierungen einschließlich offener Restaktionen sind synchronisiert und rückgängig machbar. Fallanimation und markierte Gewinnerreihe.
- **Der Tresor (Paare):** Freie Partnerwahl und Auslosen über die vorhandene Teamverwaltung, Einzelteam bei ungerader Anzahl, mindestens zwei Teams (Standardaufteilung ab drei Keglern). Gemeinsame/individuelle Codes aus 1–9, ein bis neun Stellen, wählbare Joker und Spielende. Gespeicherte Codes bleiben bei Reload und Undo identisch. Fortschrittsreihenfolge, animierte Freischaltung/Joker/Türöffnung und markierte Verlierer.

Teamspiele verwenden wahlweise klassische Verliererzähler, feste Beträge pro Verlierer oder die bestehende manuelle Getränkerundenbuchung. Bei Getränkestrafen sind die gespeicherten Verliererteams unter „Teamspiel verloren“ verfügbar; es werden keine parallelen automatischen Getränkebuchungen eingeführt. Klassische Strafbeträge stammen unverändert aus dem vorhandenen Strafkatalog. OnTop bleibt standardmäßig aus und erfordert die bestehende clubweite Freigabe und ausdrückliche Auswahl beim Spielstart.

## Integration und Datensicherheit

Die neuen Regelmodule erweitern `KCExtraGames`; es gibt keine eigenen Statistik- oder Finanzsysteme. Jeder tatsächliche Wurf läuft durch die vorhandenen Transaktionen und `KCThrows`. Einsätze und Spielsteinplatzierungen sind Aktionen ohne physische Würfe. Neuner-Zusatzwürfe sind eigenständige Würfe; zwei Kranzsteine bleiben ein Wurf mit acht tatsächlichen Pins.

Alle Zustände sind als verwaltete Felder des bestehenden Sync-Protokolls registriert. UUID-basierte Startcodes werden gespeichert und bei Undo aus dem gespeicherten Startzustand wiedergegeben. Zustände enthalten keine direkten verschachtelten Arrays und sind Firestore-kompatibel. Revisionen, Befehls-IDs, gespeicherte Belege und Ledger-IDs verhindern Doppelbuchungen. Die bestehende Tablet-Warteschlange und direkte Geräteverbindung bleiben zuständig.

Abschlüsse werden in der vorhandenen Ergebnishistorie, Strafentabelle, im Logbuch und in den PDF-/Statistikdaten geführt. Auch bei einer festen Geld-/Getränkewertung enthalten Abschlussbelege explizit leere Verliererzähler, damit eine Platzierungsanzeige keine zusätzliche PDF-Strafe erzeugt. Undo nimmt Abschlussbuchungen, physische Statistik und offene Platzierungen über denselben Transaktionsweg zurück.

## Darstellung und Kompatibilität

Eigene helle, gekapselte Styles; keine Änderungen an den Layouts alter Spiele. Gemeinsame Wurfeingabe, Fast-Buttons, Einstellungen und Regeln bleiben erhalten. TV-Flächen werden dynamisch angepasst, auch mit 16 Keglern/acht Teams, schmalen Panels und großen Zahlen. Animationen verwenden die vorhandene Bewegungsdauer und beachten reduzierte Bewegung. Der vorhandene Babel-/esbuild-Prozess erzeugt die TV-Dateien; neue Styles berücksichtigen ältere Engines ohne `inset`/`clamp`.

## Prüfungen

Neue Tests in `tests/v355-expansion-games.cjs` und `tests/v355-browser.cjs`: alle Wurfarten, Einsatzgrenzen, Sonderaktionen, mehrere Gewinnrichtungen, Unentschieden, Ranggleichstände, ungerade Gruppen, individuelle Teams/Codes, automatische Werferwechsel, Abschluss-/Geldbuchungen, Deckel/OnTop, Wiederholungen, Revisionen, Rückgängig, echte App-/Dashboard-Renderer, Avatarübernahme, Logbuch, Reload und Offline-Warteschlange.

Browserprüfung mit Chromium und Playwright:

```sh
CHROMIUM_PATH=/path/to/chromium PLAYWRIGHT_MODULE=/path/to/playwright-core node --test tests/v355-browser.cjs
```

Zusätzlich `npm test`, `npm run build:tv` und die vorhandenen Firestore-Regeltests. Ältere Regressionstest-Fixtures wurden ohne Änderung an Produktregeln aktualisiert: 38 statt 35 Spiele, neue Module im Testclient, explizite Kegelmarkierungen für Abräumspiele, prozentuale Toastphasen sowie feste Uhrzeiten für Monatsabrechnung und Zeilenanimation.
