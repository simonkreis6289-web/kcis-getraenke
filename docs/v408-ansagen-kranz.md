# V408 – Freier Kranzwert bei Ansagen (18.12.2026)

- Ansagen ist Teil der gemeinsamen Kranzwertung in den Spieleinstellungen. Auswahl: 8, 12, frei wählbar sowie ein bereits gespeicherter individueller Festwert (Migration).
- Bei freier Wertung öffnet jeder Kranz dasselbe vorhandene Popup wie bei anderen Spielen, aber mit genau 0–9 und 12. KC Wurf bietet dieselben Werte. Knopf und Spielvorbereitung zeigen die aktuell gültige Einstellung.
- Kein separates Eingabefeld beim Start mehr. Der gespeicherte Wert wird bei Spielstart eingefroren; spätere Änderungen betreffen nur neue Partien. Ältere laufende Partien behalten ihre Wertung.
- Die Ansagegrenze berücksichtigt 12 Holz als größtmöglichen Kranz bei freier Wertung. Der gewählte Wert (auch 0) zählt zum Spielstand; der physische Kranz bleibt getrennt in Statistik und Strafbuchung erhalten. Undo und Wiederladen verwenden den protokollierten Wert.
- Die bereits funktionierende Schriftdekoration wird optisch nicht geändert. Ein beim Prüfen gefundener Validierungsfehler ist behoben: Eine reine Beschriftungsdekoration ohne zusätzliche Randbereiche kann jetzt gespeichert werden.
- Tests: alle elf zulässigen Werte, ungültige Werte, Migration, tatsächlicher Einstellungsdialog samt Speichern, Abbruch des Popups ohne Buchung, Wurfwertung, Undo, Reload, KC Wurf und getrennte Geräteprofile der Dekoration. Visuelle 1033-px-Prüfung mit echtem Kranzdialog; Kompatibilitätsbuild neu erzeugt.
