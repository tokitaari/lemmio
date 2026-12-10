# Lemmio

Mathe üben für Klasse 8 bis Abitur: Algebra, Funktionen und Geometrie. Responsive Web-App im Browser, ohne Konten und ohne Tracking; der Fortschritt bleibt lokal im Browser.

Live: https://tokitaari.github.io/lemmio/

## Inhalte

Die App ist nach Bereich, Thema und Teilthema gegliedert. Die Klasse ist eine Eigenschaft des Themas (Badge und Filter auf der Startseite). Jedes Teilthema hat unter `/<bereich>/<thema>/<teilthema>` eine Erklärung als Kartenfolge, durchgerechnete Beispiele, die zugehörigen Formeln und eine Übung.

| Bereich | Thema (Klasse) | Teilthemen |
|---|---|---|
| Algebra | Terme und binomische Formeln (8) | Klammern ausmultiplizieren · Binomische Formeln · Faktorisieren |
| Algebra | Lineare Gleichungen (8) | Gleichungen umformen · Gleichungen mit Klammern · Sonderfälle |
| Funktionen | Lineare Funktionen (8) | Steigung und Graph · Funktionsgleichung aufstellen · Punktprobe und Nullstelle · Schnittpunkt zweier Geraden |
| Geometrie | Winkel und Dreiecke (7) | Winkel messen und zeichnen · Dreiecksarten und Winkelsumme · Dreiecke konstruieren · Besondere Konstruktionen |
| Geometrie | Vierecke und Flächen (8) | Parallelogramm · Dreieck · Raute · Trapez |

**Erklärung als Karten.** Je Karte ein kurzer Text, höchstens ein interaktives Element und meist eine Zwischenfrage; „Weiter“ bleibt gesperrt, bis die Frage gelöst ist oder die Lösung angezeigt wurde. Interaktive Elemente: Flächenmodell (Ausmultiplizieren, binomische Formeln, Faktorisieren), Waage und Umformungsschritte (Gleichungen) sowie Rechnungen Zeile für Zeile. Bei den Funktionen kommen Koordinatensystem-Elemente dazu: Regler für Steigung und y-Achsenabschnitt, Steigungsdreieck, ziehbare Punkte mit Wertetabelle, Wertetabelle zum Eintragen und zwei Geraden mit Schnittpunkt. In der Geometrie kommen maßstäbliche Figuren dazu: Regler für Maße (Figur und Formel mit eingesetzten Zahlen folgen), ziehbare Ecken im Gitter (Grundseite, Höhe und Fläche folgen live), Scherung eines Parallelogramms oder Dreiecks (die Fläche bleibt gleich) und Zerlegen bzw. Verdoppeln in Schritten (Parallelogramm zum Rechteck, Dreieck und Trapez zum Parallelogramm, Raute im Rechteck aus e und f). Bei Winkeln und Dreiecken sind es eine ziehbare Dreiecksecke mit Winkelsumme, ein Geodreieck mit drehbarem Schenkel, Ecken zum Abreißen und Anlegen (180°) und Konstruktionen Schritt für Schritt mit Lineal, Zirkel und Geodreieck. Alle Animationen laufen im Browser und beachten `prefers-reduced-motion`. Der Kartenstand wird je Teilthema gespeichert.

**Übung bei Termen.** Serien aus 10 Aufgaben. Die Antwort ist ein Term (`x^2+6x+9`, `x²+6x+9`, `9+6x+x^2` sind gleichwertig) und wird doppelt geprüft: auf algebraische Äquivalenz und auf die verlangte Form (z. B. „ausmultipliziert“). Die Rückmeldung zeigt beides getrennt als Chips „äquivalent“ und „Form ok“, danach folgt die Musterlösung.

**Übung bei Gleichungen.** Serien aus 10 Aufgaben, die Zeile für Zeile gelöst werden. Zu jeder neuen Zeile gibt man die Umformung an (`| + 3x`, `| : 2`, „Term umformen“, „⇄“); geprüft werden die Umformung und beide Seiten der neuen Zeile. Am Ende steht die Lösungsmenge (`L = {3}`, `L = { }`, `L = ℚ`). Gewertet wird nur das Ergebnis: Fehler in einer Zeile lassen sich beliebig oft korrigieren, eine falsche Lösungsmenge beendet die Aufgabe.

**Übung bei Funktionen.** Serien aus 10 Aufgaben mit Zahlen ohne Brüche. Je nach Teilthema wird die Gleichung `f(x) = mx + n` vom Graphen abgelesen und eingegeben, ein Graph durch zwei gesetzte oder gezogene Punkte gezeichnet (geprüft wird die Gerade, nicht die Wahl der Punkte), eine Funktionsgleichung aufgestellt, eine Punktprobe mit Rechnung gemacht oder eine Nullstelle `N(z|0)` bestimmt. Beim Schnittpunkt wechseln sich zwei Formen ab: den Schnittpunkt aus dem Graphen ablesen und `S(x|y)` eingeben, oder `f(x) = g(x)` Zeile für Zeile lösen (wie bei den Gleichungen), y ausrechnen und `S(x|y)` angeben. Parallele und identische Geraden werden mit den Tasten „kein Schnittpunkt“ und „unendlich viele“ beantwortet.

**Übung bei Geometrie.** Serien aus 10 Aufgaben mit festem Aufbau je Teilthema (vier bis fünf zur Fläche, eine zum Umfang, zwei rückwärts, zwei bis drei zum Zeichnen). Längen sind ganze Zahlen oder enden auf ,5 (Dezimalkomma, Eingabe auch mit Punkt); Ergebnisse haben höchstens zwei Nachkommastellen.

- *Fläche und Umfang:* Die Rechnung steht als Kette in einem Feld (`A = g · h : 2 = 6 · 4 : 2 = 12`): Formel, eingesetzt, ausgerechnet. Jedes Glied wird geprüft; die Einheit (cm oder cm²) wählt man danach, getippt wird sie nicht.
- *Rückwärts* (z. B. h aus A und g): erst die Formel mit den Zahlen einsetzen (`12 = 6 · h : 2`), dann die Gleichung Zeile für Zeile lösen (wie bei den Gleichungen), dann die Einheit wählen.
- *Zeichnen im Gitter* (ohne Achsen, 1 Kästchen = 1 cm): die Höhe einzeichnen (den Fußpunkt F auf der Geraden AB setzen, auch auf ihrer Verlängerung; danach h ablesen und A berechnen), eine Figur durch die vierte Ecke ergänzen und eine Figur mit vorgegebener Fläche zeichnen. Punkte setzt man per Tippen, Ziehen oder Tastatur („Punkt setzen“, dann Pfeiltasten). Geprüft werden die Art der Figur und die Fläche, die Lage nur dort, wo sie eindeutig ist. In der Musterlösung steht die eigene falsche Eingabe gestrichelt in Rot neben der Lösung.

**Übung bei Winkeln und Konstruktionen.** Serien aus 10 Aufgaben. Winkel sind ganze Grad, Längen ganz oder mit ,5 cm.

- *Winkel berechnen:* eine Rechenkette mit den Winkeln α bis δ (`γ = 180° − α − β = 180° − 50° − 60° = 70°`). Die Buchstaben gibt es als Tasten oder ausgeschrieben (`alpha`, `beta`, …), `°` ist optional.
- *Winkel messen und zeichnen:* Das Geodreieck wird auf dem Konstruktionsblatt angelegt; man tippt die Gradzahl ein oder trägt den zweiten Schenkel an.
- *Konstruieren:* Auf einem Blatt von 12 × 10 cm entstehen Dreiecke (SSS, SWS, WSW, gleichseitig, rechtwinklig) mit Lineal, Gerade, Zirkel und Geodreieck, danach benennt man die fehlenden Ecken. Mittelsenkrechte und Winkelhalbierende konstruiert man nur mit Zirkel und Gerade. Geprüft wird die fertige Figur; Lage und Drehsinn sind egal, Hilfslinien stören nicht.

Das Blatt rastet in Schritten von 0,5 cm und 1° ein und lässt sich mit Maus, Touch und Tastatur bedienen („Rückgängig“, „Alles löschen“). In der Musterlösung steht die Konstruktion mit der Schrittliste, die eigene falsche Eingabe gestrichelt in Rot.

Der Fortschritt je Teilthema (beantwortet, richtig, letzte Serie) steht in `localStorage`. Der Formelsatz unter `/formelsatz` ist nach Themen gegliedert.

## Design

Genau zwei Themes: hell und dunkel. Ohne gespeicherte Wahl folgt die App der Systemeinstellung. Der Schalter „Design: Hell / Dunkel“ in der Kopfzeile speichert die Wahl unter dem Schlüssel `lemmio:theme`. Ein kleines Inline-Skript in `index.html` setzt das Theme vor dem ersten Rendern, damit nichts aufblitzt. Details: [Theme-System](docs/architektur.md#theme-system).

## Entwicklung

Voraussetzung: Node.js 22 (siehe `.nvmrc`).

```bash
npm ci            # Abhängigkeiten installieren
npm run dev       # Dev-Server auf http://localhost:5173
npm run lint      # ESLint
npm test          # Vitest (einmalig)
npm run build     # Typprüfung + Produktions-Build nach dist/
npm run preview   # Build lokal ansehen
```

Im Dev-Server gibt es zusätzlich die Demo-Seiten `/dev/karten` (Beispielkarten für alle interaktiven Elemente), `/dev/koordinaten` (das Koordinatensystem mit ziehbaren und setzbaren Punkten), `/dev/figuren` (maßstäbliche Figuren, Winkelfiguren und das Gitter ohne Achsen) und `/dev/konstruktion` (das Konstruktionsbrett mit Prüfung). Sie sind nicht Teil des Builds.

### Dev-Container

Alles läuft in einem Container mit Node 22; `node_modules` liegt in einem Docker-Volume. Auf dem Host wird weder Node noch npm benötigt, nur Docker.

**Mit VS Code:** Ordner öffnen und „Reopen in Container“ wählen. Danach im Terminal `npm run dev` starten, die Seite ist unter http://localhost:5173 erreichbar.

**Ohne VS Code:**

```bash
scripts/dev.sh dev      # Container starten und Dev-Server auf http://localhost:5173
scripts/dev.sh check    # Lint, Tests und Build wie in der CI
scripts/dev.sh preview  # Produktions-Build auf http://localhost:4173
scripts/dev.sh shell    # Shell im Container
scripts/dev.sh rebuild  # Image mit der neuesten Node-22-Version neu bauen
scripts/dev.sh down     # stoppen
scripts/dev.sh reset    # stoppen und node_modules-Volume löschen
```

Liegt das Repo unter WSL2 auf einem Windows-Laufwerk (`/mnt/d/...`), schaltet das Skript das Polling für Dateiänderungen automatisch ein. Besser und schneller ist ein Klon im WSL-Dateisystem (z. B. `~/lemmio`). Ports lassen sich mit `DEV_PORT` und `PREVIEW_PORT` ändern.

## Projektaufbau

```text
index.html        Einstieg mit Inline-Skript für das Theme
src/catalog.ts    Struktur der App: Bereich → Thema → Teilthema (einzige Quelle)
src/math/         Mathe-Kern: Parser, Polynome, Prüfung, Aufgabengeneratoren (ohne React)
src/math/equations/  Mathe-Kern für Gleichungen: Umformungen, Zeilenprüfung, Lösungsmenge
src/math/functions/  Mathe-Kern für lineare Funktionen: Lesen, Prüfen, Analyse, Generatoren
src/math/geometry/   Mathe-Kern für Flächen und Umfang: Rechenketten, Einheiten, Polygon-Analyse, Generatoren
src/math/construction/  Mathe-Kern für Winkel und Konstruktionen: Gleitkomma-Geometrie, Winkelketten, Prüfungen, Generatoren
src/construction/ Konstruktionsbrett: reine Logik (Zustand, Fangpunkte, Werkzeuge, Geodreieck, Texte)
src/plane/        Koordinatensystem: reine Logik (Fenster, Gitter, Snapping, Texte)
src/shapes/       Figuren: reine Logik für Layout und Beschriftung maßstäblicher Figuren
src/cards/        Kartenfolgen: Datenmodell, Zustand, Speicher, Logik der interaktiven Elemente
src/motion/       Kleine Animationsschicht (Web Animations API, reduzierte Bewegung)
src/content/      Karten, Beispiele und Formelsatz je Teilthema
src/practice/     Übungsserien als reiner Zustand und Fortschritt in localStorage
src/theme/        Theme-System (hell/dunkel)
src/components/   React-Bausteine (Practice, EquationPractice, FunctionPractice, IntersectionPractice, GeometryPractice, ConstructionPractice, SkillPath, MathInput, ...)
src/components/plane/  Koordinatensystem als SVG-Komponente (`CoordinatePlane`)
src/components/shapes/  Figuren als SVG-Komponenten (`ShapeFigure`, `ShapeDrawing`, `AngleFigure`)
src/components/construction/  Konstruktionsblatt (`ConstructionBoard`, statisch: `ConstructionSheet`), Geodreieck und Lupe
src/components/cards/  Kartenfolge und interaktive Elemente (Flächenmodell, Waage, Geraden-, Figuren- und Winkel-Widgets, ...)
src/pages/        Seiten: Startseite, Teilthema, Formelsatz, nicht gefunden (dev/: Demos)
src/index.css     Design-Tokens beider Themes und alle Styles
```

Mehr dazu:

- [Architekturüberblick](docs/architektur.md)
- [Anleitung: neues Teilthema, neues Thema, neues Gleichungs-, Funktions-, Geometrie- oder Konstruktions-Teilthema hinzufügen](docs/neue-einheit.md)

## Stack

React, TypeScript, Vite, React Router, KaTeX (lokal gebündelt), Vitest (mit Testing Library), ESLint. Animationen ohne Bibliothek (Web Animations API).

## CI und Deployment

`.github/workflows/ci.yml` führt bei jedem Push und Pull Request Lint, Tests und Build aus. Pushes auf `main` werden zusätzlich auf GitHub Pages veröffentlicht (Basispfad `/<repo>/`). Direktlinks auf Unterseiten laufen über eine Kopie von `index.html` als `404.html`: Der Inhalt stimmt, der HTTP-Status ist dabei 404.

Einmalig im Repo einstellen: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Releases

Ein Release entspricht einer Lerneinheit (Iteration); die Versionsnummer zählt die Einheiten. „Einheit“ ist nur ein interner Begriff und erscheint nicht in der App. Änderungen stehen im [Changelog](CHANGELOG.md), die Release Notes je Version unter `docs/release-notes/`.

## Lizenz

Der Quellcode steht unter der [GNU General Public License v3.0 oder später](LICENSE) (`GPL-3.0-or-later`).

Die Lerninhalte (Erklärtexte, Karten, Zwischenfragen, Beispiele und Formelsatz-Einträge, also die Inhaltsdateien `src/content/ausmultiplizieren.ts`, `binomische-formeln.ts`, `faktorisieren.ts`, `gleichungen-*.ts`, `funktionen-*.ts`, `geometrie-*.ts`, `winkel-messen.ts`, `winkelsumme.ts`, `konstruktion.ts`, `besondere-konstruktionen.ts` und `formulas.ts`) stehen unter [Creative Commons Namensnennung – Weitergabe unter gleichen Bedingungen 4.0 International](LICENSE-CONTENT) (`CC-BY-SA-4.0`). Der Programmcode in diesen Dateien (Typen, Hilfsfunktionen) gehört zum Quellcode und steht unter der GPL.

## Datenschutz

Keine Konten, kein Backend, kein Tracking, keine Übertragung an Server. Gespeichert werden nur drei Einträge im Browser: `lemmio:progress` (Übungsfortschritt), `lemmio:cards` (Stand der Kartenfolgen) und `lemmio:theme` (gewähltes Design).
