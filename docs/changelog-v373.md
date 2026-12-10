# V373 – Hauptapp auf Tablet und lokale Dashboard-Verbindung

## Befund zur kleinen Darstellung

Die Quellstände V360 (`1e2cb00`) und V372 (`2ca438a`) wurden verglichen, einschließlich aller von der Hauptapp geladenen CSS-Dateien, Viewport, REM-Basis, Zoom/Transform, Breakpoints und lokal gespeicherter Einstellungen. Ein zusätzlicher Browservergleich bei 1280 × 800 CSS-Pixeln ergibt in **beiden** Versionen:

| Messung | V360 | V372 |
| --- | --- | --- |
| HTML-Schriftgröße | 16 px | 16 px |
| Globaler CSS-Zoom | 1 | 1 |
| Globaler Transform | keiner | keiner |
| Schnellbuchung: Schrift / Mindesthöhe | 10,88 px / 42 px | 10,88 px / 42 px |
| Verwaltungsmenü: Schrift / Mindesthöhe | 12 px / 36 px | 12 px / 36 px |
| Statistikwert: Schrift | 19,2 px | 19,2 px |

Die belegten Lesbarkeitsmängel stammen insbesondere aus der seit V222 vorhandenen Regel `clamp(10px,.85vw,13px)` und den sehr kompakten Menü-/Touchgrößen. Eine seit den letzten Änderungen eingeführte globale Verkleinerung oder Übernahme einer Dashboard-Skalierung lässt sich nicht nachweisen. Eine vorhandene Anzeigegrößeneinstellung für die Hauptapp gab es nicht; Dashboard-Schrift-/Layoutwerte sind eigenständig.

**Der konkrete Auslöser des plötzlichen Größensprungs auf dem Lenovo ist nicht bestätigt.** Der Nutzer hat die installierte App bestätigt. Native Android-/Lenovo-Anzeigedichte, PC-Modus, Browser-/PWA-Zoom, tatsächliche Layout-Viewport-Breite und ein zuvor noch laufender älterer Stand konnten am Gerät nicht ausgelesen werden. Diese Punkte sind mögliche externe Einflüsse, keine festgestellte Fehlerursache. Deshalb wird kein automatischer Vergrößerungsfaktor anhand von Bildschirmauflösung, User-Agent oder Gerät eingebaut.

## Umsetzung

- Hauptapp-spezifische CSS-Datei mit lesbaren Standardgrößen, mindestens 44 CSS-Pixel großen wesentlichen Touchzielen, umbrechenden Kopfaktionen, Menüband und Wurftastatur. Die sechs Schnellbuchungsspalten bleiben bei ausreichender Breite erhalten.
- Bei Platzmangel werden breite Tabellen mit ihren vorhandenen Steuerelementen unter Beibehaltung der Spaltenbeschriftungen umgebrochen. Hausnummern behalten auf schmalen Flächen ihre drei beschrifteten Stellen. Keine Tabellen-/Buchungslogik wird ersetzt.
- Einstellungen → Darstellung: 80–180 %, Schritte von 5 %, Standard 100 %, Prozentanzeige, sofortige Übernahme und Zurücksetzen. Speicherung ausschließlich unter `kcis_main_display_percent_v1` im lokalen Browserprofil. Browser und installierte PWA desselben Profils können denselben lokalen Ursprungsspeicher teilen; andere Geräte und die anderen drei Anwendungen übernehmen den Wert nicht.
- Der optionale CSS-Zoom ist die ausdrücklich gewünschte manuelle Einstellung; bei 100 % beträgt er 1. Die korrigierten Standardgrößen funktionieren unabhängig davon. Die Umbrüche berücksichtigen die nach der Größenwahl verfügbare Breite; Dialoghöhen und angeheftete Tabellenköpfe berücksichtigen den Faktor ebenfalls. Browser-Pinch-Zoom wird nicht mehr durch die Viewport-Metadaten gesperrt.
- Neue Ressourcen im bestehenden Service-Worker-Cache, zentrale Versionsquelle und TV-Kompatibilitätsbuild aktualisiert.

## Ergänzender Auftrag: Laptop-Dashboard

Die in V371 eingeführte Direktverbindung verwendet bereits denselben WebRTC-Grundtransport wie KC Wurf und wartet bei bestehender Verbindung nicht auf Firestore. Ergänzt wurde die Routenerkennung für explizit private LAN-Adressen, deren Gegenstelle ein Browser als `prflx` (peer-reflexive) meldet. Bisher wurde dieser Fall pauschal verworfen. Öffentliche Adressen und Relay-Verbindungen bleiben ausgeschlossen. Diese Erweiterung ist nur im Dashboard-Modus aktiv; der KC-Wurf-Modus behält seine bisherige Prüfung. Firestore-Abgleich, Fallback und KC Theke sind unverändert.

Das erklärt einen konkret behandelten Browser-Kompatibilitätsfall, **belegt aber nicht die Ursache am ausgeschalteten Laptop**. Ein echter Laufzeittest auf den drei Geräten im gemeinsamen WLAN steht aus. Beim nächsten Test muss das Dashboard nach dem Verbindungsaufbau „Tablet direkt“ melden.

## Validierung und Grenzen

- Neue DOM-/Speichertests für Standard, sofortige Änderungen, Reset, Wiederherstellung, ungültige Werte, gesperrten lokalen Speicher und Anwendungstrennung.
- Echter Chromium mit befüllten Originalansichten: 360×800, 390×844, 844×390, 800×1280, 1280×800, 1366×768, 1920×1080 und 2000×1200; jeweils 80/100/180 %. Geprüft werden Einstellungen, Getränke-/Strafbuchung, Börse, 1000 in 9, Poker, Ansagen und beide Hausnummern (216 Kombinationen), dazu Dialoge, sichtbare Touchziele, Größenpersistenz und angeheftete Tabellenköpfe.
- Zusätzliche Transporttests für private peer-reflexive LAN-Adressen und Ablehnung öffentlicher Adressen; bestehende Direkt-/Fallback-, Wurfstations- und Buchungstests bleiben Bestandteil der Testsuite.
- Die bestehende Navigationserwartung berücksichtigt jetzt die zusätzliche Darstellungskarte; die Spielleitungsanmeldung bleibt die erste Karte.
- Native PWA-Installation auf Android, Lenovo-PC-Modus, Bildschirmdichte, Bildschirmtastatur und echte WLAN-Latenz sind nicht durch die Chromium-Fenstergrößentests abgedeckt. Die aktuelle Arbeitsumgebung liefert bei echtem WebRTC keine ICE-Kandidaten; ein geräteübergreifender Praxistest konnte hier nicht erfolgen. Einheiten-/Integrationstests ersetzen diese Geräteprüfung nicht.

Die endgültigen Ergebnisse der vollständigen Regression, Firestore-Regeltests und des reproduzierbaren TV-Builds sind im zugehörigen Pull Request/GitHub-Actions-Lauf dokumentiert.
