# V386 – Tablet-Arbeitsoberfläche der Haupt-App

- Verwaltungsmenü über die gesamte Breite: größere Buttons und Symbole, aktive Bereiche deutlich markiert, sinnvolle Wortumbrüche; im Querformat eine Zeile.
- Statusleiste: größere Abstände, dezente Trennlinien, gleich große Statistikboxen und breiter Einstellungsbutton. Werte und Beschriftungen bleiben einzeilig; die Anordnung reagiert gezielt auf kleinere Browser-Zoom-Viewports.
- Spielauswahl: rund sieben größere Spielkacheln pro Zeile auf der Referenzfläche, einheitliche Höhen, größere Namen/Beschreibungen und Kategoriebuttons. Spieleinstellungen als breite eigene Kachel.
- Alle 41 Spiele: gemeinsame Darstellung für Rückgängig, Pause, nächster Werfer und Dashboard mit großen Buttons und Abstand. Bestehende Handler, Farben und Disabled-Zustände bleiben erhalten.
- Vorbereitungen: große Namenskarten, 56-px-Avatare, große Verschiebepfeile, Auswahlfelder und Checkboxen mit sauberem Umbruch.
- Notizen und Vereinsdokumente: größere Texte, Metadaten, Prioritäten, Checkboxen und Bearbeitungsbuttons; identische Schriftregeln für sichtbare Inhalte und die bestehende Seitenmessung.
- Einstellungen: volle Breite, zwei/drei Gruppen nebeneinander, lesbare Felder und Checkboxen. Dashboard-Einstellungen der App behalten ihre Unterteilung; Tabellenposition und Anzeigezeiten stehen in größeren, ausgerichteten Feldern.

Die Anpassungen sind ausschließlich in einer neuen, nur von der Haupt-App geladenen CSS-/JS-Erweiterung gekapselt. Gemeinsame Spiel-, Notiz-, Dashboard- und Buchungsdateien erhalten keine fachlichen Änderungen. Getränke-/Strafentabellen werden vor und nach Laden der Erweiterung geometrisch verglichen. TV-Dashboard, Kompatibilitätsbuild, KC Theke und KC Wurf einschließlich ihrer Versionsquelle bleiben unverändert. Die Haupt-App besitzt dafür eine eigene Release-Datei.

Die entfernte globale App-Skalierung wird nicht wieder eingeführt. 80/100/110/120/130 % werden über entsprechend nachgebildete Browser-Viewports geprüft; dies ist keine neue App-Skalierung. Die Referenz bleibt die bekannte Tablet-Querformatfläche 1722 × 950 CSS-px, ergänzt um das Hochformat mit 1033 px Breite.

Prüfungen: gezielter Browserlauf für alle 41 Vorbereitungen, laufenden Spiele und Spieleinstellungen; alle Verwaltungs- und Dashboard-Unterseiten; einzeilige Statusleiste und unveränderte Tabellengeometrie; vorhandene Layout-, Funktions-, Dashboard- und Stationsprüfungen. Vorher-/Nachher-Bilder entstehen automatisch als CI-Artefakt.

Auf dem echten Lenovo-Tablet bleiben abschließend der persönliche Leseeindruck, Fingerbedienung und die Bildschirmtastatur zu kontrollieren.
