# V392 – Las Vegas: lesbare App und aktive Teams oben

- In der Haupt-App deutlich größere Namen, Avatare, Rundenergebnisse, Gesamtstände und Begleittexte. Die aktuell erspielten Punkte und die Berechnung erhalten besonders große Anzeigen. Der Sichern-Button ist ebenfalls größer.
- Las Vegas behält eine Tabellenzeile pro Team. Bei vielen Runden oder langen Zahlen scrollt der Tabellenbereich, statt die Werte kleinzurechnen oder die Tabelle in Karten umzubauen.
- App und Dashboard zeigen das aktive Team zuerst, danach die weiteren Teams in der laufenden Wurfreihenfolge. Die vorhandene Verzögerung und Zeilenanimation werden weiterverwendet.
- Das ursprünglich gestartete Team erhält das bekannte Fähnchen. Es bleibt auch nach der Punkte-Sortierung zwischen Runden, Rückgängig, Neuladen und im Endergebnis demselben Team zugeordnet.
- Spielregeln, gespeicherte Teamreihenfolge, Punkteberechnung, Buchungen und Synchronisierung bleiben unverändert. Die größeren Schriftgrößen gelten ausschließlich für die App; das TV behält seine bestehende Größenanpassung. KC Theke und KC Wurf bleiben unverändert.

## Prüfung

Reale Las-Vegas-Kommandos für Sichern, automatische Halbierung, Rundenwechsel, Rückgängig und Spielende; abweichend gebildete Startteams, Einzelteam und nur ein Paar. Darstellung verändert den Spielzustand nicht. Gemeinsame Haltezeit und Zeilenanimation sind geprüft.

Browserprüfung bei Tablet- und Handybreiten mit 1, 6 und 12 Runden, vollständigen Namen und achtstelligen Ergebnissen. Große App-Texte, unveränderte TV-Schriftgrößen, aktuelle Zeile und genau ein Fähnchen werden kontrolliert. App- und TV-Screenshots liegen als CI-Artefakt vor; der Samsung-kompatible TV-Build wird neu erzeugt und geprüft.
