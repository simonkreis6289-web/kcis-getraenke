# V338 – Hausnummer-Animationen und kompakte Auswertung

Basis: aktuelles `main`, V337 (`629a5ca`).

## Hohe und tiefe Hausnummer

In Hauptapp und TV-Dashboard steht während des Spiels der aktuelle Werfer oben. Ein neuer Wurf bleibt zunächst in der bisherigen Zeile sichtbar, anschließend gleitet der Werfer ans Ende. Die vorhandenen Einstellungen für Haltezeit und Zeilenbewegung werden verwendet. Bereits vollständige Spieler bleiben hinter den offenen Spielern; die gespeicherte Wurfreihenfolge wird nicht geändert. Eingabefelder behalten nach dem Umsortieren ihren ursprünglichen Spielerindex. Die bestehende Rangsortierung auf dem TV bei Spielabschluss bleibt erhalten.

Eine neu vervollständigte Schnapszahl wie 222 pulsiert dreimal in einer hellen violetten Farbe und wird dabei leicht größer und kleiner. Die Zeilenbewegung wartet mindestens auf das Ende des Pulsierens. Wiederholte Live-Snapshots und Neuzeichnen setzen den Effekt nicht zurück; Neuladen spielt alte Schnapszahlen nicht erneut ab. Rückgängig und reduzierte Bewegung werden berücksichtigt. Ältere TV-Browser erhalten einen kompatiblen Effekt.

## Gemeinsame Straf-Toasts

Alle gleichzeitig betroffenen Spieler stehen in **einer** Tabelle mit einer gemeinsamen Kopfzeile. Avatar und Name befinden sich links in derselben Zeile wie die Strafzähler. Freie Beträge, Extras, Gesamtbetrag und aktuelle Änderung stehen rechts daneben. Spielerfarben kennzeichnen die Namenszellen, geänderte Werte werden hervorgehoben und auf- beziehungsweise heruntergezählt. Es gibt keine Folge einzelner Spielerkarten mehr. Beide vorhandenen Einstellungen für App- und TV-Anzeigedauer bleiben erhalten. Auf schmalen Handys bleibt die vollständige Tabelle horizontal erreichbar, der Name bleibt links sichtbar.

## Logbuch und Navigation

Der neue Menüpunkt **Auswertung** enthält die Untermenüs **Logbuch** und **Statistik**. Der bisherige Statistik-Eintrag unter Strafen entfällt. Alte interne Aufrufe bleiben kompatibel.

Im Logbuch stehen tatsächlicher Wurf beziehungsweise Spielereignis vor den zugehörigen Strafbuchungen. Name, Buchung, Zähleränderung und Betrag erscheinen in einer kompakten gemeinsamen Zeile; kleine Displays dürfen umbrechen. Gespeicherte Einträge werden dafür nicht verändert. Suche, Filter, Abendwechsel und Firebase-Anbindung bleiben erhalten.

## Durchgeworfen in der persönlichen TV-Statistik

Die Spielerstatistik erhält eine Spalte **Durchgeworfen** samt Gesamtsumme. Sie verwendet die zentrale tatsächliche Wurferfassung, nicht Strafempfänger oder Spielpunkte. Nur eindeutig zugeordnete Würfe zählen. Gosse und Durchwurf bleiben getrennt, auch wenn die tiefe Hausnummer die Gosse mit 9 Punkten wertet. Undo, Korrektur, neue Spiele, Neuladen, Synchronisierung und Abendwechsel sind berücksichtigt. Der neue Zähler wird in `personalThrows.throughs` kompatibel ergänzt und mit archiviert; die bisherigen fünf Kennzahlen bleiben unverändert.

Die zusätzliche Kennzahl wird **ab V338** für neue Aktionen erfasst. Vorhandene Abende und Statistiken werden nicht nachträglich rekonstruiert. Vorher nicht vorhandene Durchwurfwerte werden als nicht erfasst gekennzeichnet. Der persönliche Korrekturdialog erhält dafür ein zusätzliches Eingabefeld mit passender Wurf-/Pinprüfung.

## Pfälzerspiel und Strafentabelle

Das Pfälzerspiel nutzt auf dem TV die komplette verfügbare Höhe. Gleichmäßige Zeilen, Schrift und Kugelgrößen passen sich an Bildschirm und Teilnehmerzahl an. Die Zuordnung der eigenen Zahlen bleibt vollständig in der Spielertabelle; doppelte Namenslisten über der Tabelle entfallen auf dem TV.

Die Striche werden in App und Dashboard als echte Fünfergruppen mit Querstrich dargestellt. Die genaue Zahl steht daneben in einer eigenen Spalte **Anzahl**. Spielmechanik und Beträge bleiben gleich.

Spielbeträge in der Strafentabelle zeigen kompakt Nummer, Emoji und Betrag. Der vollständige Buchungsgrund bleibt als Tooltip, zugängliche Beschriftung und in der Historie beziehungsweise im Logbuch erhalten. Deckelung und OnTop bleiben unverändert.

## Prüfung und Bestandsschutz

Regressionstests ergänzen beide Hausnummer-Ansichten, Haltezeit, Eingabezuordnung, Undo, Reload, Schnapszahl, Sammel-Toasts, Logbuchreihenfolge, Menüführung, Durchwurf-Zähler einschließlich aller Spieltypen sowie echte Strichgruppen. Browserprüfungen mit synthetischen Daten erfolgen auf Tablet und TV, einschließlich 16 Spielern und 1280 × 720 / 1920 × 1080.

Keine produktiven Testbuchungen und keine historischen Datenkorrekturen. Die spätere allgemeine Statistikgestaltung bleibt in `docs/TODO.md` vorgemerkt. Versionsanzeigen, Cachekennung und das TV-Kompatibilitätsbundle werden auf V338 aktualisiert.

## Geänderte Dateien

- Darstellung und Animation: `js/games/hausnummer-core.js`, `js/game-player-rows.js`, `js/games/extra-view.js`, `css/extra-games.css`, `dashboard.html`.
- Straf-Toasts: `js/penalty-booking-toasts.js`, `css/penalty-booking-toasts.css`.
- Auswertung: `js/app.js`, `getraenke-abrechnung.html`, `js/evening-logbook-app.js`, `css/evening-logbook.css`.
- Persönliche Statistik: `js/evening-counters.js`, `js/evening-counter-view.js`, `js/hotfix-recovery.js`, `css/evening-counters.css`.
- Kompakte Spielbeträge: `js/game-results.js`.
- Version und Build: `js/state.js`, `sw.js`, `dashboard-compat.html`, `tv-compat/dashboard.js`.
- Prüfungen: neue `tests/v338-*.cjs` und angepasste bestehende Regressionen für Spielerzeilen, Spielansichten, Straf-Toasts, Logbuch und Korrekturfenster.
