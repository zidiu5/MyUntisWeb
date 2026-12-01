# MyUntis Web

MyUntis Web ist ein moderner WebUntis-Client (React, TypeScript, Vite, Tailwind CSS & Express) für den Schulalltag – entwickelt für Desktop und Smartphone.

## Funktionen

- **Stundenplan**: Tages-, Wochen- und Monatsansicht mit Farbkodierung pro Fach, Vertretungs-/Entfall-/Prüfungsmarkierungen und Detailansicht pro Stunde.
- **Aufgaben**: Übersicht nach Fälligkeit (Heute, Morgen, Woche, Alle) mit lokal gespeicherten Erledigt-Markierungen.
- **Noten & Fehlstunden**: Realwert & Zeugnisschnitt, Notensimulator (`8+`, `8-`, `7/8`), Ziel-Rechner, Notenverteilungs-Diagramm und Fehlstundenübersicht.
- **Prüfungen & Klassenbuch**: Anstehende und vergangene Prüfungen sowie persönliche und klassenbezogene Einträge.
- **Mensa & Schwarzes Brett**: Wöchentlicher Mensaplan (Standard & Vegetarisch inkl. Allergenlegende) sowie Klassen-Pinnwand.
- **Einstellungen**: Dark Mode, benutzerdefinierte Fachfarben, Multi-Konto-Verwaltung und Demo-Modus.

## Entwicklung & Start

```bash
npm install
npm run dev
```

Öffne anschließend `http://localhost:3000` im Browser (nicht `0.0.0.0:3000`, da Windows diese Adresse im Browser blockiert).

Für einen Produktions-Build:

```bash
npm run build
npm start
```