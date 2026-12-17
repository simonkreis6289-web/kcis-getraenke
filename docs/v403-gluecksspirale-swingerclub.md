# V403 – Glücksspirale & Swinger Club

- Glücksspirale, TV: beleuchtete goldene Spiralbahn vom Start zum eingestellten Ziel. Nummerierte, farbige Teamsteine bewegen sich nach bestätigten Würfen zu ihrem tatsächlichen Punktestand. Bei Gleichstand werden die Steine getrennt dargestellt; Holz über dem Ziel bleibt im Teamstand sichtbar. Aktuelles Team, Werfer, letzter Wurf, Wurfpaar, Rundendetails und Ergebnis bleiben erkennbar. Kein Einfluss auf die Spielwertung.
- Glücksspirale, Haupt-App: größere Teamnamen, Punktestände, Wurf- und Detailtexte; keine globale Skalierungsänderung.
- Swinger Club: zusätzliche physische Wurfart `vorbei` in Haupt-App und KC Wurf. Ein regulärer Wurf mit 0 Holz, unverändertem Kegelbild und ohne Wurfstrafe (auch keine Durchgeworfen-/Gossenstatistik). Die bestehenden Optionen Durchgeworfen und Gosse sowie die Verliererwertung am Spielende bleiben unverändert. Undo und Synchronisierung nutzen denselben Spielstand/Pfad wie bisher.
- Swinger Club, TV: Kegelbahn mit aktuellem Kegelbild, bewegter Kugel pro neuem Wurf, laufender Teamwertung und persönlichen Gesamtpunkten. Einzelteam, Partnerwechsel, Rundenübersicht und Sieger/Verlierer sichtbar. Keine Animation bei wiederholtem Snapshot oder Rücknahme; kein eigener synchronisierter Animationszustand.
- TV-Animationen lokal, Spiral-Canvas zeitbasiert und bei unsichtbarem Tab pausiert; Rückbau beim Spielwechsel. TV-Kompatibilitätsbundle aktualisiert.

## Prüfnachweis
- `v403-spiral-swinger.cjs`: 3 Tests inkl. Browser bei 1920×1080, 1280×720 und Tablet 1033 CSS-Pixeln, 4 bzw. 8 Teams, Bewegung/Endposition und Wiederholungsfreiheit, neutrales Vorbeigeworfen sowie Wurfstation-Validierung.
- `v335-physical-throws.cjs`: neue Integration prüft echten App-Button, persistierten neutralen Wurf, Statistik, keine Strafänderung und Undo.
- Kompatibilitätsbuild und Syntaxprüfung erfolgreich; echte Lenovo-/Samsung-Hardware nicht verfügbar.

- Kompatibilitätsprüfung V233: Teamnummer optisch separat, bestehender Teamname unverändert; aktuelle Teamreihenfolge und geteilte Verliererränge bleiben erhalten.
