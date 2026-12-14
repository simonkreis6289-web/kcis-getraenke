# V391 – Größere Zahlen und Startbestätigungen in der Haupt-App

- Getränke- und Strafenzähler: 28 statt 18 px; Summen und bezahlte Beträge 24 px. Zahlen erhalten ihre tatsächliche Breite, sodass auch dreistellige Werte passen. Pro Spieler bleibt eine Tabellenzeile erhalten, bei breiten Katalogen scrollt ausschließlich der Tabellenbereich.
- Buchungsänderungen: größere Zahlen und höhere Zeilen. In schmalen Fenstern werden die Werte mit ihren Bezeichnungen innerhalb derselben Spielerzeile angeordnet, damit der vollständige Katalog lesbar bleibt. Auch Mengen und Beträge in der KC-Theke-Buchungsanzeige innerhalb der Haupt-App sind größer.
- Kühe melken: größere Kreise mit 44-px-Zahlen und mehr Raum für die Ziele. Kartenbreite berücksichtigt die Anzahl der Zahlen; auf kleinen Handys verhindert ein Raster überlappende Kreise. Wurf- und Bonuswertung bleiben unverändert.
- Gemeinsame Startbestätigung für alle Spiele: bis 960 px breit, größere Einstellungswerte, zweispaltige Übersicht und große Aktionsbuttons. Die Übersicht scrollt bei Bedarf; Abbrechen, Einstellungen bearbeiten und Spiel starten bleiben sichtbar.
- Ausschließlich auf die Haupt-App begrenztes Stylesheet. TV-Dashboard, KC Theke und KC Wurf bleiben unverändert; keine globale Skalierungsänderung.

## Prüfung

Browserprüfungen für ein-, zwei- und dreistellige Tabellenwerte, 16 Spieler im Buchungstoast, 1/3/6 Kühe mit 1/9/24 Zahlen und alle gemeinsamen Startdialoge. Tablet- und Handyfenster einschließlich Querformat, Überlauf, Erreichbarkeit, kreisrunde Ziele und Überdeckungen werden geprüft. Die neue CSS-Datei verändert auch bei testweiser Einbindung keine Dashboard-Geometrie. Bestehende Bestätigungs- und Buchungstests bleiben erhalten; Vorher-Nachher-Aufnahmen werden im Tablet-CI-Job abgelegt.
