# V394 – Der Tresor auf dem Dashboard

- Das aktuell werfende Team erhält oben einen großen Tresor mit Stahltür, Zahlenrad und nächster gesuchter Zahl. Geöffnete Tresore zeigen eine aufgeschwenkte Tür und Gold im Inneren.
- Spieler, Code, Trefferfortschritt und Wurfanzahl bleiben sichtbar. Geöffnete Zahlen sind grün, die nächste Zahl goldfarben. Treffer und Joker verwenden weiterhin die bestehenden Animationen; reduzierte Bewegung wird berücksichtigt.
- Alle weiteren Teams stehen unter dem aktiven Team in einem an die verfügbare Fläche angepassten Raster. Ihre gespeicherte Reihenfolge bleibt unverändert. Nach Spielende steht das Siegerteam oben und die übrigen Teams folgen nach Platzierung und Fortschritt.
- Der Renderer verändert keine Teamreihenfolge und keinen Spielzustand. Die Darstellung in der Haupt-App, Spielregeln, Buchungen, Synchronisierung und die beiden Stationen bleiben unverändert. Nur das Dashboard erhält V394; die App bleibt bei V393.

## Prüfung

Reale Start-, Wurf-, Rückgängig- und Abschlusskommandos prüfen das aktive Team, Codefortschritt, Sieger, Startfähnchen und unveränderte gespeicherte Daten. Browserprüfungen decken vier TV-Flächen, zwei bis acht Paarteams, sechzehn Einzelteams auf großer Fläche und ein- bis neunstellige Codes ab. Lange Namen bleiben innerhalb der Karten. Die vorhandenen TV-Prüfungen für die anderen Erweiterungsspiele, Poker und Pfälzerspiel laufen zusätzlich. Der Samsung-kompatible Build wird neu erzeugt und geprüft. Vorschauen liegen im CI-Artefakt.
