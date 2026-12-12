# V376 – Tablet als Maßstab für 100 %

## Befund und Auftrag

Das Lenovo TB350FU läuft im normalen Tablet-Modus. Der Nutzer hat die aktuelle Entwickleroption „Kleinste Breite“ mit **1033 dp** bestätigt; dieser Wert entspricht dem aus der früheren Unterhaltung bekannten Wert. Eine zusätzliche Dichteänderung beim Zweitbildschirm-Test ist damit nicht belegt. Die Android-Einstellung wird nicht geändert.

V375 vergrößerte einzelne CSS-Größen, ließ bei 100 % aber den globalen Layoutfaktor auf 1. Der Nutzer bestätigt weiterhin eine zu kleine Darstellung. V376 setzt deshalb eine explizite, gemeinsame Tablet-Grundgröße für die Hauptapp. Die exakte physische Darstellung vor dem Zweitbildschirm-Test kann ohne damalige Messung nicht rekonstruiert oder als identisch verifiziert werden.

## Änderung

- **100 % vergrößert die gesamte Hauptapp gegenüber V375 um 50 %.** Auch bestehende Größen in Pixeln, Abstände und Symbole werden erfasst. Es gibt keinen geräteabhängig erratenen Faktor.
- Der lokale Regler bleibt bei 80–180 %, bezogen auf diese neue Grundgröße. Beispiele: 80 % entspricht Faktor 1,2; 100 % Faktor 1,5; 130 % Faktor 1,95. Die gespeicherte Prozentwahl bleibt erhalten; „Standard wiederherstellen (100 %)“ stellt die neue Tablet-Grundgröße ein.
- Breakpoints, Tabellenumbruch, Dialogmaße und feste Tabellenköpfe verwenden den tatsächlich wirksamen Gesamtfaktor. Breite Strafentabellen brechen bei Platzmangel um, statt ihre Inhalte zu verkleinern.
- Die CSS-Voreinstellung verwendet dieselbe Grundgröße wie JavaScript. Der Druckmodus bleibt bei Faktor 1. Dashboard, KC Theke und KC Wurf erhalten keine neue Skalierung; ihre Versionskennungen und der reproduzierbare TV-Build werden auf den gemeinsamen Release gebracht.
- Die Geräte-Einstellung in der App beschreibt das Tablet als Referenz und die lokale Anpassung für andere Geräte.

## Prüfung

Die Ergebnisse der Regression und Browserprüfung stehen im zugehörigen Pull Request. Die Layoutprüfung enthält zusätzlich 1722×1033 und 1033×1722 als aus der bestätigten kleinsten Breite und dem Display-Seitenverhältnis abgeleitete Testflächen. Das sind Testfälle, keine am Tablet ausgelesenen Browser-Viewport-Messwerte.

Ein zusätzlicher Test prüft die gemeinsame Skalierung von Bedienelementen und Layoutmaßen bei 80/100/130/180 %, Zurücksetzen und gespeicherter Laptop-Anpassung. Der Browsertest prüft die tatsächliche gerenderte Größe in Desktop- und Mobile-Kontexten mit zum Tablet passender Dichte. Die bisherige Prüfung von zwölf Ansichten und acht Dialogtypen bleibt erhalten.

Ein physischer Praxistest auf dem Lenovo ist hier nicht möglich.
