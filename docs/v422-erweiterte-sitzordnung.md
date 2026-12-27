# V422 – Erweiterte Sitzordnung

Basis: geprüfter V421-Stand, Merge-Commit `7ef55bff0d1519f949289561cc99af50a08b9406`. V421 bleibt unter `backup/v421-ci-geprueft` gesichert.

## Bedienung
Verwaltung → Dashboard → Tabellen & Layout → Sitzordnung · Anzeigemodus.
Klassisch ist der Standard. Im erweiterten Modus lassen sich Getränke, Strafen, Gossen, Wurfstatistik, breitere Darstellung und das Ausblenden doppelter Bereiche getrennt wählen. Mit dem vorhandenen Speichern-Button wird die Einstellung über die bestehende Club-Synchronisierung übertragen. Kein Neuladen erforderlich. Die ursprüngliche Tabellenanordnung bleibt gespeichert und gilt bei Rückkehr zu Klassisch. Nicht integrierte aktivierte Tabellen und unabhängige Kegelabend-Zähler können rechts weiterlaufen; das Spielfeld bleibt eine eigene Spalte.

## Daten
- Getränke: vorhandene Getränkezähler und der bereits in der klassischen Getränketabelle berechnete Betrag inklusive Runden/Teamanteilen.
- Strafen: vorhandene Katalog-Strafzähler und exakt die bereits gespeicherte Strafsumme der klassischen Anzeige (einschließlich Sonderbeträgen). Freie Strafbeträge sind im Gesamtbetrag enthalten, aber keine zusätzlichen Katalog-Zählungen.
- Bereits bezahlt: vorhandener Zahlungsbetrag, keine angenommene Aufteilung auf Getränke und Strafen, keine neue Restbetragsberechnung.
- Gossen: vorhandener Wert aus der Gossenkönig-Tabelle.
- Persönliche Statistik: erfasste Würfe, Holz und Durchschnitt (Holz/Würfe). Bei teilweise erfassten oder nicht zugeordneten Teamwürfen ausdrücklich als unvollständig markiert; fehlende Werte bleiben „—“ statt einer erfundenen Null.
- Die 16 Platznummern, belegte Plätze, Mannschaftsfarben und aktive Werfer/team-Markierung kommen unverändert aus der vorhandenen Sitzordnung.

## Synchronisierung
Nur ein zusätzliches kleines Einstellungsobjekt innerhalb des bestehenden `dashboardSettings`. Keine neuen Abos, Abfragen, Timers, Cloud-Funktionen, Sicherheitsregeln oder Datensammlungen. Es werden ausschließlich die vorhandenen Firebase- bzw. WebRTC-Zustände gerendert. Das einzelne Speichern ist die bereits bestehende Einstellungsbuchung. Kein zusätzlicher Firebase-Traffic bei normalen Würfen/Buchungen.

## Prüfplan
Automatisierte Tests in `tests/v422-expanded-seating.cjs`: 64 Kombinationen, bis 16 belegte Plätze, Live-Buchungen und Korrekturen, Wechsel während der Anzeige, Zustand/Abonnement unverändert, direkter Frame, Speichern und Rückkehr. Chromium-Ansichten bei 1280×720, 1366×768 und 1920×1080 (normal/breit), mit Überlauf-/Überdeckungsprüfungen und Screenshots im GitHub-Dashboard-Job. TV-Kompatibilitäts-Bundle wird mit dem vorhandenen Build-Prozess erzeugt. Ein wirklicher Samsung-TV-/Laptop-Praxistest und projektweite Verbrauchsmessungen sind nicht durch Tests auf einem CI-Runner ersetzt.
