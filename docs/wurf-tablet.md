# KC Wurf am Tablet

1. Die Spielleitung öffnet den Club und meldet sich wie gewohnt an. Beide Geräte benötigen für den Verbindungsaufbau Internet und ein gemeinsames WLAN mit erlaubtem Geräteverkehr.
2. Unter **Verwaltung → Einstellungen → Spielleitung auf diesem Gerät → Stationäre Wurfstation** auf **Tablet per QR-Code verbinden** tippen. Nur das gewünschte Tablet darf den angezeigten Code sehen. Der erste erfolgreiche Scan verbindet es ohne weitere Freigabe. Der Code verfällt nach zwei Minuten.
3. Den Link auf dem zweiten Tablet im normalen Browser öffnen. **Vollbild** wählen, falls angeboten. Die Station zeigt automatisch den aktiven Spielzug. Bei einem Teamspiel ohne vorgegebenen Werfer folgt nach der Eingabe die Namenswahl.
4. Zum Wiederverbinden auf denselben Geräten und in denselben Browserprofilen die Hauptapp und `wurf-tablet.html` öffnen. Bei einem Gerätetausch zuerst **Station trennen** wählen. Das Handy bleibt gekoppelt.

Die Station speichert die Freigabe lokal pro Club auf der Spielleitung und für die zuletzt gekoppelte Station im Eingabebrowser. Beim Löschen der Browserdaten oder Wechsel in eine isolierte Web-App kann erneutes Koppeln nötig sein. Bei fehlender Verbindung werden keine Würfe angenommen. Nach längerer Unterbrechung auf **Erneut verbinden** tippen. Bei unbestätigter Buchung prüft die Station denselben Auftrag erneut.

## Infoleiste und Design ab V437

**Wurf gekauft** öffnet die Namensauswahl mit der Zahl der noch möglichen Käufe. Ein Tipp auf einen Namen bucht einen Kauf für diese Person. Das Limit entspricht der Einstellung der Hauptapp. Der aktuelle Spieler bleibt am Wurf.

**Rückgängig** zeigt die letzte noch korrigierbare Wurfeingabe oder den letzten Kauf dieser Station zur Bestätigung. Bei Würfen nutzt die Spielleitung die Rücknahmefunktion des Spiels. Nach einem weiteren Spielzug, einer fremden Stationsbuchung oder einem Abendwechsel ist die vorherige Eingabe gesperrt. Ältere Korrekturen nimmt die Spielleitung vor.

Unter **Stationäre Wurfstation → Design des Wurftablets** stehen Dunkel und Hell zur Auswahl. Die Spielleitung merkt sich die Auswahl pro Club lokal und überträgt sie auch während des Spiels direkt an die Station. Dunkel ist voreingestellt.

## Technik

Das kurzlebige QR-Geheimnis im URL-Fragment authentifiziert nur die Einrichtung. Über den signierten WebRTC-Aufbau von KC Wurf übertragen die Geräte einen neuen Geräteschlüssel im lokalen Datenkanal. Erst die Verbindung mit diesem Schlüssel erhält Spielzüge und darf Buchungen einreichen. Die Spielleitung prüft Abend, Spiel, Zug, Spieler und Auftrags-ID im bestehenden lokalen Buchungsablauf. Die Station besitzt keinen Zugang zum mobilen Wurfgeräteplatz.

Ohne Kopplung oder offenen QR-Code gibt es kein zusätzliches Firestore-Abo. Beim Koppeln und beim Wiederverbinden entstehen Zugriffe zur Signalisierung. Die Station beobachtet genau ihr Signaldokument. Pro Wurf gibt es keinen eigenen Firestore-Auftrag, keine Präsenzschreibvorgänge und keine weiteren Spielstand-Abfragen. Die normale Speicherung der Hauptapp bleibt erhalten.

## Prüfung vor Ort

Handy und Tablet gleichzeitig verbinden. Hohe und tiefe Hausnummer mit besetzter Stelle prüfen, zu Tor wechseln und einen Teamwurf buchen. Denselben Zug gleichzeitig an beiden Stationen senden und genau eine Buchung kontrollieren. Auf dem zweiten Tablet WLAN unterbrechen und wieder verbinden. Anschließend die stationäre Freigabe trennen und am Handy weiterbuchen.
