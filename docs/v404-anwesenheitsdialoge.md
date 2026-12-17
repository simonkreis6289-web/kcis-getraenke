# V404 – Anwesenheitsdialoge (17.12.2026)

- Haupt-App: Anwesenheitsstatus und Ankunftszeit gezielt vergrößert; bisher begrenzte die allgemeine Modalregel die Breite auf 26 rem.
- Bei 1033 CSS-Pixeln und 100 % App-Skalierung: Dialogbreiten 740 bzw. 660 px, Überschriften 32 px, Statusbeschriftungen und Aktionsbuttons 23 px, Statussymbole 48 px, „Jetzt“-Checkbox 32 × 32 px.
- Flexible Breite und Höhe; auf schmalen Bildschirmen Statusoptionen untereinander, bei geringer Höhe vertikal scrollbar.
- Keine Änderung an Anwesenheits-/Buchungslogik, anderen Dialogen, globaler Skalierung oder Dashboard-Darstellung.
- Main-App-Release und Offline-Cache aktualisiert; TV-/Stationsrelease unverändert.
- Browser-Regression mit echter Dialogstruktur und bestehenden Öffnen-/Schließen-/Zeiteingabe-Handlern: 1033 × 690, 1033 × 1722, 844 × 390 und 390 × 844. Screenshots für visuelle Prüfung bei 1033 × 690; physischer Lenovo-Tablet-Test ausstehend.
