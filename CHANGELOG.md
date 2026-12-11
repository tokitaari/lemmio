# Changelog

Alle wichtigen Änderungen an Lemmio. Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/). Ein Release entspricht einer Lerneinheit; die Versionsnummer zählt die Einheiten.

## [0.0.5] – 2026-12-11

Einheit 5: Dreieckskonstruktionen und Winkel.

### Hinzugefügt

- Neues Thema „Winkel und Dreiecke“ (Klasse 7) im Bereich „Geometrie“ mit vier Teilthemen: Winkel messen und zeichnen, Dreiecksarten und Winkelsumme, Dreiecke konstruieren (SSS, SWS, WSW), besondere Konstruktionen (gleichseitiges und rechtwinkliges Dreieck, Mittelsenkrechte, Winkelhalbierende). Winkel in ganzen Grad, Längen ganz oder auf ,5.
- Neue interaktive Elemente in den Karten: Winkelsumme mit ziehbarer Ecke, Geodreieck mit drehbarem Schenkel und beiden Skalen, Ecken abreißen und an einer Geraden anlegen, Konstruktionen Schritt für Schritt mit Lineal, Zirkel und Geodreieck.
- Konstruktionsbrett auf Karopapier: Lineal, Gerade, Zirkel, Geodreieck und „Punkt benennen“, mit Fang- und Schnittpunkten, Rückgängig und Bedienung per Maus, Touch oder Tastatur samt Ansagen für Screenreader.
- Übung mit Serien aus 10 Aufgaben je Teilthema: Winkel als Rechenkette berechnen (`γ = 180° − α − β = 180° − 50° − 60° = 70°`), Winkel mit dem Geodreieck messen und antragen, Dreiecke, Mittelsenkrechten und Winkelhalbierende konstruieren. Geprüft wird die fertige Figur auf dem Raster (1°, 0,5 cm), Lage und Drehsinn sind egal. In der Musterlösung steht ein falscher eigener Versuch beim Zeichnen und Konstruieren gestrichelt neben der Lösung, dazu die Schritte.
- Formelsatz-Gruppen „Winkel“ und „Konstruktion“.
- Dokumentation: README, Architekturüberblick und Anleitung für neue Themen auf den Stand von Einheit 5 gebracht.

### Geändert

- Der Klassenfilter auf der Startseite bietet jetzt die Klassen 7 und 8. „Winkel und Dreiecke“ steht vor „Vierecke und Flächen“.

### Behoben

- Auswahlfragen in den Karten verraten die richtige Antwort nicht mehr durch ihre abweichende Darstellung, auch in älteren Themen.

### Technik

- Mathe-Kern `src/math/construction` ohne React-Abhängigkeit als fünftes Register; er rechnet in Gleitkomma mit kleiner Toleranz gegen Rundungsfehler. Winkel-Rechenketten mit α bis δ, Prüfungen für Winkel und Konstruktionen, Generatoren mit Musterlösung.
- Brett-Logik in `src/construction`, Komponenten `ConstructionBoard`, `ConstructionSheet` und `AngleFigure`. Vier neue Karten-Widgets (`angle-sum`, `protractor`, `tear-corners`, `construction-steps`).
- Markup `$geo: …$` auch für Winkelketten mit α bis δ und °.
- Demo-Seite `/dev/konstruktion` nur im Dev-Server und nicht im Build.

## [0.0.4] – 2026-12-01

Einheit 4: Geometrie – Vierecke und Flächen.

### Hinzugefügt

- Neuer Bereich „Geometrie“ mit dem Thema „Vierecke und Flächen“ (Klasse 8) und vier Teilthemen: Parallelogramm, Dreieck, Raute, Trapez. Längen sind ganze Zahlen oder enden auf ,5 (Dezimalkomma, Eingabe auch mit Punkt); Ergebnisse haben höchstens zwei Nachkommastellen.
- Maßstäbliche Figuren mit beschrifteten Seiten, Höhe (auch außerhalb der Figur, mit Verlängerung der Grundseite), rechtem Winkel und Diagonalen.
- Neue interaktive Elemente in den Karten: Regler für Maße (Figur und Formel mit eingesetzten Zahlen folgen), ziehbare Ecken im Gitter (Grundseite, Höhe und Fläche folgen live), Scherung eines Parallelogramms oder Dreiecks (die Fläche bleibt gleich) sowie Zerlegen und Verdoppeln in Schritten: Parallelogramm zum Rechteck, Dreieck und Trapez zum Parallelogramm, Raute im Rechteck aus e und f.
- Übung mit Serien aus 10 Aufgaben je Teilthema: Fläche und Umfang als Rechenkette in einem Feld (`A = g · h : 2 = 6 · 4 : 2 = 12`), jedes Glied wird geprüft; die Einheit (cm oder cm²) wird danach gewählt. Rückwärts (z. B. h aus A und g): erst die Formel mit Zahlen einsetzen, dann die Gleichung Zeile für Zeile lösen wie bei den Gleichungen, dann die Einheit wählen.
- Zeichenaufgaben im Gitter: Fußpunkt der Höhe setzen und danach die Fläche berechnen, die vierte Ecke einer Figur ergänzen, eine Ecke so setzen, dass die Figur eine vorgegebene Fläche hat. Bedienung per Tippen, Ziehen oder Tastatur („Punkt setzen“, Pfeiltasten). Geprüft werden Typ und Fläche der Figur, die Lage nur, wo sie eindeutig ist. In der Musterlösung steht die eigene Figur gestrichelt neben der Lösung.
- Formelsatz-Gruppen „Flächeninhalt“ und „Umfang“ für die vier Figuren.
- Dokumentation: README, Architekturüberblick und Anleitung für neue Themen auf den Stand von Einheit 4 gebracht.

### Geändert

- Die Fußzeile nennt jetzt drei Bereiche.
- Im Gitter stehen die Eckennamen außen an der Ecke statt oben rechts daneben und überdecken Seitenbeschriftungen nicht mehr.

### Technik

- Mathe-Kern für Geometrie (`src/math/geometry`) ohne React-Abhängigkeit als viertes Register: Formeln, Rechenkette mit Einheitenprüfung, Prüfung des Einsetzens, exakte Polygon-Analyse, Prüfung gezeichneter Figuren, Generatoren mit Musterlösung.
- Ausgabeoption `numbers: 'decimal'` für Dezimalkomma; die bisherigen Themen drucken unverändert Brüche.
- Figuren-Logik in `src/shapes`, Komponenten `ShapeFigure` und `GeometryGrid`; `CoordinatePlane` kann ohne Achsen und mit Polygonen zeichnen. Vier neue Karten-Widgets (`shape-sliders`, `shape-points`, `shear`, `decompose`).
- Markup `$geo: …$` für Größenketten und Gleichungen mit Dezimalzahlen in Kartentexten.
- Demo-Seiten `/dev/figuren` und `/dev/karten` nur im Dev-Server und nicht im Build.

## [0.0.3] – 2026-11-25

Einheit 3: Lineare Funktionen.

### Hinzugefügt

- Neuer Bereich „Funktionen“ mit dem Thema „Lineare Funktionen“ (Klasse 8) und vier Teilthemen: Steigung und Graph, Funktionsgleichung aufstellen, Punktprobe und Nullstelle, Schnittpunkt zweier Geraden. Nur ganze Zahlen für Steigung, y-Achsenabschnitt und Punkte.
- Schreibweise `f(x) = mx + n` mit Funktionswerten wie `f(2) = 5`; Punkte werden als `P(2|5)` geschrieben (Eingabe auch mit `;`).
- Koordinatensystem als wiederverwendbarer Baustein: gleicher Maßstab auf beiden Achsen, Punkte rasten auf Gitterpunkte ein und lassen sich mit Maus, Touch und Tastatur ziehen (Pfeiltasten, Pos1/Ende, Bild↑/Bild↓), Ansagen für Screenreader.
- Neue interaktive Elemente in den Karten: Regler für Steigung m und y-Achsenabschnitt n, Steigungsdreieck („rechts“ und „hoch“) entlang der Geraden, zwei ziehbare Punkte mit mitlaufender Gleichung und Wertetabelle, Wertetabelle zum Ausfüllen (Punkte erscheinen mit jedem richtigen Wert) sowie zwei Geraden mit Schnittpunkt, auch parallel und identisch.
- Übung für die ersten drei Teilthemen: Gleichung vom Graphen ablesen, Graph zeichnen (zwei Punkte setzen oder ziehen, geprüft wird die Gerade), Gleichung aufstellen aus Punkt und Steigung bzw. aus zwei Punkten, Punktprobe mit Rechnung und Entscheidung, Nullstelle. Serien aus 10 Aufgaben mit Musterlösung samt Graph.
- Übung zum Schnittpunkt in zwei Formen, die sich abwechseln: Ablesen aus dem Graphen (`S(x|y)` oder „kein Schnittpunkt“ bzw. „unendlich viele“) und Rechnen (Gleichsetzen Zeile für Zeile wie bei den Gleichungen, dann y berechnen und den Punkt angeben).
- Formelsatz-Gruppen zu Funktionen: Funktionsgleichung, Steigung aus zwei Punkten, Nullstelle, Schnittpunkt.
- Lizenzen: Quellcode unter GPL-3.0-oder-später, Lerninhalte unter CC BY-SA 4.0 (siehe `LICENSE`, `LICENSE-CONTENT` und README).
- Dokumentation: README, Architekturüberblick und Anleitung für neue Themen auf den Stand von Einheit 3 gebracht.

### Geändert

- Intern heißt die Teilthema-Ebene jetzt `SubtopicId` (vorher `TopicId`), ebenso abgeleitete Namen wie `SubtopicPage`. Das Verhalten ist unverändert, der gespeicherte Fortschritt bleibt erhalten.
- Die Fußzeile nennt jetzt zwei Bereiche.

### Technik

- Mathe-Kern für Funktionen (`src/math/functions`) ohne React-Abhängigkeit als drittes Register neben Termen und Gleichungen: Lesen und Prüfen von Funktionsgleichungen, Punkten und Funktionswerten, Prüfung gezeichneter Geraden, Nullstelle, Schnittpunkt, Generatoren mit Musterlösung.
- Koordinatensystem-Logik in `src/plane`, Komponente `CoordinatePlane`; fünf neue Karten-Widgets (`line-sliders`, `slope-triangle`, `line-points`, `value-table`, `two-lines`).
- Markup `$fn: …$` für Funktionsgleichungen, Funktionswerte und Punkte in Kartentexten.
- Die Gleichungsübung ist für den Schnittpunkt wiederverwendbar (Eingabe ohne Feld „Lösungsmenge“).
- Demo-Seiten `/dev/koordinaten` und `/dev/karten` nur im Dev-Server und nicht im Build.

## [0.0.2] – 2026-11-16

Einheit 2: Lineare Gleichungen und Umbau auf Karten.

### Hinzugefügt

- Neues Thema „Lineare Gleichungen“ (Klasse 8) mit drei Teilthemen: Gleichungen umformen, Gleichungen mit Klammern, Sonderfälle (keine oder unendlich viele Lösungen). Nur ganze Zahlen.
- Erklärungen als Kartenfolge: eine Karte zur Zeit mit Text, höchstens einem interaktiven Element und meist einer Zwischenfrage (Auswahl oder Term). „Weiter“ bleibt gesperrt, bis die Frage gelöst ist oder die Lösung angezeigt wurde; die Kartenleiste springt nur zu erreichten Karten. Der Kartenstand wird je Teilthema gespeichert (`lemmio:cards`).
- Flächenmodell für Ausmultiplizieren, binomische Formeln 1 bis 3 und Faktorisieren, in drei Modi: Teilflächen aufdecken, Seiten aufdecken und maßstäblich erkunden (Längen ziehen, Zahlenprobe). Negative Summanden erscheinen als abgeschnittene Streifen.
- Waage für Gleichungen: Gewichte und Ballons, Umformungen auf beiden Seiten (die Waage bleibt im Gleichgewicht) oder frei ausprobieren, auch auf nur einer Seite (die Waage kippt). Division als Aufteilen in gleiche Gruppen.
- Animation der Umformungsschritte: Erst erscheint die Zwischenzeile mit der Umformung auf beiden Seiten, dann die zusammengefasste Zeile; am Ende steht die Rechnung in Schulnotation mit Lösungsmenge.
- Übung für Gleichungen: Serien aus 10 Aufgaben, Zeile für Zeile. Zu jeder neuen Zeile wird die Umformung angegeben (`| + 3x`, `| − 5`, `| · 2`, `| : 4`, „Term umformen“, „⇄“) und geprüft, ebenso beide Seiten der neuen Zeile. Unzulässige Umformungen (Mal oder geteilt durch einen Term mit x, Mal oder geteilt durch 0, nichtlineare Umformungen) werden mit Hinweis abgelehnt. Am Ende steht die Lösungsmenge: `L = {c}`, `L = { }` oder `L = ℚ`.
- Wertung der Gleichungsübung nur über das Ergebnis: Zeilenfehler lassen sich beliebig oft korrigieren, eine falsche Lösungsmenge beendet die Aufgabe, „Lösung anzeigen“ zählt als falsch. Musterlösung in Schulnotation nach jeder Aufgabe.
- Formelsatz mit Regeln zu Gleichungen: Äquivalenzumformungen, Klammern auflösen, Lösungsmenge ablesen.
- Gliederung nach Bereich, Thema und Teilthema mit Klassen-Badge und Filter auf der Startseite (`?klasse=8`).
- Dokumentation: Architekturüberblick und Anleitung für neue Themen auf den Stand von Einheit 2 gebracht.

### Geändert

- Alle Teilthemen aus Einheit 1 sind auf Karten umgestellt, mit Zwischenfragen und Flächenmodell. Das frühere Erklärformat entfällt.
- Routen folgen Bereich/Thema/Teilthema, z. B. `/algebra/terme/faktorisieren` und `/algebra/lineare-gleichungen/umformen`. Die Routen aus Version 0.0.1 (z. B. `/faktorisieren`) gibt es nicht mehr und werden nicht weitergeleitet.
- Der Formelsatz unter `/formelsatz` ist nach Themen gegliedert.
- Breadcrumb, Fußzeile und Kopfnavigation leiten sich aus dem Katalog ab.

### Technik

- Katalog (`src/catalog.ts`) als einzige Quelle der Struktur.
- Karten-Framework (`src/cards`) mit Datenmodell, Zustand und Prüfung der Decks; Animations-Hilfsschicht auf Basis der Web Animations API (`src/motion`). Animationen beachten `prefers-reduced-motion`.
- Mathe-Kern für Gleichungen (`src/math/equations`) ohne React-Abhängigkeit: Lesen und Prüfen von Umformungen und Zeilen, Lösungsmenge, Generatoren für die drei Teilthemen, Musterlösung mit Umformungen.
- Tests prüfen alle Kartentexte, Gleichungen, Formeln und Widget-Daten.
- Demo-Seite `/dev/karten` mit Beispielkarten, nur im Dev-Server und nicht im Build.

## [0.0.1] – 2026-11-15

Erstes Release: Einheit 1, Terme und binomische Formeln.

### Hinzugefügt

- Drei Teilthemen mit Erklärung, durchgerechneten Beispielen und Formelsatz (KaTeX):
  - Klammern ausmultiplizieren (Summe mal Summe)
  - Binomische Formeln 1 bis 3 anwenden
  - Faktorisieren (Ausklammern, binomische Formeln rückwärts)
- Formelsatz-Seite unter `/formelsatz`.
- Übung je Teilthema: Serien aus 10 zufällig erzeugten Aufgaben, ohne direkte Wiederholung innerhalb einer Serie.
- Antworteingabe als Term mit Tasten für `²`, Klammern und Rechenzeichen. Eingaben wie `x^2+6x+9`, `x²+6x+9` und `9+6x+x^2` gelten als gleich.
- Prüfung auf algebraische Äquivalenz und auf die verlangte Form (z. B. „ausmultipliziert“), mit getrennten Rückmeldungen „äquivalent“ und „Form ok“ und Hinweisen bei falscher Form.
- Musterlösung nach jeder Antwort.
- Fortschritt je Teilthema im Browser (`localStorage`, Schlüssel `lemmio:progress`), mit Zurücksetzen und Rückfrage.
- Design hell und dunkel mit Umschalter in der Kopfzeile; ohne gespeicherte Wahl folgt die App der Systemeinstellung (Schlüssel `lemmio:theme`).
- Responsive Darstellung ab 360 px Breite.
- Dokumentation: README, Architekturüberblick (`docs/architektur.md`) und Anleitung für eine neue Einheit (`docs/neue-einheit.md`).

### Technik

- React, TypeScript und Vite als reine Frontend-SPA, ohne Backend, Konten oder Tracking.
- Mathe-Kern ohne React-Abhängigkeit (`src/math`) mit Unit-Tests.
- Vitest, ESLint und GitHub Actions (Lint, Test, Build) in der CI.
- Deployment auf GitHub Pages bei Pushes auf `main`.

### Geändert

- App umbenannt von Algebro in Lemmio (Code, Repo, Pages-Pfad, Verzeichnis, Dev-Container).

[0.0.5]: https://github.com/tokitaari/lemmio/releases/tag/release-v0.0.5
[0.0.4]: https://github.com/tokitaari/lemmio/releases/tag/release-v0.0.4
[0.0.3]: https://github.com/tokitaari/lemmio/releases/tag/release-v0.0.3
[0.0.2]: https://github.com/tokitaari/lemmio/releases/tag/release-v0.0.2
[0.0.1]: https://github.com/tokitaari/lemmio/releases/tag/release-v0.0.1
