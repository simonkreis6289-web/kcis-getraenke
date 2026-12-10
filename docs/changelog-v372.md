# V372 – Spielüberschriften, Kegel-Börse und 1000 in 9 Würfen

Der vorhandene Kopf mit Spielname und Stoppuhr bleibt erhalten. Ein gemeinsamer Präsentationshelfer entfernt ausschließlich redundante Spielnamen innerhalb der Spieltafeln in Hauptapp und Dashboard; Zwischenüberschriften, Rundeninformationen, Teamnamen und Ergebnisse bleiben erhalten.

Kegel-Börse verwendet in beiden Oberflächen die gespeicherte zyklische Wurfreihenfolge und die vorhandene KCPlayerRows-Animation. Die bisherige eigene Börsen-Zeilenanimation entfällt. Die zweispaltige Tabelle zeigt Name, Kapital und darunter die absolute Abweichung vom Startkapital. Ein einheitlicher linker Farbrand, eingerückte Namen und das vorhandene Startfähnchen ersetzen Kapitalbalken und überflüssige Spalten. Der Dashboard-Einsatz steht groß über Tabelle und Chart.

Der Chart liest ausschließlich das bereits persistierte Spieljournal. Ein neuer Wurf erweitert die gemeinsame Zeitachse um einen Punkt je Spieler; die übrigen Kapitalstände werden fortgeschrieben. Identische Synchronisationsereignisse erzeugen keine zusätzlichen Punkte. Undo, Reset und korrigierte oder neu geladene Journale werden aus denselben Daten rekonstruiert. Ein zusätzlicher persistierter Kapitalverlauf wäre redundant und würde vorhandene Buchungsschemata unnötig verändern.

SVG-Linien und Avatar-Knoten bleiben bei Updates bestehen. Die Projektion erweitert bei normalen Würfen nur den vorhandenen Datenbestand; Achsen und Koordinaten werden bei Bedarf neu skaliert. Individuelle Linienmuster ergänzen die bestehenden Spielerfarben. Bei ähnlichen Kapitalständen werden die Avatar-Endmarkierungen mit Verbindungslinien auseinandergeschoben. Reduzierte Animationen werden berücksichtigt. Es gibt keine zusätzlichen Firebase-Zugriffe oder Buchungen.

1000 in 9 Würfen nutzt die vorhandene volle Tabellenhöhe, Spielerfarben, Startmarkierung und Zeilenbewegung. Die aktuelle Runde zeigt die Richtung groß mit Pfeil und Text, dazu die drei tatsächlichen Spielziffern einschließlich Gosse/Durchgeworfen/Kranz. Bei freier Wahl erscheinen alle eindeutigen Zahlenkombinationen; führende Nullen bleiben sichtbar. Die Auswahl und Buchung bleiben bei der Hauptapp beziehungsweise der bestehenden Wurfstation.

V371-Direktverbindung, Firestore-Fallback und Tablet-Warteschlange bleiben unverändert. KC Theke, sämtliche Regeln, Würfe, Verliererwertungen, Strafen, Deckel, OnTop und Statistiken bleiben unverändert.

Automatisierte Prüfungen: neue Präsentations- und Verlaufstests, bestehende Spiel-/Buchungs-/Sync-Tests, kompletter GitHub-Regressionslauf, Firestore-Regeltests und reproduzierbarer TV-Kompatibilitätsbuild. Die reine Browser-Prüfseite liegt unter `tests/fixtures/v372-dashboard.html` und verwendet ausschließlich Beispieldaten ohne Firebase. Vor Ort bleiben Lesbarkeit, Bedienung und WLAN-Latenz auf den tatsächlich eingesetzten Geräten zu prüfen.
