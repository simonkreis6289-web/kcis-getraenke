# V389 – Tablet-Details und Kühe melken

- Strafänderungs-Toast: Auf dem Tablet etwas schmaler, größere Zahlen und höhere Zeilen. Auf dem Dashboard nur die Zeilen leicht erhöht. Buchungsinhalt, Farben, Dauer und Reihenfolge unverändert.
- Statusleiste: Dekorative Trennstriche entfernt; Position und Größe der Statistikfelder bleiben unverändert.
- Getränke-/Strafentabelle: Avatare leicht eingerückt. Namensposition, Zeilenhöhen und Buttongeometrie bleiben erhalten.
- Spielvorbereitung: Sitzkarten verwenden explizite Spalten; Mannschaftskarten ohne Platznummer bekommen zwei passende Spalten. Avatare und Namen überlappen dadurch nicht mehr. Die Prüfung umfasst alle 41 Spiele und die vorhandenen Tablet-Viewport-Varianten.
- Größere Zahlenauswahl: Wurftasten, Zielzahlen beim 7er-Spiel, Zahlenkombinationen bei 1000 in 9, Poker-Tauschpositionen, Ansage-/Spaltenbuttons und auswählbare Kuhzahlen. Bestehende Handler und Sperrzustände bleiben erhalten.
- Poker im Dashboard: Punktetabelle und Wertungs-Rangliste nutzen die verfügbare Höhe. Die acht tatsächlichen Wertungsstufen werden gleichmäßig verteilt. Bei sehr kleinen Flächen bleiben die Wertungsnamen sichtbar; nur die zusätzlichen Zahlenbeispiele entfallen.
- Kühe melken: Gemolkene Kühe zeigen Seite und tatsächlich vergebenen Bonus aus dem bestehenden Spielverlauf. Die Punktzahlen beider Seiten stehen zur Mitte hin. Die Regelzeile unter dem Spiel entfällt in App und Dashboard.
- Milch-Animation: Die Zahl fliegt als Kugel auf einer gebogenen Bahn in den Becher. Die App verwendet die angeklickte Position, das Dashboard die Position der entfernten Zahl aus dem vorherigen Bild. Einstellungen für Dauer und reduzierte Bewegung bleiben erhalten; Laden, doppelte Synchronisierung und Rückgängig spielen keine neue Vorwärtsanimation ab. Bildschirmkoordinaten werden ausschließlich vorübergehend lokal gehalten.

Keine Änderungen an Spielregeln, Bonusberechnung, Buchung, Firebase, Synchronisierung oder globaler Skalierung. KC Theke und KC Wurf bleiben unverändert. Normales und kompatibles TV-Dashboard werden gemeinsam erzeugt.

Prüfungen: 41 Spielvorbereitungen und laufende Spiele; bestehende Tabellengeometrie; Toasts mit 16 Personen; vergrößerte Auswahlfelder; Poker bei 2/8/16 Spielern und drei Dashboard-Flächen; Milchbonus, exakter Startpunkt, wiederholte Frames, Undo und reduzierte Bewegung ohne Zustandsänderung.
