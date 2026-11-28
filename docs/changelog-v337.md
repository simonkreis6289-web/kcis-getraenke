# V337 – Korrekturfenster, Logbuch und Abschreibung

Basis: `main` V336 (`6c46773`).

## Persönliche Wurfstatistik

Das Korrekturfenster verwendete die ungestaltete Klasse `modal-content` statt des vorhandenen Dialoglayouts. Neuer heller Dialog mit Avatar, Spielerauswahl, klaren Zahlenfeldern, zweispaltiger Handy- und breiter Tablet-Anordnung. Bei geringer Bildschirmhöhe scrollt der Inhalt innerhalb des Dialogs; die Abschlussbuttons bleiben erreichbar. Zugehörige Beschriftungen, Tastaturbedienung, Escape, Hintergrund-Schließen und Fokus-Rückkehr ergänzt. Validierung und Speicherung der Statistik bleiben unverändert.

## Logbuch je Kegelabend

Eigener Menüpunkt „Logbuch“ mit Datumsauswahl, Suche, Bereichsfilter und chronologischen Buchungsgruppen. Erfasst Getränke, Strafen einschließlich Verliererstufen und freier Beträge, tatsächliche Würfe mit Gosse/Durchwurf-Unterscheidung, Spielstart und -abschluss, Ausscheiden, Rücknahmen/Korrekturen, Anwesenheit, Zahlungen, Abrechnungen sowie relevante Einstellungs- und Timeränderungen. Angaben enthalten Uhrzeit, betroffene Person/Spiel, Kategorie, Zähler vorher/nachher und Tarif/Betragsänderung.

Die Erfassung läuft bei den bestehenden zentralen Buchungen. Am Tablet werden Einträge zusammen mit der lokalen Buchung in der dauerhaften Warteschlange gespeichert und atomar mit nach Firebase übertragen. Andere Schreibwege einschließlich Getränkestation werden innerhalb derselben kanonischen Transaktion protokolliert. Stabile Operationskennungen verhindern doppelte Einträge durch Wiederholung oder verlorene Bestätigungen.

Einträge liegen in separaten, nach Abend zugeordneten Dokumentseiten in der bereits bestehenden `documents`-Sammlung. Seiten werden auf höchstens 50 Einträge und eine begrenzte Größe gepackt; viele Offline-Aktionen belegen dadurch nicht je ein Dokument in der Übertragungswarteschlange. Es werden keine vollständigen Spiel- oder Finanzsnapshots ins Log dupliziert. Abfragen verwenden je einen automatisch indizierten Filter; neue Firebase-Regeln oder zusammengesetzte Indizes sind nicht erforderlich.

Ein neuer Kegelabend zeigt nur seinen neuen Start und folgende Aktionen. Die Logbücher früherer Abende bleiben über die Datumsauswahl erhalten. Bereits abgeschlossene Abende werden weder rekonstruiert noch neu berechnet. Das Protokoll beginnt mit zukünftigen übernommenen Aktionen. Im Logbuch gibt es keine Bearbeitungs- oder Löschfunktion. Lokale noch ausstehende Einträge werden gekennzeichnet.

## Abschreibung

Neue Spiele laufen bis genau ein Kegler mit Punkten übrig ist. Jeder Kegler bei 0 scheidet aus, erhält den Betrag nach der gewählten Platz-/Pinwertung und wird in der Reihenfolge übersprungen. Der verbleibende Kegler gewinnt ohne Spielbetrag. Der bisherige Einstellwert für ein vorzeitiges Ende entfällt für neue Starts. Alte Spielkonfigurationen bleiben für historischen Replay und Rückgängig kompatibel.

Die App verwendet die vorhandene Wiedergabe-/Zeilenanimation: zuerst sichtbarer Punkteabzug und schrumpfender Balken, dann Haltezeit, danach sanfte Neuordnung. Die eingestellten Zeilenzeiten werden berücksichtigt. Auch nach dem Ausscheiden können die übrigen Zeilen animiert nachrücken. Bei reduzierter Bewegung entfällt die Animation. Es werden dafür keine zusätzlichen Würfe oder Buchungen erzeugt. Nach dem Spielabschluss bleibt der Button zum Zurücknehmen des letzten Wurfs einschließlich Abrechnung verfügbar.

## Später

Die grafische Überarbeitung der übrigen Statistikseiten steht in `docs/TODO.md` und wird in diesem Release nicht umgesetzt.

## Prüfung

Neue Tests für responsive Dialogstruktur/Bedienung, gültige und ungültige Korrekturen, bis zum letzten Spieler fortgesetzte Abschreibung samt Wertungen und Undo, sequenzielle Animation, Logbuch-Inhalte, Offline-Seiten, Deduplizierung, Reload und Abendwechsel sowie die tatsächliche Logbuch-Navigation. Zusätzlicher Firestore-Emulatortest mit echtem SDK prüft atomare Logbuchspeicherung unter den vorhandenen Regeln, Wiederholungen und Abendabfragen.

Lokale vollständige Regression: 1.150 bestanden, 6 umgebungsabhängig übersprungen, keine Fehler. Abschließende gezielte Prüfung der neuen Funktionen: 16/16 bestanden. Firestore-Regelprüfung mit echtem SDK und Emulator: 4/4 bestanden. Syntaxprüfung: 134 JavaScript-Dateien und Inline-Skripte erfolgreich geparst. TV-Build erfolgreich; zusätzliche vollständige GitHub-Prüfungen vor dem Merge.

Browserprüfungen mit synthetischen Daten bei 320 × 568 und 390 × 844 sowie Tabletgrößen bis 1280 × 800: Korrekturfenster ohne Überlagerungen, erreichbare Abschlussbuttons, Logbuchsuche und nacheinander ablaufender Punkteabzug/Zeilenwechsel. Keine produktiven Testbuchungen. Eine Prüfung auf den tatsächlichen Endgeräten bleibt zusätzlich möglich.

## Betroffene Dateien

- Logbuch: `js/evening-logbook.js`, `js/evening-logbook-app.js`, `css/evening-logbook.css`; Einbindung in `getraenke-abrechnung.html`, `js/app.js`, `js/firebase.js`, `js/tablet-sync.js`, `js/shared-sync-transport.js`.
- Korrekturfenster: `js/hotfix-recovery.js`, `css/evening-counters.css`.
- Abschreibung: `js/games/club-games-core.js`, `js/games/club-games-view.js`, `js/games/extra-ui.js`, `js/game-player-rows.js`, `js/game-rules.js`, `css/club-games.css` und Spieleinstellungen in der Haupt-HTML-Datei.
- Version/TV-Build: `js/state.js`, `sw.js`, `dashboard.html`, `dashboard-compat.html`, `tv-compat/dashboard.js`, `tv-compat/firebase.js`.
- Prüfungen/Dokumentation: `tests/v337-*.cjs`, historischer Replay-Test in `tests/v275-club-games.cjs`, `package.json`, `docs/TODO.md`, dieser Changelog.
