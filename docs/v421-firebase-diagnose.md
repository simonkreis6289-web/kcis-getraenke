# V421 – Entwicklungsentwurf, nicht zur Veröffentlichung freigegeben

## Ausgangslage / Rückfall

- `main` geprüft: `9445e3310d411fcc61fccc52136e7c1cce15c21d` (Rollback).
- Dateibaum identisch zu ursprünglichem V412 `bfb4bc3185b179548418b4c187473c1feef76728`.
- `backup/v412-vor-dashboard-umbau` vorhanden; nicht verändert. Separater Branch `dev/v421-safe-diagnostics`, da ein V420-Entwicklungsbranch bereits existierte.
- PR #254 als geprüfte lokale Änderung übernommen, nicht separat gemergt.
- Keine Firebase-Regel-, Rollen-, Daten-, Tarif- oder Cloud-Functions-Änderung. Kein Produktionslasttest. Vor einem Merge sicherstellen, dass lokale Warteschlangen leer/bestätigt sind; im Fehlerfall V412-Dateistand wiederherstellen, ausstehende Buchungen nicht löschen oder erneut eingeben.

## Änderungen

- Getränkestation: lokale Anzeige nach `processDrinkStationCommand` mit Status `applied`, bevor die zweite Cloud-Quittierung abgewartet wird. Die vorherige und nachfolgende Upload-Prüfung bleiben bestehen. Abgelehnte Buchungen werden nicht positiv gerendert. Bestehende Strafbuchungswege verwenden bereits lokale Projektion mit nachfolgender Tabellen- und Summenaktualisierung und bleiben erhalten.
- KC Wurf: eigene türkisfarbene Kegelkugel mit Kegeln, PNG 192/512, Maskable-Manifest, bestehende Installations-ID/Start-URL beibehalten, Favicon/Apple-Touch-Icon aktualisiert. Betriebssystemabhängige Aktualisierung vor Ort prüfen.
- Neue Verwaltungseite Firebase-Diagnose: lokal beobachtete SDK-Vorgänge, Cache/Metadatenfilter, Listenerzahl, Transaktionsversuche, Funktions-/Pfadgruppen, Zeiträume, Warnschwellen, Ereignisliste, CSV/JSON, manueller Vergleich. Eigener SDK-Adapter ohne zusätzliche Cloudaufrufe; begrenzte IndexedDB-Aufbewahrung (max. ca. 200.000 Zeichen/600 Ereignisse, bis 31 Tage, bei Kapazitätsgrenze kürzer), RAM-Fallback. Keine Dokumentinhalte oder Zugangsdaten protokolliert. Rohdaten anderer Geräte sind noch nicht automatisch zusammengeführt. Projektweiter Verbrauch ist nicht aus anonymen App-Clients sicher abrufbar; Link in die Firebase-Konsole. Die Cloud Monitoring API benötigt projektbezogene IAM-Berechtigung; daher kein Admin-Token oder neuer Login hinterlegt. Quellen: https://firebase.google.com/docs/firestore/quotas und https://cloud.google.com/firestore/docs/monitor-usage.
- Der Dashboard-Datentransport bleibt auf `dashboard-link.js`, wie KC Wurf. Die bisherige Wurf-Autorisierung bleibt erhalten. Der neue Frame enthält die ausdrücklich bestätigte Cloud-Sequenz und aktualisierte Stations-/Strafhistorie. Bei bestätigter LAN-Direktverbindung mit neuem Frame wird nur das redundante Root-Live-Abo pausiert; separate Dokument-/Archivabos bleiben, solange benötigt. Bei Ausfall erneutes Root-Abo; neuerer lokal empfangener Stand bleibt bis zu passender Cloud-Bestätigung oder Konflikt sichtbar. Ältere Dashboard-Frames ohne neue Cloud-Sequenz behalten den bisherigen warmen Fallback. Gesundes Live-Abo nicht mit regelmäßigen Root-Polls überlagern; Ersatzabfrage bei fehlendem Snapshot kontrolliert drosseln. Keine neue Firebase-Architektur.
- Direkte Präsenzschreibvorgänge entfallen bei bestätigtem LAN-Kanal. Verbindungsversuche bei wiederholt gescheitertem Aufbau mit längerer Wartezeit. Cloud-Quotenfehler: 60 Sekunden bis maximal eine Stunde Backoff plus Jitter; tatsächliches Tageskontingent versus temporäre Drosselung nicht sicher unterscheidbar. Ausstehende lokale Aufträge bleiben erhalten, kein Schätzen als Buchungssperre. Periodischer Zeitanker von 10 auf 60 Sekunden reduziert, Uhren laufen lokal weiter.
- TV-Kompatibilität aus Source neu gebaut, Versions-/Cache-Stand V421. Hauptapp-/Theken-Icons unverändert.

## Messung (ausschließlich Rechenmodell, keine echte Abrechnungszahl)

`tests/v421-traffic-model.cjs`: 5 Stunden, 1.000 Würfe, 300 Getränke-, 150 Strafbuchungen, 20 Start-/Ende-Paare. 1.490 modellierte Aktionen, je ein separater Batch mit zwei Basis-Lese- und zwei Basis-Schreibvorgängen. Ein durchgehend direkt verbundenes Dashboard, ständig laufender Zeitanker; keine Leerlauf-Polls unterstellt. Nicht enthalten: Spiegel-/Logbuchdokumente, Stationskommandos, Initialisierung, Wiederverbindungen, SDK-interne Kosten, Indexzugriffe, weitere Geräte, Regel-Reads oder Bytes. Keine Simulation von tatsächlichen Spielregeln oder 16 Teilnehmern.

| Modellkomponente | V412 | V421 | Unterschied |
|---|---:|---:|---:|
| Zeitanker-Batches | 1800 | 300 | −83,3 % |
| Dashboard-Root-Lesungen (ein Dashboard) | 3290 | 0 | −100 % |
| Präsenz-Transaktionen | 400 | 0 | −100 % |
| Modellierte Lesevorgänge insgesamt | 10270 | 3580 | −65,1 % |
| Modellierte Schreibvorgänge insgesamt | 6980 | 3580 | −48,7 % |

Die verbleibende rechnerische Reserve zu 50.000/20.000 Tagesoperationen ist nur für diese Modellpositionen 46.420/16.420; keine Aussage über den tatsächlichen projektweiten Verbrauch. Unbekannte Zusatzkosten müssen gemessen werden. In einem ununterbrochenen gesunden Leerlauf entfällt der alte 30s-Ersatzabruf (theoretisch bis zu 600 in 5 h); durch SDK-Listener-Reconnects können dennoch Reads entstehen.

## Prüfungen und offene Punkte

- Ausgangsregression unverändert gestartet; Zwischenstand 693 bestandene Tests ohne angezeigten Fehler, noch kein Gesamtergebnis.
- Phase 2: 10 Tests bestanden, ein Browser-Test übersprungen (fehlender Chrome). Zwei Fälle für direkte Tabellenanzeige und Ablehnung hinzugefügt.
- Direkte Anzeige / WLAN-Wurf / Messinstrumentierung: 19/19 nach Korrektur des Fallbacks.
- Nach Korrektur des SDK-Adapters 69/69 ausgewählte Tests (V171, V186, V367, V371, V421-Diagnose) bestanden. Die erste Vollregression auf einem Zwischenstand hatte Fehler aufgrund des isolierten Ladens von SDK-Funktionsausschnitten; sie wurde abgebrochen, der Adapter korrigiert und gezielt nachgetestet. Vollständige erneute CI erforderlich.
- Samsung-Kompatibilitätsbuild `npm run build:tv` erfolgreich. Kein realer Samsung-TV-Test. Browser-Layoutrun lokal nicht möglich: Chromium-Starter vorhanden, ausführbare Browserdatei fehlt.
- Noch erforderlich: vollständige GitHub-CI inklusive Emulator/Browser, reale Lenovo-/Laptop-/Samsung-/Handy-Tests, WLAN-WebRTC mit Netzwechsel, Internetverlust, ausstehende Buchungen und 429, reale Tabellen- und Wurflatenz, vollständiger fünfstündiger Kegelabend (16 Teilnehmer, alle Aktionen und Unterbrechungen), projektweiter Wiederholungsmessvergleich aus der Firebase-Konsole. Aufschlüsselung nach konkreten Funktionen/anderen Geräten, automatischer LAN-Diagnoseabgleich, SDK-Serverbytes, echte Limits und projektweite Reserve bleiben nur teilweise messbar.
- Alte Root-Listener können durch getrennte Clubunterlagen-/Kassenansichten ergänzt bleiben. Das ist bewusst kein Abschalten notwendiger Datenabos. Keine Freigabe für Merge mit offenen Risiken.

## Nachkorrektur der ersten GitHub-CI

- Diagnose unter Verwaltung → Einstellungen statt als zwölfte Navigationskachel; die bisherige 11-Kachel-Anordnung bleibt bestehen.
- Zeitanker-Test prüft den 60-Sekunden-Takt mit laufendem Countdown und unveränderter Idempotenz.
- Direkte Ansichten übertragen die für Strafberechnung, Ergebnisübersicht und Benachrichtigungen benötigten Felder der aktuellen Abendhistorie, nicht die redundante Spiele-Buchungsliste. Stationsereignisse sind bereits auf 20 begrenzt.
- Versionsspezifische reale PNG-Dateinamen für das Wurfstations-Icon statt URL-Abfrageparameter. Alte Icon-Pfade bleiben für bisherige Clients verfügbar.
- Neuer TV-Kompatibilitätsbuild. Der korrigierte Stand muss erneut die vollständige CI und anschließend den Geräte-Praxistest bestehen.
