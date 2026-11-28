# V336 – Schnellbuchungen, kompakte Strafentabelle und Buchungs-Toasts am TV

Basis: aktuelles `main`, V335 (`21e1b15`).

- Zwölf gleichmäßig verteilte Schnellbuttons in zwei Zeilen auf Tablet und Desktop. Neu: Klingel, Verlierer, Kugel bringen, Lustwurf und Schnapszahl. Auf schmalen Smartphones zusätzliche Zeilen statt einer abgeschnittenen Leiste.
- Das Menü wird über das Symbol ☰ im Kopf unmittelbar links neben den Notizen geöffnet.
- Die vorhandene Spielerauswahl und atomare Mehrfachbuchung werden für die neuen Einzelstrafen weiterverwendet. Schlüssel und Preise stammen aus dem gespeicherten Strafkatalog, auch bei individuell angelegten IDs. Mehrfachauswahl, Gastkegler, Anwesenheitsprüfung und Schutz gegen doppelte Bestätigung bleiben erhalten.
- Neues Verlierer-Popup: je 1./2./3. Verlierer beliebig viele ausgewählte anwesende Personen; eine Person kann einer Stufe zugeordnet sein und zwischen Stufen wechseln. Alle ausgewählten Verliererstrafen werden gemeinsam gebucht. Abbrechen bucht nichts.
- Gosse, 9er, Kranz, Durchgeworfen und die neuen Schnellbuchungs-Kategorien einschließlich aller drei Verliererstufen stehen links in der Strafentabelle. Dort entfallen ausschließlich die Plusknöpfe; Minus bleibt. Andere Strafen (z. B. Kugel fällt, Verhungern und Anschreiben) folgen rechts mit beiden Knöpfen. Kompakte Zweier-Zähler sparen Platz; bei vielen Spalten bleibt die Tabelle in der Hauptapp seitlich verschiebbar.
- Getrennte 9er-, Kranz- und Durchwurfspalten verwenden die bereits vom Club angelegten Kategorien. Bestehende Schlüssel, Preise und historische Buchungen werden nicht migriert oder neu verteilt.
- Klingel, Kugel bringen, Lustwurf, Schnapszahl und Verlierer ändern ausschließlich die Strafenzähler. Sie erzeugen keine physischen Würfe, Pins oder persönlichen Wurfstatistiken. Die bestehenden Schnellbuttons für tatsächliche Würfe behalten ihre getrennte Wurfstatistik und Strafempfänger.
- Gemeinsamer Buchungs-Toast für App und TV: vollständige Zählerzeile, freie Beträge, Extras, Gesamtbetrag, Avatar, Spielerfarbe sowie Auf-/Abwärtsanimation. Gleiche Darstellung mit größerer TV-Schrift, breiteren Geldfeldern und an die verfügbare Höhe angepassten Gruppen.
- Unter **Einstellungen → Dashboard → Wurfmeldungen und Toasts → Bestätigung der Strafbuchungen** sind die Anzeigedauern für Hauptapp und TV separat von 0 bis 60 Sekunden einstellbar; Standard jeweils 5 Sekunden, 0 = aus. Die Werte werden beim Club gespeichert und synchronisiert.
- TV-Toasts vergleichen ausschließlich bestätigte Firebase-Stände nach dem ersten geladenen Ausgangsstand. Wiederholte oder ältere Revisionen, Direktvorschauen und Neuladen erzeugen keine Doppelmeldungen. Clubwechsel räumt die Anzeige auf. Bestehende TV-Meldungen teilen sich den vorhandenen Toast-Stapel.
- Spielmechaniken, Buchungen aus Spielen, bestehende Jahres-/Abendstatistiken, Deckelung, OnTop und archivierte Abende bleiben erhalten.
- V336 in App, Dashboard, Cache und Asset-Adressen; Samsung-Kompatibilitätsfassung neu erzeugt.

## Prüfung

Neue `tests/v336-quick-penalties.cjs` prüft die tatsächlichen App-/Firebase-Controller: benutzerdefinierte Strafenschlüssel, Gastbuchungen, vier neue Einzelstrafen ohne Wurfstatistik, Minuskorrektur, Mehrfach-Verlierer aller Stufen, Abbruch, Stufenwechsel, Doppelklickschutz, ungültig gewordene Anwesenheit, getrennte physische Schnellwürfe, Einstellungsspeicherung und Reload. Die gemeinsamen Toasts werden auf Dauer, Farben, Avatar, volle Spalten, initiale/stale/doppelte Snapshots, Rückbuchung, Clubwechsel und Abschaltung geprüft.

Zusätzlich vollständige vorhandene Regression, Syntaxprüfung, TV-Build mit ES2018-Prüfung und GitHub-Prüfungen. Browserprüfung mit synthetischen Daten für Tablet/Desktop und TV bei 1280×720 und 1920×1080. Keine produktiven Testbuchungen und keine Migration vorhandener Daten. Reale Clubgeräte stehen nicht zur Bedienung zur Verfügung.
