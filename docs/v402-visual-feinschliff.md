# V402 – Optischer Feinschliff

- Winter: kräftigere helle Schneeflocken mit dunklerer Kontur und etwas größerem Grundmaß; Schneedecke mit 48 % Füll-Deckkraft und dezenter Kontur (65 %). Gespeicherte Einstellungen, Winterzyklus und Herbstmotiv bleiben erhalten.
- Lattenzaun in der Haupt-App: breitere Namensspalte, flexible Lattenbreite, sichtbare Anzahl und Beträge; bei schmalen Spielbereichen kompakte zweizeilige Darstellung. Der aktuelle Werfer behält die farbige Markierung ohne dominante blaue Umrandung. Keine Änderungen an Spielregeln oder der TV-Darstellung.
- TV-Getränketabelle: zusätzlicher grüner Betrag `bez. … €` für jeden Spieler mit Zahlungen (auch Teilzahlungen und bereits abgereiste Spieler). Der bisherige Verbrauchsbetrag und die Summen bleiben erhalten; die bestehende Ausblendung der Zahlungsdaten wird respektiert.
- Release-/Cache-Version 402; TV-Kompatibilitätsausgabe aktualisiert.

## Überprüfung

- 10 gezielte automatisierte Tests bestanden (`v319-lattenzaun.cjs`, `v401-seasonal-weather.cjs`, `v402-small-visuals.cjs`), einschließlich Browser-Darstellung und Screenshot-Prüfung bei 1033, 753 und 390 CSS-Pixeln, 35 und 50 Latten, Teil- und Vollzahlung und Schneedecken-Transparenz.
- TV-Kompatibilitätsbuild erfolgreich. Prüfung auf den physischen Lenovo-/Samsung-Geräten steht noch aus.
