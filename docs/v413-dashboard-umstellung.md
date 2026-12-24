# V413 · Zwischenbericht zur Dashboard-Umstellung

**Stand 24.12.2026 · Entwicklungsbranch, keine Produktionsfreigabe.** Bitte aktuell keine Regeln veröffentlichen. Der bereitgestellte Text der bisherigen Regeln stimmt bis auf den abschließenden Zeilenumbruch mit der gesicherten V412-Fassung überein. Die Anmeldeverfahren E-Mail/Passwort und Anonym sind laut Konsole aktiviert. Die Zuordnung beider Clubs ist angelegt. Vor der Umstellung die vollständige Dokument-ID lokal mit der UID der Spielleitung vergleichen und die veröffentlichten Regeln erneut abgleichen.

## Ausgangspunkt und Sicherung

- [V412 auf main, bfb4bc3185b179548418b4c187473c1feef76728](https://github.com/simonkreis6289-web/kcis-getraenke/commit/bfb4bc3185b179548418b4c187473c1feef76728)
- [Sicherungsbranch backup/v412-vor-dashboard-umbau](https://github.com/simonkreis6289-web/kcis-getraenke/tree/backup/v412-vor-dashboard-umbau) auf genau diesem Commit. Ein Tag ließ sich mit dem verfügbaren Git-Zugang nicht veröffentlichen. Die Sicherung enthält den Quellcode. Datenbank, produktive Regeln und Authentifizierung müssen separat gesichert werden.
- [Entwicklungsbranch dev/v413-dashboard-zugang](https://github.com/simonkreis6289-web/kcis-getraenke/tree/dev/v413-dashboard-zugang). Es gibt noch keinen Merge, keinen Freigabe-PR und keinen zugehörigen GitHub-Actions-Lauf. Die Versionsangabe V413 gilt für den Entwurf. Vor einem Merge ist main erneut abzugleichen.
- [V412 aus dem Repository](../firestore.rules) · [vollständiger Entwurf der Übergangsregeln](../firebase/transition.rules) · [vollständiger Entwurf der Zielregeln](../firebase/dashboard.rules). Die lokale Firebase-Konfiguration auf dem Branch verweist auf die Zielregeln. Kein Produktiv-Deployment aus diesem Branch starten.

## Was entwickelt wurde

1. Das Tablet bleibt führend. Die vorhandene WebRTC-Verbindung verwendet pro freigegebenem Browser eine eigene Signalisierung. Der Bildschirm meldet sich mit einer getrennten, anonymen Firebase-Identität an. Die Spielleitung bleibt bei ihrer vorhandenen Anmeldung. Es entstehen keine Mitgliedskonten.
2. Vereinsdashboards haben eine Freigabe pro Club und Browser. Die Spielleitung kann Geräte benennen, prüfen, ersetzen und widerrufen. Ersatz und Widerruf des bisherigen Geräts erfolgen in derselben Transaktion. Das alte Gerät muss dafür nicht erreichbar sein. Eine gelöschte Browseridentität erfordert eine neue Kopplung.
3. Das Dashboard sendet keine Buchungen. Der vorhandene Datenkanal transportiert die lokale Vorschau einschließlich ausstehender Buchungen. Bei der Bestätigung genügt für unveränderte Daten eine kurze Quittung. Bilder können nach Empfangsbestätigung wiederverwendet werden. Die Warteschlange des Tablets, die Cloud-Speicherung und die Konfliktprüfung bleiben aktiv. Eine abgelehnte Vorschau wird verworfen. Offene Vorgänge auf dem Tablet bleiben zum Abgleich erhalten.
4. Eine grüne Direktmeldung in der Verwaltung setzt einen geprüften lokalen ICE-Pfad, einen offenen Datenkanal und eine Antwort voraus. Bei einer bestätigten Direktverbindung ruht das parallele Live-Abonnement des Spielstands. Geräte-, Berechtigungs- und Signalisierungsdaten bleiben separat. Bei Kanalverlust wird der Live-Listener erneut verbunden. Bei ausbleibender erster Serverantwort folgen Ersatzabfragen. Sequenz und Revision schützen vor älteren Ständen. Ein offener lokaler Kanal kann trotz Internetausfall weiterlaufen. Bei blockiertem WLAN übernimmt Firebase, sofern Internet verfügbar ist.
5. Die Gerätefreigabe enthält keine IP, keinen WLAN-Namen und keine Routerbindung. Netzwerkereignisse, ICE-Status und fehlende Antworten lösen die erneute Pfadprüfung aus. Der Browser meldet einen WLAN-Wechsel nicht immer sofort. Eine noch funktionierende Verbindung bleibt bestehen. Für Erstkopplung, erneuten Start, Rechteprüfung und erneute Signalisierung ist Internet erforderlich. Ohne Internet können entfernte Geräte einen Widerruf erst nach erneuter Verbindung erfahren. Bereits angezeigte Inhalte können nicht zurückgeholt werden.
6. Unter Dashboard gibt es die Bereiche **Vereinsdashboards** und **Externe Zuschauer**. Die Verbindungsanzeige führt über den aufgeklappten Status zur Verwaltung. Die bisherigen Einstellungen und die Verbindungsmessung bleiben erreichbar. Das Logbuch hat den Filter **Dashboard und Zuschauer**. Geräteaktionen vor dem ersten Abend erscheinen im selben Logbuch unter „Geräte vor dem ersten Abend“. Schlüssel und Links gehören nicht ins Logbuch.
7. Pro bestätigtem Abend entsteht ein zufälliger Schlüssel. Beim ersten Einsatz ist der externe Zugriff ausgeschaltet. Der Schalter wird für den Folgeabend übernommen. Das erneute Erzeugen eines Links oder „Alle entfernen“ wechselt den Schlüssel und entwertet die bisherigen Anfragen und Freigaben. Der Ablaufzeitpunkt wird beibehalten. Veraltete Anfragedokumente bleiben gesperrt gespeichert. Es gibt keine automatische Löschung oder kostenpflichtige Bereinigung.
8. Der externe Zugang zeigt zunächst ausschließlich den Clubnamen und die Anfrage. Ein Name allein öffnet keine Daten. Der Browser darf pro Schlüssel und technischer Identität einmal anfragen. Der Schutz begrenzt Wiederholungen derselben Identität. Er ist keine globale Begrenzung bei massenhaft neu erzeugten Identitäten. Die Spielleitung bearbeitet die Warteschlange im Popup oder im Verwaltungsbereich. Die Anzeige wartet bei Eingaben und geöffneten Dialogen. Der Kontaktstatus unterscheidet verbunden und unterbrochen nach rund 65 Sekunden.
9. Externe Zuschauer erhalten über Firestore eine eigene, reduzierte Ansicht des aktuellen Spiels mit Anzeigenamen, Spielständen, Zeiten und Spielübersicht. Die Spielleitung veröffentlicht sie bei genehmigten Zugängen einmal pro bestätigtem Stand für alle Zuschauer gemeinsam. Keine Freigabe für den Club-Stammdatensatz, das Buchungsjournal, Archive, Kassen- und Verwaltungsdokumente oder WebRTC. Individuelle Spielzustände enthalten unterschiedliche Felder. Bei neuen Spielen und Änderungen am Datenmodell ist die Freigabe der tatsächlich übertragenen Felder erneut zu prüfen.
10. Als endgültigen Abschluss behandelt der Entwurf die bestätigte Archivierung **beider** Teile desselben Abends, Getränke und Strafen, unabhängig von der Reihenfolge. Der Getränkeabschluss vermerkt jetzt den Abendbeginn wie die Strafenabrechnung. Ein PDF ohne Abschluss, Spielwechsel, Pause und Neustart lösen kein Ende aus. Wer nur einen Teil abschließt, kann „Externen Zugriff ausschalten“ wählen. Spätestens zwölf Stunden ab dem gespeicherten Beginn verweigern die Regeln weitere Daten, auch über Mitternacht. Ein neuer Abend entwertet den alten Zugang. Die automatische Protokollierung erfolgt durch die verbundene Spielleitung, bei ausgeschaltetem Tablet erst beim nächsten Abgleich.
11. Service Worker, Cache, Versionsangaben und TV-Kompatibilitätsausgabe wurden aktualisiert. Die gemeinsam genutzte Spielaufstellung wird bei einem vollständigen Neuzeichnen zusammengefasst. KC Theke und KC Wurf behalten die bisherigen QR-Abläufe. KC Wurf benutzt für seine WebRTC-Signalisierung jetzt die Identität des gekoppelten Telefons.

## Warum Firebase vor dem Merge erforderlich ist

Die Repository-Regeln von V412 lassen öffentliche Lesezugriffe und unter bestimmten Bedingungen Schreibzugriffe ohne Spielleitungsanmeldung zu. Eine zusätzliche Abfrage im Browser könnte diese Rechte nicht aufheben. Die Zielregeln beschränken die Spielleitung auf ihre Clubs und erlauben allein der Spielleitung, neue Geräte und Anfragen freizugeben. Die bisherigen Synchronisationsbelege und die getrennten Befehlsrechte der Stationen bleiben bestehen.

| Zustand | Wirkung |
| --- | --- |
| V412 mit bisherigen Repository-Regeln | Alte Clients können weiterarbeiten. Es besteht kein gesicherter Zuschauerzugang. |
| V413 mit bisherigen Regeln | Der neue Zugangsbereich bleibt gesperrt. Die geschützte Clubauswahl kann scheitern. Diese Kombination darf nicht veröffentlicht werden. |
| V412 mit dem Übergangsentwurf | Die bisherigen Zugriffswege bleiben bestehen. Die eigene Clubzuordnung der Spielleitung wird lesbar. Die alten öffentlichen Leserechte bleiben ein Risiko. |
| V413 mit Zielregeln | Spielleitung braucht den vorhandenen Anspruch kcOperator und eine Clubzuordnung. Geräte und Zuschauer benötigen die anonyme Anmeldung. |
| V412 mit Zielregeln | Das alte freie Dashboard und die ungeschützte Clubsuche sind absichtlich gesperrt. Auch die alte Wurf-Signalisierung kann scheitern. Ein unterbrechungsfreier Mischbetrieb ist nicht zugesichert. |

**Empfehlung** ist ein vereinbartes Wartungsfenster außerhalb eines Kegelabends. V412 kann bis zum geschützten Wechsel mit der bisherigen Konfiguration laufen. Ein vorbereitender Zwischenmerge ist nicht vorgesehen. Die Übergangsfassung ist optional und darf keinesfalls strengere produktive Regeln lockern. Sie ist für den Vergleich im Emulator gedacht. Wenn neuere Regeln bereits live sind, müssen alle betroffenen Pfade einzeln abgeglichen und die vollständigen Entwürfe neu getestet werden.

### Firebase-Konsole und Sicherung

Die ersten vier Schritte dienen nur der Bestandsaufnahme. Sie können später erfolgen. Keine Passwörter, Kontoschlüssel, Zugangstoken oder Buchungsdaten übermitteln.

1. In der [Firebase-Konsole](https://console.firebase.google.com/) das richtige Projekt wählen. Im Quellcode lautet die Projekt-ID `kegelclub-invaliden-schwadron`. Bei Abweichung anhalten.
2. **Build → Firestore Database → (default) → Regeln** öffnen. Den vollständigen veröffentlichten Text einschließlich Versionszeile und aller abschließenden Klammern lokal mit Datum und Projekt-ID speichern. Veröffentlichungszeit und Regelversion dokumentieren. Mit dem Entwurf vergleichen lassen. Nicht auf „Veröffentlichen“ drücken.
3. **Build → Authentication → Anmeldemethode** öffnen. Den Zustand von „Anonym“ und des vorhandenen Spielleitungsanbieters dokumentieren. Bei Identity Platform zusätzlich die automatische Löschung anonymer Konten kontrollieren. Sie kann dauerhafte Geräte nach 30 Tagen unbrauchbar machen. Keine Anbieter eigenmächtig deaktivieren.
4. Unter **Authentication → Nutzer** die UID der bestehenden Spielleitung lokal feststellen. In **Firestore Database → Daten → clubs** die exakten Dokument-IDs der zugehörigen Clubs ermitteln. Kein Anzeigename, kein Passwort. Eventuell schon vorhandene Einträge unter `screenOperators` samt Feldtypen und Inhalt privat sichern. Vorhandene Datensicherung und Wiederherstellbarkeit kontrollieren. Eine kostenpflichtige Sicherungsfunktion ist nicht Teil dieser Umstellung.

### Geplanter Ablauf erst nach gesonderter ausdrücklicher Freigabe

1. Freigabe für den abgeglichenen Regelsatz, die Zuordnungen, gegebenenfalls den anonymen Anbieter und das Wartungsfenster dokumentieren. Ein vollständig gebauter V413-Kandidat muss vor dem Merge separat prüfbar sein. Falls dies nicht sichergestellt ist, hier stoppen und V412 unverändert weiterbetreiben.
2. Wenn „Anonym“ noch aus ist, in **Authentication → Anmeldemethode → Anbieter hinzufügen → Anonym** aktivieren und speichern. Die vorhandene E-Mail-Anmeldung bleibt unverändert. Eine aktivierte automatische Bereinigung vorab gesondert klären. Für dauerhafte Geräte darf die technische Identität nicht automatisch verschwinden. Kein Upgrade des Tarifs oder Wechsel zu Identity Platform erforderlich.
3. In **Firestore Database → Daten** die Sammlung `screenOperators` öffnen bzw. „Sammlung starten“ wählen. Für die Spielleitung die tatsächliche UID als Dokument-ID verwenden. Das Feld `clubs` mit Typ **Array** anlegen. Jeden zugewiesenen Club als eigenen **String** mit genau seiner Dokument-ID eintragen. Vorhandene Zuordnungen erhalten. Speichern und für weitere vorhandene Spielleitungen wiederholen. Keine Mitglieder eintragen. Für neue Clubs muss die zugehörige ID ebenfalls vorab zugewiesen sein. Der bereits verwendete Auth-Anspruch `kcOperator = true` wird weiterhin benötigt. Er ist kein neues Firestore-Feld. Fehlt er, anhalten und die bestehende Einrichtung der Spielleitung prüfen.
4. Alle Tablet-Buchungen synchronisieren, Cloudbestätigung und leere Warteschlange prüfen. Bei offenen Vorgängen eine Abgleichdatei sichern und anhalten. Die alte App, Dashboards und beide Stationen schließen. Keine Testbuchung mit produktiven Daten vornehmen.
5. Unter **Firestore Database → Regeln** den gesicherten Stand erneut vergleichen. Nur wenn er unverändert und die Freigabe erteilt ist, die vollständige abgestimmte Zielregeldatei als Ganzes einfügen, die Prüfung der Konsole abwarten und veröffentlichen. Bei einer Fehlermeldung abbrechen. Keine pauschale Öffnung von Regeln.
6. Die Ausbreitung der Regeln abwarten. Firebase nennt bis zu einer Minute für neue und bis zu zehn Minuten für bereits aktive Listener. Alte und neue Clients in getrennten Browserprofilen prüfen. V412 muss beim öffentlichen Zugriff abgewiesen werden. V413 muss die eigene Clubauswahl laden. Keine Prüfung mit produktiven Buchungen. Schreib- und Stationsabläufe mit isolierten Testdaten durchführen. Auch Ablauf, Widerruf, neue Signalisierung und Wiederverbindung nachweisen.
7. Erst nach überprüfter produktiver Einrichtung und bestätigter Kompatibilität main erneut prüfen, Änderungen einarbeiten, Tests erneut ausführen, PR und GitHub-Tests abwarten. Bei Fehlern nicht mergen. Nach erfolgreicher Freigabe und allen Prüfungen mergen und main samt Tests kontrollieren. Beim ersten Start nach dem Wechsel auf V413 auf allen Geräten achten. Die bestehende QR-Freigabe soll im selben Browser erhalten bleiben.

### Kosten und Lesezugriffe

Es sind keine neuen Cloud Functions, Server, TURN-Dienste, zusätzlichen Datenbanken oder kostenpflichtigen Dienste vorgesehen. Es wurden keine kostenpflichtigen Funktionen aktiviert. Ob der bestehende Tarif ohne Mehrkosten reicht, hängt von den tatsächlichen Zugriffen, dem Standort und der bisherigen Auslastung ab.

- Bei 30 simulierten Änderungen nach dem Verbindungsaufbau blieb der bisherige Spielstand-Listener 30-mal empfangsbereit. Im Direktmodus waren es 0 entsprechende Listenerzustellungen und 0 zusätzliche Spielstandsabfragen. Der Test zählt die aktiven Abonnements und simuliert Zustellungen. Er misst keine abgerechneten Firebase-Lesevorgänge.
- Statusmeldungen erfolgen im Normalbetrieb ungefähr alle 30 Sekunden, also etwa 120 Schreibvorgänge pro aktivem Anzeigegerät oder Zuschauer und Stunde. Zusätzlich fallen Anmelde-, Kopplungs-, Prüf-, Logbuch-, Signalisierungs- und Wiederverbindungszugriffe an. Die Anzeige auf dem Tablet liest Statusänderungen. Die Zuschaueransicht erzeugt bei zugelassenen Zuschauern zusätzliche Schreibvorgänge und pro verbundenem Zuschauer entsprechende Lesevorgänge. Auch unterbrochene, noch zugelassene Zuschauer können die Erstellung der Ansicht aufrechterhalten.
- Firestore kann abhängige Dokumentzugriffe aus Sicherheitsregeln berechnen. Verbindungsaufbau und Ausfallbetrieb haben deshalb einen eigenen Verbrauch. Historische technische Datensätze belegen Speicher. Die tatsächliche Rechnung und eine Nettoersparnis sind ohne Produktionsmessung offen.
- Quellen [Firestore-Abrechnung](https://firebase.google.com/docs/firestore/pricing), [anonyme Anmeldung](https://firebase.google.com/docs/auth/web/anonymous-auth), [Ausbreitung der Regeln](https://firebase.google.com/docs/firestore/security/get-started).

## Bedienung nach Freigabe

- **Laptop** im normalen Browser die Dashboard-Adresse öffnen. Als Geräteart „Laptop“ wählen, „Kopplungscode anzeigen“ drücken. Auf dem Tablet unter **Dashboard → Vereinsdashboards → Neues Vereinsdashboard hinzufügen** den zwölfstelligen Code innerhalb von fünf Minuten und einen Namen eingeben, dann „Dauerhaft koppeln“. Für den Fernseher über HDMI ist keine weitere Kopplung nötig.
- **Samsung-TV ohne Laptop** im eigenen TV-Browser dieselbe Adresse öffnen. „TV“ wählen, den eigenen Code auf dem Tablet mit einem eigenen Gerätenamen bestätigen. Der Kompatibilitätsmodus wird bei Bedarf automatisch geladen. Browserdaten und Website-Speicher erhalten. Bei fehlendem WebRTC läuft die Anzeige über Firebase.
- **WLAN wechseln** beide Geräte mit dem neuen Netz verbinden und die Hauptapp sowie das Dashboard öffnen. Die Kopplung bleibt browsergebunden. In der Geräteverwaltung zeigt „Prüfen“ den gewählten Weg und die gemessene Antwortzeit. Ein isoliertes Gästenetz kann die Direktverbindung verhindern.
- **Laptop ersetzen** auf dem neuen Laptop einen Code anzeigen. Beim alten Eintrag „Austauschen“ wählen, den neuen Code und den gewünschten Namen eintragen und bestätigen. Bei Verlust ohne Ersatz sofort „Widerrufen“ wählen. Andere Freigaben bleiben erhalten.
- **Zuschauer** nach dem Start des Abends unter **Dashboard → Externe Zuschauer** den Zugriff einschalten. Link kopieren oder WhatsApp öffnen und selbst den Empfänger wählen. Jede neue Anfrage prüfen. „Entfernen“ beendet einen Zugang. „Alle entfernen“ oder ein neuer Link beendet sämtliche bisherigen Freigaben und offenen Anfragen. „Externen Zugriff ausschalten“ sperrt den Zugang. Dauerhafte Vereinsgeräte bleiben gekoppelt.

## Rückweg

1. Bei Problemen vor der Veröffentlichung V412 weiterverwenden. Solange keine Firebase-Änderung erfolgt ist, muss nichts zurückgesetzt werden.
2. Nach einer Regeländerung die Nutzung pausieren. Offene lokale Buchungen sichern, keine Browserdaten löschen und keine Buchungen doppelt eingeben. Die zuvor gesicherte **tatsächlich veröffentlichte** Regelfassung unter **Firestore Database → Regeln** vollständig wieder einsetzen, veröffentlichen, Ausbreitung abwarten und prüfen. Frühere öffentliche Rechte würden damit ebenfalls zurückkehren. Externe Links vorher sperren und den Rückweg bewusst abstimmen.
3. Nur die genehmigten Konfigurationsänderungen zurücknehmen. Zuvor vorhandene Clubzuordnungen exakt wiederherstellen. Anonyme Anmeldung nur dann in den früheren Zustand versetzen, wenn dies mit KC Wurf und KC Theke geprüft ist. Keine anonymen Gerätebenutzer oder Clubdaten löschen.
4. Bei einer später notwendigen Code-Rückkehr vom dann aktuellen main einen eigenen Wiederherstellungsbranch erstellen. Den betreffenden Merge mit einem neuen Revert-Commit zurücknehmen. Die gesicherte V412-Fassung als Vergleich verwenden, spätere unabhängige Änderungen erhalten und mit neuer Cachekennung testen. Nach erfolgreichem PR und CI veröffentlichen. Kein Force-Push, kein Zurücksetzen der Git-Historie und kein Einspielen einer älteren Buchungsdatenbank.
5. Kontrollieren, dass die Spielleitung wieder anmelden kann, die Warteschlange stimmt und Archive, Mitglieder, Statistiken und Buchungen vollständig sind. Das Code-Backup stellt keine fehlenden Datenbankdokumente wieder her.

## Testprotokoll des Entwicklungsstands

Es wurden ausschließlich lokale Testdaten, In-Memory-Datenbanken und das isolierte Demo-Projekt `demo-kcis-station` eingesetzt. Keine produktive Buchung, kein Mitglied, kein Archiv und keine Statistik wurden im Rahmen dieser Arbeiten geändert, gelöscht oder zurückgesetzt. Ein Abgleich des produktiven Datenbestands wurde nicht durchgeführt.

| Prüfung | Beobachtung |
| --- | --- |
| Vollständiger lokaler Durchlauf | 1.444 Testfälle, davon 1.423 sofort bestanden, 11 zunächst fehlgeschlagen, 10 an den Emulator gebunden. Die Änderungen und gezielten Nachläufe sind unten aufgeschlüsselt. |
| Sieben Spieltests | Beim Versionswechsel des Firebase-Imports verwendeten laufende Tests noch die alte Erkennung des Imports. Mit aktualisierter Testumgebung bestanden Hausnummer tief, Sichern, Fuchsjagd, Tor, Lattenzaun, Blackjack und die Hausnummer-Reihenfolge. |
| Zwei Dashboard-Tests | Die Navigation prüft nun auch beide neuen Bereiche. Die isolierte Statusanzeige hat den Zugriffskontext erhalten. Beide Prüfungen bestanden. |
| Hausnummer im Browser | In der Summenspalte war die Schrift bei sieben Spielern vertikal abgeschnitten. Die Höhenanpassung wurde korrigiert. Die Prüfung mit 7 und 16 Spielern bestand anschließend. |
| Strafbuchungen | Der frühere Test verlangte ausschließlich bestätigte Meldungen. Die neue autorisierte Vorschau nutzt eine eigene Eingangsprüfung. Sie wurde vor der Quittung sichtbar und nach Bestätigung nicht wiederholt. |
| Firestore und Authentication | 18 bestandene Prüfungen über drei Teilaufrufe einschließlich der 10 im Gesamtlauf übersprungenen Emulatorfälle. Darin enthalten sind Wiederholungen für mehrere Regelsätze. Die Testzahlen dürfen nicht einfach addiert werden. |
| Browser | Chromium mit lokaler Authentifizierung, tatsächlichem SDK und Testdaten. Testanmeldung der Spielleitung, anonyme Geräte, Gastzugang, Weiterleitung mit gleichem Namen, Ablehnung, Neuladen, Warteschlange während eines offenen Eingabefensters, Kopplung von Laptop und TV, Widerruf, Linkwechsel und Abschaltung. Die Spielleitungsoberfläche wurde für diesen Ablauf in einer isolierten Testseite geladen. Die beiden Dashboard-Seiten wurden mit einem lokal eingebundenen Emulatorzugang geprüft. |
| Direkte Übertragung | 14 direkte Verbindungs- und Umschalttests einschließlich schneller Buchungen, geänderter privater Adressen, unterbrochener Verbindung, Wiederaufbau, fehlendem Internet, Widerruf und verspäteter Bestätigung. Im separaten WebRTC-Test liefen zwei echte Datenkanäle über Loopback mit 30 weiteren Aktualisierungen pro Gerät, anschließend Widerruf eines Geräts. |
| Tablet und Abschluss | Der Test mit der Buchungslogik bestätigt die lokale Vorschau vor dem Upload, die Speicherung eines Getränks und die Sperre erst nach beiden Archivierungen. Weitere Modelltests prüfen beide Reihenfolgen, getrennte Abende und den Zeitraum über Mitternacht. |
| Kompatibilität | Zwei unmittelbar aufeinanderfolgende TV-Builds erzeugten identische Dateien. Die Browserprüfung ohne WebRTC lief über Firebase. Die Tests der bestehenden Stationen prüfen insbesondere getrennte QR-Rechte, Buchungsbefehle und die Wurf-Signalisierung. |

Der vollständige Lauf wurde durch gezielte Nachläufe ergänzt. Ein einzelner vollständig grüner CI-Lauf des finalen Commits steht aus. Die Regelsatz-Matrix prüft die betreffenden Datenbankoperationen, nicht jede Bildschirmkombination zweier vollständiger App-Versionen. Die veröffentlichte Regelversion wurde nicht direkt aus der Konsole ausgelesen.

### Nachtrag zum Abgleich der bisherigen Regeln

Mit dem unveränderten Quellcode und den fünf ursprünglichen Firestore-Tests aus V412 wurden zwei getrennte Durchläufe im lokalen Demo-Projekt durchgeführt. Der übermittelte Regeltext bestand 5 von 5 Tests, der Übergangsentwurf ebenfalls 5 von 5. Die Tests umfassen KC Theke, Tablet-Speicherung, Dashboard-Signalisierung, Logbuch und KC Wurf. Diese Ergebnisse beziehen sich auf die bisherigen Funktionen. Beide Regelsätze erlauben weiterhin öffentliche Lesezugriffe. Der Übergangsentwurf allein sichert keine Zuschaueransicht ab.

Für die erste Kopplung über eine installierte Web-App die bestehende Dashboard-Verknüpfung verwenden und später immer mit demselben Browserprofil öffnen. Ein isoliertes Profil und ein gewöhnlicher Browser-Tab können getrennte Geräteidentitäten besitzen.

### Nachtrag vom 24.12.2026 zur Freigabeprüfung

Der erneute Lauf von `npm run test:station-rules` bestand 19 von 19 Prüfungen (13 + 3 + 3), ohne übersprungene Tests. Der zusätzliche Browsertest `tests/v413-tablet-browser.cjs` startet die vollständige Hauptapp in Chromium bei 1033 × 720 mit lokalen Emulatoren für Authentication und Firestore. Von drei künstlichen Clubs wurden nur die beiden zugewiesenen angezeigt. Ein Laptop wurde für Club A gekoppelt. Eine Zuschaueranfrage wurde zugelassen und der Zugriff anschließend entzogen. Beim Wechsel zu Club B fehlte der Laptop wie vorgesehen in der Geräteliste. Bei der Rückkehr zu A war die Kopplung erhalten. Die geprüfte Geräteansicht hatte keinen horizontalen Überlauf. Der Service Worker war in diesem Test deaktiviert.

Ein separater lokaler Browservergleich mit künstlichen Daten ergab für die normale Dashboard-Adresse folgende Ergebnisse.

| Regeln | Dashboard V412 | Dashboard V413 |
| --- | --- | --- |
| Übermittelte bisherige Regeln | Daten sichtbar | Zugang gesperrt |
| Übergangsentwurf | Daten sichtbar | Zugang gesperrt |
| Zielregeln | Zugriff verweigert | Kopplung angeboten |

Deshalb den Übergangsentwurf überspringen. Erst nach Freigabe in einer gemeinsamen Betriebspause beider Clubs direkt auf die Zielregeln wechseln. Die bereits erledigten Schritte zur Anmeldung und Zuordnung nur kontrollieren. Für den produktiven Abgleich ausschließlich lesende Prüfungen verwenden. Keine automatische Synchronisierung einer Testinstallation mit dem echten Projekt zulassen. Bei Abweichungen vor dem Merge den Rückweg nutzen. Die Emulatorergebnisse ersetzen weder die Prüfung der veröffentlichten Regeln noch reale Gerätetests.

### Reproduzierbarkeit

1. Auf dem Entwicklungsbranch mit `npm ci` die Abhängigkeiten installieren. Chromium, Java und eine lokale Firebase-Emulatorumgebung bereitstellen. Für Browserprüfungen `CHROMIUM_PATH` auf die ausführbare Browserdatei und `PLAYWRIGHT_MODULE` auf `playwright` setzen.
2. `npm run build:tv` ausführen und die erzeugten Dateien mit dem Branch vergleichen. `node --test --test-concurrency=5 tests/*.cjs` führt die Testsuite aus. Die Datenbanktests benötigen zusätzlich Schritt 3.
3. `npm run test:station-rules` startet Firestore und Authentication mit dem Demo-Projekt und führt die Regel- und Browserprüfungen aus. Für den Browsertest muss Chromium verfügbar sein. Keine produktiven Zugangsdaten setzen.
4. Für den optionalen Loopback-Test kann `werift@0.29.4` in einem separaten Testverzeichnis installiert werden. `NODE_PATH` auf dessen `node_modules` setzen und `KC_RTC_LOOPBACK=1 node --test tests/v413-loopback.cjs` ausführen. Die Freigabe von 127.0.0.1 gilt nur in einer privaten Kopie des Codes im Testprozess. Sie ist im Anwendungsbundle ausgeschlossen. Der Test verwendet lokale Signalisierung. Der Chromium-Runner selbst hatte keine WLAN-Schnittstelle und nutzte den Firebase-Ersatzweg.

### Noch ausstehende Praxisprüfung

- Lenovo-Tablet im Tablet-Modus bei 1033 dp und 100 Prozent, reale Touch-Bedienung und kritische Wurfdialoge. Ein simuliertes Browserfenster ersetzt diese Prüfung nicht.
- Laptop und Samsung-Browser separat und gemeinsam, HDMI, vollständiger Browser- und Geräteneustart, Erhalt der Identität nach PWA-Update, tatsächlicher TV-Speicher und alte Browser-Engine.
- Heim-WLAN, Kegelbahn mit anderem Router und IP-Bereich, Wechsel im laufenden Spiel, Mobil-Hotspot, gesperrte Gerätekommunikation, Ausfall und Rückkehr des Internets. Dabei einen unbestätigten Vorgang, Widerruf, Wiederverbindung, Laufzeit und Animationen kontrollieren.
- Echte Smartphones mit KC Wurf und KC Theke sowie ein externer Browser über Mobilfunk mit isolierten Daten. Anzeige der freigegebenen Felder je Spiel vor der Freigabe abschließend prüfen. Keinen Test mit echten Buchungen durchführen.
- Reale Abrechnung, produktive Authentifizierung, vorhandene Clubzuordnungen und der abschließende Vergleich mit den gesicherten produktiven Regeln.
