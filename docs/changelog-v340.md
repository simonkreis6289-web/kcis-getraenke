# V340 – Abschlussstatistik und Toast-Zeitsteuerung (Entwurf)
- Separater Bereich für laufenden Abend und Zeitraum mit dynamischer Auswahl.
- Abschlussarchiv erhält `statisticsSnapshot` (Schema 1, Abend-ID, Datum, Abschlusszeit, Status, Teilverfügbarkeit, Kategorien und Spielerzeilen mit IDs und verfügbaren Werten). Der bestehende Archivpfad und dessen Revisionsschutz bleiben erhalten.
- PDF enthält eine zusätzliche persönliche Wurfstatistik aus demselben Snapshot.
- Zeitraum-Dashboard nutzt die bestehende Abrechnungsansicht; große Matrizen werden seitenweise gezeigt.
- Strafbuchungs-Toasts laufen mit 12/17/17/42/12 Prozent und einer FIFO-Warteschlange.
- Neue Spieler erhalten eine Statistik-ID; ältere Daten ohne explizite ID nutzen einen Legacy-Schlüssel. Eine vollständige Migration bestehender Mitglieder sowie Tests auf echter Hardware/Firestore stehen noch aus.
