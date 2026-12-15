# V395 – Tresor: sichtbare Wurfrückmeldung vor dem Teamwechsel

- Ein Treffer entriegelt die Zahl mit grünem Farbwechsel und einer Drehung des Schlossrads. Beim letzten Treffer schwenkt die Tresortür auf. Ein Fehlwurf färbt die gesuchte Zahl und das Zahlenrad rot und lässt die Tür kurz rütteln. Joker werden anhand des vorhandenen Wurfergebnisses als Treffer dargestellt.
- Das werfende Team bleibt während der vollständigen Animation und einer anschließenden Lesepause oben. Erst danach erscheint das nächste Team beziehungsweise das Endergebnis. Die vorhandenen Bewegungs- und Haltezeiten des Dashboards werden verwendet; standardmäßig 1,2 Sekunden Animation plus 1,5 Sekunden Pause (mindestens 0,7 Sekunden Lesepause).
- Schnell oder gemeinsam übertragene Würfe werden nacheinander angezeigt. Doppelte Synchronisierungen starten die Rückmeldung nicht erneut. Rückgängig, neue Spiele, Club-/Ansichtswechsel und verborgene Seiten räumen ausstehende Rückmeldungen auf. Neuladen spielt keine bereits vorhandenen Würfe ab.
- Die Warteschlange ist ausschließlich eine Anzeigeprojektion aus gespeicherten Wurfergebnissen. Spielstand, Wurfreihenfolge, Statistiken, Buchungen und Synchronisierung laufen unverändert weiter. Reduzierte Bewegung zeigt die farbige Rückmeldung mit Lesepause ohne Rütteln oder Drehen.
- Die wartenden Teams erhalten deutlich größere Spielernamen untereinander und größere Codezahlen. Bei mehreren Kartenreihen wird ihnen mehr Höhe zugeteilt; sehr schmale Bereiche behalten eine kompakte Darstellung.
- Nur das Dashboard erhält V395. Haupt-App V393, KC Theke und KC Wurf bleiben unverändert.

## Prüfung

Kontrollierte Uhren prüfen Animation plus nachfolgende Pause, Treffer, Fehlwurf, Joker, mehrere schnelle und gebündelte Würfe, doppelte Snapshots, Rückgängig, Scopewechsel, verborgene Seiten, reduzierte Bewegung und Spielabschluss. Der Browser prüft sichtbare Schlüsselbilder, die tatsächlich verzögerte Teamdarstellung, größere Schrift, Fehlwurf und Türöffnung. Die bestehenden Layoutprüfungen decken weiterhin schmale und große TV-Flächen, viele Teams und neunstellige Codes ab. Der Samsung-Build wird neu erstellt und die vollständige CI ausgeführt.
