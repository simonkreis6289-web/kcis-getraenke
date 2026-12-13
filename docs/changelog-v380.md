# V380 – App-Skalierung vollständig entfernt, feste Tabletgrößen

Die Hauptapp verwendet keinen CSS-Zoom und keine gespeicherten Prozentwerte mehr. Der Regler einschließlich Prozentanzeige und Zurücksetzen entfällt. Alte Werte unter `kcis_main_display_percent_v1` werden gelöscht und beeinflussen weder die Darstellung noch Umbrüche, Dialoge oder angeheftete Tabellenköpfe. `app-layout.js` und `app-layout.css` ersetzen die früheren Skalierungsdateien; sie enthalten ausschließlich feste Größen und normale Anpassungen an die verfügbare Fläche. Das Stylesheet wird im Dokumentkopf geladen.

Die bestätigte Strafentabelle bleibt eine Matrix mit einer Zeile pro Person und unveränderten Spaltenbreiten. Getränke- und Strafenzeilen erhalten mehr oberen und unteren Abstand. Menükategorien verwenden 30 px Schrift und größere Symbole, Untermenüs 26 px Schrift. Die Statuszeile und das Verwaltungsmenüband behalten ihren einzeiligen Tablet-Aufbau.

Alle Spielseiten erhalten größere gemeinsame Wurftasten und lesbare Tabellen. Hohe und Tiefe Hausnummer verwenden dieselben Größen: Spielernamen 22 px, Zahlenfelder 36 px und mindestens 80 px Höhe, größere Summen und volle verfügbare Tabellenbreite. Die gemeinsamen Wurf-Popups werden bis zu 680 px breit und verwenden größere Überschriften, Hinweise und Zahlentasten.

Die Darstellungsprüfungen kontrollieren feste Größen, verworfene Altwerte, Umbrüche auf Telefon, Tablet und Laptop, die bestätigten Buchungsmatrizen und angeheftete Tabellenköpfe. Die zusätzliche Katalogprüfung startet synthetische Spiele, rendert alle Spielseiten und ihre vorhandenen Wurf-Popups auf drei Tabletflächen und lädt die tatsächlichen CSS-Dateien über HTTP mit einem aktiven Service Worker. Spielregeln, Buchung und Statistik bleiben unverändert.
