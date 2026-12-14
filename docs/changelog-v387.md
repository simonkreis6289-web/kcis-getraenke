# V387 – Spielkopf, Sitzordnung und 7er-Spiel

- Haupt-App: Alle vier Spielaktionen stehen wieder rechts neben der Überschrift. Gemeinsame Darstellung mit 48 px Höhe, 16 px Schrift und 8 px Abstand; auf schmaleren Tablet-Flächen 14 px Schrift. Die übrigen Tablet-Anpassungen aus V386 bleiben erhalten.
- TV-Dashboard: Belegte Sitzplätze füllen ihre jeweilige Spalte über die gesamte verfügbare Höhe. Reihenfolge, Teamfarben, Ausblenden freier Plätze und Kennzeichnung des aktuellen Werfers bleiben erhalten.
- 7er-Spiel auf dem Dashboard: Tabelle über die gesamte Höhe, weiterhin mit farbigen Namensrändern, Startmarkierung und aktuellem Werfer oben. Eine helle Spielkarte zeigt Werfer, Runde, die zwei aktuellen Würfe, Produkt, noch verfügbare Addition und offene/erledigte Zielzahlen. Die Darstellung liest ausschließlich den vorhandenen Spielzustand.
- Normales und kompatibles TV-Dashboard werden gemeinsam erzeugt. Eine eigene Dashboard-Release-Datei hält die Versionsquelle der beiden Stationen unverändert.

Prüfungen: alle 41 Spielköpfe bei den bisherigen fünf nachgebildeten Browser-Zoomgrößen und bei 1033 px Breite; volle Tabellenhöhe mit 2/4/8/12/16 Spielern bei 1280×720, 1722×950 und 1920×1080; volle Sitzspalten mit 2/4/8 belegten Plätzen je Seite; Darstellung von 0, einem/zwei Würfen, verbrauchter Addition und Endstand ohne Zustandsänderung. Vorhandene Buchungs-, Synchronisierungs-, Sitzordnungs- und Spielregressionen bleiben Bestandteil der CI.

Keine Änderungen an Spielregeln, Buchungen, Firebase, Synchronisierung, globaler Skalierung, KC Theke oder KC Wurf. Auf dem echten Tablet/TV bleiben Lesbarkeit, Bediengefühl und die jeweilige Browserdarstellung abschließend zu prüfen.
