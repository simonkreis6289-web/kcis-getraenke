# V409 – Große Spiele-Pop-ups auf dem Lenovo-Tablet (18.12.2026)

## Ursache und Änderung
Der gemeinsame freie Kranzwert-Dialog aus `kranz-ui.js` war auf 420 px und
64 px hohe Zahlentasten begrenzt. Ältere individuelle Auswahldialoge haben
teilweise eigene kleine Breiten und Schriftgrößen. Einige bereits größere
Telefon-Tastenfelder benötigen viel Höhe für 0, Gosse und Kranz in getrennten
Zeilen.

Die neue, ausschließlich in der Haupt-App eingebundene
`css/game-dialog-readability.css` vereinheitlicht die Maße:
- Freier Kranzwert: 720 px Breite, 32 px Überschrift, 36 px Ziffern,
  86 px Zahlentasten, 64 px Abbrechen bei 1033 × 690 und 100 %.
- Normalisierte Wurfeingaben: bis 860 px, 44 px Ziffern; bei breitem
  Bildschirm eine gemeinsame letzte Zeile für 0, Gosse und Kranz.
- Spieler-/Partner-/Verliererauswahl: bis 860 px, größere Namen, Karten und
  Aktionen; lange Listen bleiben scrollbar.
- Andere Spiel-Eingabe-/Korrekturdialoge: bis 720 px, 22 px Text,
  mindestens 64 px hohe Eingabefelder und Aktionen.
- Weniger vertikaler Platz oder kleine Fenster: angepasste Maße,
  vertikales Scrollen bei Bedarf, kein horizontaler Scrollzwang.
- Die Werte und Buchungswege, die globale Skalierung, TV- und
  Stationsdarstellung bleiben unverändert. Browser-eigene Bestätigungs-
  und Warnfenster behalten ihre native Darstellung.

## Inventar
- Alle 32 Spiele mit frei wählbarem Kranz über `KCKranzUI`, einschließlich
  Sechs-Tage-Rennen, Glücksspirale, Lattenzaun, Ansagen und Tausend.
- Hohe/Tiefe Hausnummer: dynamischer `haus-throw-modal`.
- Tannenbaum, Darts, Lotterie, Tiberius: Wurf-Pop-ups; außerdem +-×÷
  Kästchenkorrektur; Tannenbaum/7er separate alte Kranzzahl-Auswahlen.
- Tannenbaum/Darts/Tiberius Spieler-/Trefferauswahl; Darts Startstand,
  Tannenbaum Zahl wieder hinzufügen.
- Partnerwahl Sechs-Tage-Rennen und Glücksspirale, allgemeine
  Kranzwerfer-/Wurfkauf-/Verlierer-/Teamverlust-Auswahl.
- Startspieler-/Münzwurf-/Zufallsspiel-Pop-ups und alle statischen oder
  dynamischen Spielregel-Dialoge. Die bereits großen gemeinsamen
  Startprüfung und Werferkarte behalten das Design aus V391/V390.
- Spiele mit direkt integrierter Wurfeingabe nutzen weiterhin ihre
  bestehenden Spielseiten; kein Umbau der integrierten Steuerung.

## Prüfungen
`tests/v409-game-dialogs.cjs` prüft die tatsächliche Spielaktion im
Sechs-Tage-Rennen (Abbrechen, freie 12, genau eine Buchung) mit
simuliertem Backend, alle 32 Varianten des gemeinsamen Kranzdialogs,
die statischen Spiel-Popups mit aufgefüllten Beispiel-Listen sowie
den produktiven Tastenfeld-Generator bei 1033 × 690, 1033 × 540
und 390 × 780. Die Breite, Zahlen-Schriftgröße, Touch-Ziele,
Erreichbarkeit der letzten Aktion und horizontale Überläufe werden
automatisiert geprüft. Screenshots werden im Browser-Testjob gespeichert.
V390/V391 prüfen die bereits großen gemeinsamen Werfer-/Startdialoge;
V404 und V408 sichern Anwesenheits-Popups und Ansagen ab.

Neue Release- und Service-Worker-Version: V409 für Haupt-App;
Dashboard bleibt bei V408, da keine Dashboard-Änderungen.
Echter Lenovo-Touchtest sowie Aktualisierung der installierten PWA bleiben
vor Ort zu prüfen.
