# KC Wurfstation

## Wurfgerät koppeln

1. In der Hauptapp den Club öffnen und unter **Verwaltung → Wurfstation** mit dem Spielleitungskonto anmelden.
2. **Wurfgerät verbinden** wählen und den QR-Code auf dem Handy oder Tablet scannen. Auf der Seite `wurfstation.html` den Gerätenamen eingeben und **Kopplung anfragen** drücken.
3. Am Tablet den Gerätenamen prüfen und **Gerät freigeben** drücken. Die Wurfstation kann über das Browsermenü zum Startbildschirm hinzugefügt werden. Ihr Gerät und das Thekengerät haben jeweils eine eigene Freigabe.
4. Die Hauptapp mit geöffnetem Club und Spielleitungsanmeldung laufen lassen. Die Station zeigt nach der Übernahme durch Firebase den bestätigten Wurf und den aktuellen Zug. Die Hauptapp kann parallel Wurfaufträge buchen.

Bei Tor zuerst die Positionen der gefallenen Kegel auswählen. Bei Tor, Darts und Tannenbaum bucht ein Tipp auf einen Namen des Teams am Zug. Bei frei wählbarem Kranz zuerst den Spielwert wählen. Bei Lotterie und Hausnummer vor dem Wurf eine freie Spalte oder Stelle wählen.

Bei einer gleichzeitigen Eingabe übernimmt Firebase genau einen Wurf für den Zug. Die andere Eingabe erhält eine Ablehnung und den aktuellen Stand. Bei unterbrochener Verbindung zeigt **Status prüfen / erneut senden** den Status zum ursprünglichen Auftrag. Rückgängig erfolgt in der Hauptapp.

## Bereitstellung

Die Firestore-Regeln aus diesem Stand müssen im Projekt `kegelclub-invaliden-schwadron` veröffentlicht sein, bevor sich das Wurfgerät koppeln lässt. Die Wurfstation verwendet dieselben Firebase-Anmeldeverfahren wie die [Getränkestation](getraenkestation.md). Nach der ersten Gerätefreigabe erfordern Schreibzugriffe auf den Club ein Spielleitungskonto.

```sh
npm ci
npm run test:station-rules
npx --yes firebase-tools@14.12.0 deploy --only firestore:rules --project kegelclub-invaliden-schwadron
```
