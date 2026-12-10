# V371 – Dashboard bevorzugt WLAN-Direktverbindung

Das Dashboard beginnt den lokalen WebRTC-Verbindungsaufbau unabhängig vom ersten bestätigten Firestore-Abendstand. Ein Club aus der URL oder der zuletzt verwendete Club benötigt vorher keine Abfrage der Clubliste. Der erste vollständige Tablet-Anzeigestand kann die Anzeige direkt starten.

Die beiden Enden bestätigen ihre geprüfte lokale Route gegenseitig. Eine zu früh gesendete Bereitschaftsmeldung verursacht damit keine Wartezeit bis zur nächsten Zwei-Sekunden-Prüfung. Bei Abbrüchen einer bestehenden Verbindung startet sofort ein neuer Versuch; fehlgeschlagene Versuche haben einen begrenzten Rückzug. Unveränderte Spielerbilder werden nach bestätigtem Empfang pro Verbindung wiederverwendet, Änderungen und Löschungen bleiben sichtbar.

Jeder neue Anzeigestand wird direkt verarbeitet. Firestore wird parallel weiter gelesen, damit bei Verbindungsverlust der zuletzt bestätigte Stand sofort verfügbar ist. Cloud-Bestätigungen derselben direkt angezeigten Buchung lösen keine zusätzliche Darstellung oder Animation aus. Unabhängige neuere Firebase-Revisionen, Konflikte und Abendwechsel werden weiterhin berücksichtigt.

Das Tablet behält seine bestehende dauerhafte Buchungswarteschlange und speichert im Hintergrund nach Firebase. Das Dashboard schreibt keine Buchungen. KC Theke, ihre Anmeldung und ihre Buchungslogik bleiben unverändert. Die Wurfapp verwendet weiterhin ihr bestehendes Verbindungsverhalten.

Gezielte Regressionstests prüfen den Start ohne Cloud-Snapshot, die Bereitschaftsreihenfolge, Bildwiederverwendung, Verbindungsabbruch und Wiederverbindung, Firestore-Fallback und Konfliktschutz. Die Verbindungsprüfungen verwenden simulierte WebRTC-Kanäle; die tatsächliche Latenz am Laptop im Vereins-WLAN muss vor Ort geprüft werden. Der kompatible TV-Build wird aus denselben Quellen erstellt.
