# V375 – Große Grunddarstellung und verlässlicher Tablet-Speicher

## Anlass und Vergleich

Auf dem Lenovo TB350FU (Tab P11, 2. Generation) war die Hauptapp selbst bei 130 % zu klein. Betroffen waren insbesondere Anwesenheit, Sitzordnung, Strafentabelle, Lotterie und Popups. Der Vergleich mit V370 vor dem Direktverbindungs-/Zweitbildschirm-Versuch zeigt dieselbe 16-px-REM-Basis und dieselben sehr kleinen Anwesenheitsgrößen. Eine damals im Hauptapp-Quelltext eingeschaltete globale Verkleinerung lässt sich weiterhin nicht nachweisen. Die damalige Android-/PC-Modus-Anzeigedichte lässt sich hier nicht nachträglich auslesen. Ein identischer physischer Größenvergleich am Originalgerät ist deshalb offen.

Die belegten Quelltextprobleme werden direkt behoben: bisher kleine Grundgrößen, starre Spalten und nicht zusammenpassende Touch- und Rastergrößen. Es gibt keinen anhand des Gerätenamens, User-Agents oder der Displayauflösung versteckten Zoomfaktor. Bei 100 % bleibt CSS-Zoom exakt 1. Der vorhandene lokale Regler ist weiterhin eine unabhängige Feinjustierung von 80–180 %.

## Hauptapp bei 100 %

| Element | V374 | V375 |
| --- | --- | --- |
| REM-Basis | 16 px | 20 px |
| Schnellbuchungsschrift | 15,2 px | 20 px |
| Allgemeine Mindesthöhe für Touch-Bedienung | 44 px | 56 px |
| Anwesenheitsname | 12,8 px | 22 px |
| Anwesenheitsrolle | 9,92 px | 16 px |
| Sitzordnungsname | 11,68 px | 20 px |
| Sitzordnungsavatar, Pool / Platz | 32 / 28 px | 52 / 44 px |
| Wesentliche Buchungstasten | 44 px | mindestens 44 px, mit passenden Rasterspalten |

- Anwesenheitskarten sind breiter, Bilder und Namen größer; Mannschaftsnamen können umbrechen. Der vorhandene Aufbau und die Statusfarben bleiben erhalten.
- Sitzordnung: größerer Spielerpool und größere Sitzfelder. Querformat behält Pool und Tisch nebeneinander. Weniger Breite führt zu einem geordneten Umbruch; auf dem Smartphone stehen die beiden Seiten mit ihren tatsächlichen Gruppennamen untereinander.
- Strafentabelle: Die bisherigen Rasterspalten für Minus-/Plus-Tasten waren trotz vergrößerter Tasten weiterhin nur 24 px breit. Dadurch konnten sich Tasten, Zähler und Nachbarzellen überlagern. Raster und Tasten verwenden nun dieselbe Größe. Unterschiedliche Strafentypen sowie Gesamt-/Zusatzbeträge werden bei der Breitenberechnung berücksichtigt. Bei ausreichender Breite bleibt die Tabelle als Matrix bestehen; andernfalls bleiben die Buchungen mit beschrifteten Zellen und Namensbereich geordnet zugänglich. Die Beträge und Buchungshandler bleiben unverändert.
- Lotterie: Die starre 760-px-Mindestbreite und die zu schmale 130-px-Namensspalte werden in der Hauptapp ersetzt. Betragsmatrix und Namensspalte sind lesbar; bei schmalen Flächen bleibt jeder Wurf seinem beschrifteten Betrag zugeordnet. Die Wurfwertung und Reihenfolge ändern sich nicht.
- Dialoge: Maximalbreite bezieht sich auf den tatsächlich verfügbaren Layoutbereich nach Größenwahl. Zahlentastaturen behalten bei Platz drei Spalten und passen sich kleineren Dialogen an. Datumsfelder, Tabellen, Aktionsreihen und Meldungen bleiben innerhalb der verfügbaren Breite. Beim Öffnen eines Dialogs werden seine Tabellen neu vermessen. Lange Überschriften und Beschriftungen dürfen auch mit einer breiteren Ersatzschrift umbrechen; ein zusätzlicher Regressionstest reproduziert den früheren Überlauf vor der Korrektur.
- Schrift- und Größenänderungen sind ausschließlich auf die Hauptapp begrenzt. Dashboard, KC Theke und KC Wurf erhalten keine neue Skalierung. Die gespeicherte persönliche Prozentwahl bleibt erhalten; „Standard wiederherstellen (100 %)“ stellt die neue Grunddarstellung ein.

## „Tablet-Speicher voll. Buchung wurde nicht übernommen.“

Diese Meldung wird bei einem fehlgeschlagenen lokalen Outbox-Schreibvorgang ausgelöst. Sie ist keine Diagnose des freien 128-GB-Gerätespeichers. Die bisherige Implementierung speichert vollständige Zustände in Club-Cache, laufender Übertragung und Nachfolger. Diese Kopien können die begrenzte localStorage-Quote erschöpfen. Das lässt sich mit einer künstlich begrenzten Origin-Quote reproduzieren; die tatsächliche Belegung des Nutzertablets konnte nicht ausgelesen werden.

- Verlustfreie lokale Kompression mit vendortem `lz-string` 1.5.0 (MIT, Lizenz unter `js/vendor/lz-string.LICENSE`). Große Club-Caches werden frühzeitig kompakt gespeichert; bei Platzmangel wird die Outbox ebenfalls komprimiert. Ein platzfüllender Club-Cache wird gegebenenfalls atomar durch seine inhaltlich identische kompakte Darstellung ersetzt.
- Es werden keine offenen Buchungen, Undo-Einträge, Archive, Belege oder Einstellungen gelöscht. Alte unkomprimierte Daten werden weiterhin gelesen. Der zusätzliche Speicheradapter betrifft nur die lokalen Cache-/Outbox-Zugriffe; WebRTC-Transport, Firebase-Nachrichten und Firestore-Fallback bleiben unverändert.
- Das markierte `KCZ1:`-Format enthält Originallänge und Prüfsumme. Ältere JSON-Leser können eine komprimierte Warteschlange nicht versehentlich als leere Warteschlange interpretieren. Die App verwendet nach dem Lesen wieder vollständig entpackte Zustände; Sicherungsdownloads enthalten weiter normale JSON-Daten.
- Nach einem endgültig fehlgeschlagenen Speicherversuch bleibt der bisherige Outbox-Eintrag erhalten, und die nicht gesicherte neue Buchung wird zurückgenommen. Ein tatsächlich vollständig gesperrter Speicher wird nicht fälschlich als erfolgreiche Buchung bestätigt.

## Tests und Grenzen

**Lokal: 40 von 40 gezielten Tests erfolgreich**, ohne übersprungene Tests, dazu ein erfolgreicher gezielter Ersatzschrift-Regressionstest; TV-Build und `git diff --check` ebenfalls erfolgreich.

- Neue Quota-Tests: volle Origin, verlustfreie Wiederherstellung einschließlich Unicode und Undo, Integritätsprüfung, gleichzeitige laufende Übertragung und Nachfolger, Neuladen, verlorene Bestätigung, erneuter Abgleich ohne Doppelbuchung, Offline-Spiel/Wurf/Getränk und Rückgängig nach Übertragung, endgültige Speichererschöpfung mit Rollback.
- Echter Chromium: 360×800, 844×390, 800×1280, 1280×800, 1366×768, 1600×960 und 2000×1200 bei jeweils 80/100/130/180 %. 16 Personen, umfangreicher Strafenkatalog und zehn Getränke; Anwesenheit, Sitzordnung, Strafentabelle, Getränke, Lotterie, Einstellungen, Börse, 1000 in 9, Poker, Ansagen und Hausnummern. Geprüft werden seitliche Überläufe, überlagerte Zähler, abgeschnittene Inhalte, Touchziele, Grundgrößen, Tabellenmodus und acht Dialogtypen.
- Bestehende Browser-/Einstellungstests sowie Sitzordnungs-, Outbox-, Statistik-, Dashboard- und Buchungsregression werden erneut ausgeführt. TV-Build, Service-Worker-Assets und gemeinsame Versionsquelle sind auf V375 aktualisiert. Der vollständige GitHub-Actions-Lauf wird vor dem Merge abgewartet.
- Die nativen 2000×1200 Pixel des [Lenovo-Displays](https://psref.lenovo.com/Product/Lenovo_Tablets/Tab_P11_2nd_Gen) sind nicht automatisch seine CSS-Viewport-Größe. Deshalb werden sowohl große Desktop-Flächen als auch typische Tablet-Flächen geprüft, ohne daraus den aktuellen Android-Modus abzuleiten.

**Nicht durchführbar:** Test auf dem physischen Lenovo, ursprüngliche Android-Anzeigedichte vor dem Zweitbildschirm-Versuch, echte PWA-Installation/PC-Modus und reale WLAN-Latenz. Diese Punkte werden durch die Browser-Fenstergrößen- und Speicherquotentests nicht als bestanden behauptet.
