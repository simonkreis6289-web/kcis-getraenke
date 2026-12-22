# V412 – Lottokönig und KC Theke (22.12.2026)

- Die aktive Lottokönig-Spieleranzeige nutzt die gesamte Breite: links der große
  aktuelle Holzstand, rechts sechs Glückszahlen mit jeweils dem Abstand
  (Glückszahl minus aktueller Holzstand). Positive Zahlen zeigen fehlende Holz,
  null ist genau erreicht, negative Zahlen zeigen bereits zurückliegende Ziele.
  Die Treffer-/Fehlfarben und der nächste Zielring bleiben unverändert, auch die
  Zielmarken für die TV-Animationen. Die Angabe zum 49-Holz-Ziel bleibt erhalten.
- Auf schmalen Telefonen stehen die Kugeln in zwei Reihen, auf Tablet und TV
  nebeneinander. Keine Änderung der Spielregeln, Buchungen oder globalen Skalierung.
- KC-Theke-Buchungsmeldungen können in der Hauptapp und auf dem Dashboard jetzt
  separat aktiviert und zeitlich eingestellt werden (Dashboard-Einstellungen →
  Popups → KC Theke). Die bisherigen TV-Werte bleiben erhalten. Die App startet
  standardmäßig aktiviert mit 5 Sekunden, auch wenn TV-Meldungen deaktiviert waren.
  Beide verwenden die vorhandenen Verlaufsfarben; die App-Meldung erscheint
  unten rechts, sichtbar über Eingabedialogen, ohne Berührungen abzufangen.
  Bestehende Ereignis-ID-Deduplizierung, Positionierung, Seitenwechsel bei langen
  Buchungslisten und Synchronisierung bleiben erhalten.
- Versions- und Cache-URLs aktualisiert; TV-Kompatibilitätsbundle neu erzeugt.
- Tests: Treffer, Abstand 0, verpasste Ziele, Werferwechsel, Undo in beiden
  Renderern; tatsächliche Browser-Layouts bei 1033×690, 390×780, 1280×720 und
  1920×1080; Theke-Popup mit Einzelpositionen, Gesamtsumme, getrennten
  Aktivierungen, Anzeigedauer, Deduplizierung und Durchklickbarkeit. Die
  vorhandenen Tests für die Getränkestation prüfen weiterhin Buchung und
  Wiederholung nach Verbindungsverlust. Hardwareprüfung am Lenovo und Samsung
  bleibt offen.
