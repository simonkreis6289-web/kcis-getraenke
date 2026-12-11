# V374 – Lesbare Menüs und einheitliche Spieltafeln

## Fehlerursachen

- **Hauptapp-Menü:** Die in V373 ergänzte allgemeine Touch-Regel war spezifischer als die vorhandene Mindesthöhe der Menüschaltflächen. Dadurch wurden aus 76 px nur 44 px; die Flex-Verteilung konnte die Einträge zusätzlich zusammendrücken. Die ursprüngliche Mindesthöhe und die normalen Schrift-/Symbolgrößen sind jetzt ausdrücklich für das Hauptapp-Menü festgelegt. Bei wenig Höhe scrollt das Menü. Der Standard der vorhandenen Anzeigegrößeneinstellung bleibt 100 %; kein zusätzlicher Skalierungsfaktor wurde eingebaut.
- **Uneinheitliche Spieltabellen:** Einzelne Spiele verwendeten eigene Namenszellen, Punkte oder Pseudoelemente statt der gemeinsamen Spielerzeilen. Die gemeinsame Aufbereitung erfasst jetzt auch diese Tabellenzellen, aktualisiert vorhandene Spielerfarben und stellt genau einen Startspieler-Marker bereit. Ein zuletzt geladenes, auf die Spielansichten begrenztes Stylesheet vereinheitlicht Farbrand, Einrückung, Avatar, Zeilenflächen und Markierung des aktuellen Werfers.
- **Abschreibung-Diagramm:** Die bisherige Anpassung skalierte die gesamte Tafel einschließlich der bereits kleinen Texte. Außerdem blieb die Breite der Säulen begrenzt, obwohl daneben Platz vorhanden war. Ein eigenes Layout verteilt nun die verfügbare Höhe ohne pauschale Tafelverkleinerung; Schriften, Säulenabstände und Spielerzeilen berücksichtigen Teilnehmerzahl und verfügbare Breite.
- **Verschwindendes Endergebnis:** Das Dashboard wechselte nach acht Sekunden über einen ausdrücklichen Ablauf-Timer zur Übersicht. Dieser Timer entfällt. Auch ohne gespeicherte Übersichtswahl bleiben Ergebnisse des aktuellen Abends sichtbar.

Der konkrete externe Auslöser des ursprünglich gemeldeten Größensprungs auf dem Lenovo bleibt ohne Gerätediagnose unbestätigt; siehe [V373](changelog-v373.md). Der Menüfehler dieser Folgeversion ist dagegen im echten Browser reproduziert und behoben.

## Änderungen

- Farbiger linker Rand statt Farbpunkten in den Spielertabellen der Hauptapp und des Dashboards, einschließlich Nur keine Hektik, Mensch ärgere dich nicht und Abschreibung. Die gemeinsame Aufbereitung wird mit 17 Einzelspielen aus dem Zusatzspielkatalog und Mensch geprüft; weitere Ansichten mit gemeinsamen Namenslabels übernehmen dieselben Regeln.
- Nur keine Hektik zeigt den aktuellen Werfer oben in der vorhandenen zyklischen Reihenfolge. Die gespeicherte Spielreihenfolge und Wurfwertung bleiben erhalten.
- Abschreibung: größere Punktebeschriftung und breite Säulen rechts, angepasste Spielerzeilen links. Die vorhandene Animation und Reihenfolge mit vorherigem Werfer bleiben erhalten.
- Abschreibung: Im Kranz-Auswahldialog stehen 1–9 und 12 zur Verfügung. 10 und 11 sind dort entfernt. Bereits gespeicherte Spielstände und die Auswertung früherer Würfe werden nicht umgerechnet.
- Parteienspiel: zwei Tafeln in den bestehenden Mannschaftsfarben. Das aktuelle **Rundenholz** steht groß in der Mitte, mit Vergleichsbalken und Holzvorsprung. Bereits vergebene **Spielpunkte** stehen separat darunter. Namenslisten entfallen auf den Tafeln; der aktuelle Werfer bleibt in der vorhandenen Kopfleiste. Die Rundentabelle unterscheidet abgeschlossene Wertungen von der noch offenen Runde. Nach Spielende bleiben die Holzstände der letzten Runde erhalten.
- Abgeschlossene Spiele bleiben auf dem Dashboard bis zum Start eines neuen Spiels oder bis zur ausdrücklichen Aktivierung der Spieleübersicht sichtbar. Vorherige Abende unterdrücken die normale Startübersicht nicht.
- Version, Service-Worker-Cache und TV-Kompatibilitätsbuild auf V374 aktualisiert. Direktverbindung, Echtzeittransport und Firestore-Fallback sind in dieser Folgeversion unverändert. Die gerätespezifische Anzeigegrößeneinstellung aus V373 wird weiterverwendet; Dashboard, KC Theke und KC Wurf erhalten keine Hauptapp-Skalierung.

## Validierung

- 45 gezielte Tests erfolgreich: Spielabläufe, echte App-Buchungen, Größenpersistenz und Trennung der Anwendungen, Spielübersicht, Farbränder, Startmarker, Hektik-Reihenfolge, Parteienspiel-Werte und Kranzdialog.
- 52 weitere gezielte Regressionstests erfolgreich: Abschreibung-Animation und Rückgängig, Hektik-Layout, Hauptapp-Bedienung sowie bestehende Spielregeln und Strafbuchungen. Diese Auswahl überschneidet sich teilweise mit den 45 Tests und wird nicht addiert.
- Echter Chromium: Menü bei 1366×768, 1280×800 und 844×390 mit mindestens 76 px Höhe und 16 px Beschriftung. Original-Spielansichten mit 7, 8 und 16 Spielern auf verfügbaren Dashboard-Flächen von 1240×820, 850×480 und 480×410. Kontrolliert werden Farbränder, lesbare Diagrammwerte, breite Säulen, Namensdarstellung und abgeschnittene Inhalte; Parteienspiel auch mit abgeschlossener Rundentabelle.
- V373-Browsertest erneut erfolgreich: Smartphone hoch/quer, Tablet hoch/quer, Laptop und Desktop sowie 80/100/180 % Anzeigegröße, Buchungstabellen, Spielansichten, Einstellungen und Dialoge.
- TV-Build erfolgreich. Die vollständige bestehende Regression, der reproduzierbare TV-Build und die Firestore-Regeltests laufen zusätzlich im zugehörigen Pull Request vor dem Merge.

**Nicht durchführbar:** Test auf dem physischen Lenovo, nativer PC-Modus, echte Android-PWA-Installation und WLAN-Messungen zwischen den drei Geräten. Fenstergrößentests bilden die verfügbare CSS-Fläche ab; sie bestätigen keine native Geräteskalierung oder Funklatenz.
