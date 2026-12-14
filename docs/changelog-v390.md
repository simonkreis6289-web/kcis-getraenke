# V390 – Werferauswahl in der Haupt-App

- Gemeinsamen Dialog für Tannenbaum, Darts und Tor an die große Wurfeingabe angeglichen: bis 860 px breit, große Namenskacheln mit Avatar, lesbare Namen und klare Abstände.
- Bei vielen Spielern scrollt die Namensliste; der breite Abbrechen-Button bleibt sichtbar. Tablet, Hochformat und kleine Handyfenster werden berücksichtigt.
- Ein Tipp auf den Namen bucht weiterhin direkt. Abbrechen, Escape, Tastaturfokus und bestehende Wurfzuordnung bleiben erhalten.
- Ausschließlich die Haupt-App angepasst. TV-Dashboard, KC Theke, KC Wurf, Skalierung, Spielregeln und Synchronisierung bleiben unverändert.

## Prüfung

- Browserprüfung mit 4 und 16 Spielern bei 1722 × 950, 1033 × 1722, 844 × 390 und 390 × 844 CSS-Pixeln: vollständige Namen, große Touchflächen, kein horizontaler Überlauf, sichtbarer Abbrechen-Button und erreichbarer letzter Spieler.
- Direktbuchung mit tatsächlichem Spielcontroller für Tor, Darts und Tannenbaum sowie Abbruch ohne Buchung geprüft.
- Zusätzliche Regressionstests für Fokus, Escape, Außenklick und sichere Namensdarstellung. Browserprüfung ist in den bestehenden Tablet-CI-Job aufgenommen.
