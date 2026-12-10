# Anleitung: neues Teilthema, neues Thema, neues Gleichungs-, Funktions-, Geometrie- oder Konstruktions-Teilthema

Diese Anleitung beschreibt, welche Stellen im Code angefasst werden, wenn Lemmio um Inhalt wächst. Sie gilt für den Stand nach Einheit 5. Den Hintergrund liefert der [Architekturüberblick](architektur.md).

Begriffe:

- **Bereich → Thema → Teilthema** ist die Gliederung der App (`src/catalog.ts`). Das **Teilthema** ist die kleinste Lerneinheit: Erklärung als Kartenfolge, Beispiele, Formeln, Übung. Die Klasse hängt am Thema.
- Der **Pfad** `bereich/thema/teilthema` (z. B. `algebra/lineare-gleichungen/umformen`) ist zugleich Route (mit führendem Slash), `SubtopicId`, Deck-Id und Schlüssel für Inhalt und Fortschritt.
- **Einheit** ist nur ein interner Begriff für eine Iteration und ihr Release; im Code und in der App kommt er nicht vor.

## Welche Art von Teilthema?

| Die Antwort der Lernenden ist … | Art | Vorlage |
|---|---|---|
| ein Term (ausmultiplizieren, faktorisieren, …) | Term-Teilthema | `ausmultiplizieren.ts`, `src/math/tasks/` |
| eine lineare Gleichung, Zeile für Zeile gelöst | Gleichungs-Teilthema | `gleichungen-umformen.ts`, `src/math/equations/` |
| eine Funktionsgleichung, ein Punkt, ein gezeichneter Graph, eine Nullstelle oder ein Schnittpunkt | Funktions-Teilthema | `funktionen-steigung-und-graph.ts`, `src/math/functions/` |
| eine Rechenkette mit Einheit (Fläche, Umfang), eine eingesetzte Formel oder ein Punkt im Gitter | Geometrie-Teilthema | `geometrie-trapez.ts`, `src/math/geometry/` |
| eine Winkelkette, ein gemessener oder gezeichneter Winkel oder eine Konstruktion | Konstruktions-Teilthema | `winkelsumme.ts`, `konstruktion.ts`, `src/math/construction/` |
| etwas anderes (Bruchgleichung, Textaufgabe, quadratische Funktion, …) | neue Aufgabenart | [unten](#neue-aufgabenart) |

Die Schritte 1, 3 und 4 gelten für alle Arten. Schritt 2 hängt von der Art ab; für Gleichungen, Funktionen, Geometrie und Konstruktion gibt es eigene Anleitungen: [Neues Gleichungs-Teilthema](#neues-gleichungs-teilthema), [Neues Funktions-Teilthema](#neues-funktions-teilthema) , [Neues Geometrie-Teilthema](#neues-geometrie-teilthema) und [Neues Konstruktions-Teilthema](#neues-konstruktions-teilthema).

## Schritt 0: Planen (nur bei neuer Einheit)

Vor dem ersten Code klären und festhalten:

1. Bereich, Thema (mit Klasse) und Teilthemen, jeweils mit Slug (Kleinbuchstaben und Bindestriche, eindeutig unter demselben Elternteil) und deutschem Titel.
2. Welche der Aufgabenarten gilt (Tabelle oben)? Eine neue Art ist eine Planungsentscheidung, kein Handgriff.
3. Welche interaktiven Elemente die Karten brauchen. Vorhandene: `term-steps`, `area-model`, `balance`, `equation-steps`, auf dem Koordinatensystem `line-sliders`, `slope-triangle`, `line-points`, `value-table`, `two-lines` sowie für Figuren `shape-sliders`, `shape-points`, `shear`, `decompose` und für Winkel und Dreiecke `angle-sum`, `protractor`, `tear-corners`, `construction-steps`. Ein neues Element ist ein eigener Sub-Task (siehe [Neue Widget-Art](#neue-widget-art)).
4. Was ausdrücklich nicht dazugehört; Ideen kommen ins Backlog.

## Schritt 1: Katalog

Datei: `src/catalog.ts`.

- **Neues Teilthema in einem bestehenden Thema:** einen Eintrag in `subtopics` ergänzen (`slug`, `title`, `summary`). Die Reihenfolge bestimmt Navigation und Startseite.
- **Neues Thema:** einen Eintrag in `topics` des Bereichs ergänzen (`slug`, `title`, `summary`, `grade`, `subtopics`).
- **Neuer Bereich:** einen Eintrag in `catalog` ergänzen (`slug`, `title`, `topics`); Bereiche folgen den Inhaltsfeldern des KLP NRW.

Eine Route muss nicht angelegt werden: `:area/:topic/:subtopic` in `routes.tsx` greift automatisch. Navigation, Startseite, Breadcrumb, Fußzeile und Klassenfilter folgen dem Katalog.

Ein neues Thema erscheint im Formelsatz, sobald es in `formulaSheets` (Schlüssel `bereich/thema`) einen Eintrag hat (Schritt 3).

Der Test `lists exactly the subtopics that have a task generator and a content` in `catalog.test.ts` schlägt fehl, solange Generator (Schritt 2) und Inhalt (Schritt 3) fehlen; er stellt die Übereinstimmung von Katalog, `ALL_SUBTOPIC_IDS` und `subtopicContent` sicher.

## Schritt 2: Mathe-Kern

### Term-Teilthema

Dateien: `src/math/tasks/` und `src/math/index.ts`.

1. Generator in `tasks/<name>.ts` schreiben: Funktion `(rng: Rng) => Task`. Zufallszahlen nur über `rng` (`randInt`, `randNonZero`, `pick`, `pickWeighted` aus `random.ts`), nie `Math.random` direkt. Das Ergebnis baut `makeTask` aus `helpers.ts`: Es füllt `key`, `expected` und `solution` aus dem Prompt und den Schritten.
2. Die Musterlösung ist eine Liste `steps` (`expr`, optional `note` als deutscher Klartext). **Jeder Schritt muss zum Prompt äquivalent sein.**
3. Zusätzlich eine `build<Name>Task`-Funktion mit festen Zahlen anbieten, die der Generator selbst benutzt. Sie liefert die Beispiele in den Erklärtexten.
4. In `tasks/index.ts` in die Tabelle `generators` eintragen (der Schlüssel ist der Pfad des Teilthemas) und die `build*`-Funktion exportieren; in `src/math/index.ts` ebenfalls exportieren. `SUBTOPIC_IDS` und `ALL_SUBTOPIC_IDS` leiten sich ab.

Tests: `tasks.test.ts` läuft mit `describe.each(SUBTOPIC_IDS)` über alle Term-Teilthemen und prüft für jedes Äquivalenz der Schritte, dass die Musterlösung als `correct` gilt, dass der unveränderte Prompt `wrong-form` ergibt, kleine ganze Zahlen und Determinismus bei gleichem Seed. Ein neues Teilthema wird davon automatisch erfasst. Eigene Besonderheiten des Generators (Varianten, Grenzfälle) bekommen eigene Tests im selben File.

### Gleichungs-Teilthema

Siehe [Neues Gleichungs-Teilthema](#neues-gleichungs-teilthema).

### Funktions-Teilthema

Siehe [Neues Funktions-Teilthema](#neues-funktions-teilthema).

### Geometrie-Teilthema

Siehe [Neues Geometrie-Teilthema](#neues-geometrie-teilthema).

### Konstruktions-Teilthema

Siehe [Neues Konstruktions-Teilthema](#neues-konstruktions-teilthema).

## Schritt 3: Inhalte

Dateien: `src/content/<name>.ts`, `src/content/index.ts`, ggf. `src/content/formulas.ts`.

1. Eine Datei mit einem `SubtopicContent` anlegen. Vorlage für Terme ist `ausmultiplizieren.ts`, für Gleichungen `gleichungen-umformen.ts`:
   - `cards`: die Kartenfolge (siehe unten)
   - `examples`: Titel, `task` aus `build*Task` bzw. `buildEquationTask`, optional `comment` (Markup)
   - `formulaIds`: Ids aus dem Formelsatz
2. In `index.ts` in `subtopicContent` eintragen (Schlüssel: der Pfad). Weil das Objekt mit `satisfies Record<SubtopicId, SubtopicContent>` typisiert ist, meldet TypeScript Einträge, die kein `SubtopicContent` sind; ein fehlender Eintrag fällt im Test `exists for exactly the subtopics of the app` auf.
3. Neue Formeln und Regeln in `formulas.ts` in eine Gruppe von `formulaSheets` aufnehmen (Schlüssel `bereich/thema`). Ein Eintrag ist eine `Formula` (`id`, `name`, `lhs`, `rhs` in Eingabesyntax), eine `EquivalenceRule` (`kind: 'equivalence'`, `from`, `to`, `condition?`) oder eine `SolutionSetRule` (`kind: 'solution-set'`, `line`, `set`). Die `id` ist eindeutig; die Tests prüfen jeden Eintrag.

### Karten schreiben

Jede Karte hat eine stabile `id` (Kleinbuchstaben und Bindestriche; der gespeicherte Stand bezieht sich darauf, also beim Überarbeiten nicht umbenennen), einen `title`, `body` (Absätze), höchstens ein `widget` und meist eine `question`.

- **Aufbau:** Kurz halten, ein Gedanke pro Karte. Das interaktive Element kommt nach dem Text, die Frage danach. „Weiter“ bleibt gesperrt, bis die Frage gelöst ist; die Lösung lässt sich nach dem ersten Fehlversuch anzeigen.
- **Fragen:** Jedes Deck braucht beide Arten. `choice`: mindestens zwei Optionen, genau eine mit `correct: true`, falsche Optionen mit `feedback`, das den Denkfehler benennt. `term`: `answer` in Eingabesyntax und `form` (`expanded` oder `factored`); die Antwort muss ihre eigene Prüfung bestehen. Zwischenfragen zählen nicht in den Übungsfortschritt.
- **Interaktive Elemente:** Term-Teilthemen brauchen mindestens ein `area-model`, Gleichungs-Teilthemen mindestens eine `balance` und ein `equation-steps`, Funktions-Teilthemen ein Koordinatensystem-Widget Flächen-Teilthemen ein Figuren-Widget und Winkel-Teilthemen die in `ANGLE_WIDGETS` genannten Widgets (der Test `uses the card features` verlangt das; bei Geometrie beim Parallelogramm `shear`, sonst ein `decompose` mit der eigenen Figur). Die Datenfelder und Grenzen jedes Widgets stehen in `src/cards/types.ts` und im [Architekturüberblick](architektur.md#interaktive-elemente); `validateDeck` meldet Verstöße.
- **Schreibregeln für Texte:**
  - Alles Mathematische steht in `$…$` und in Eingabesyntax (`$(a+b)^2 = a^2+2ab+b^2$`), nicht als LaTeX. Ein einzelnes `$` im Text ist nicht erlaubt (Fehler „Unbalanced“); Geldbeträge o. Ä. anders schreiben.
  - **Jede `=`-Kette in `$…$` wird als Behauptung geprüft.** Nie `$a = 3x$` als Zuordnung schreiben, sondern „$3x$ steht für $a$“; falsche Gleichungen nur mit `≠`.
  - **Gleichungen (Bedingungen an x)** stehen als `$eq: 3x + 2 = x + 8$`: gelesen und gesetzt, aber nicht als Behauptung geprüft. Mit Umformung `$eq: 3x + 2 = x + 8 | - x$`, Umformung allein `$eq: | : 2$` oder `$eq: | ⇄$`, Lösungsmenge `$eq: L = {3}$`, `$eq: L = { }$`, `$eq: L = ℚ$`.
  - **Funktionen** stehen als `$fn: f(x) = 2x - 3$` (siehe [F3](#f3-inhalt)), **Rechnungen der Geometrie** als `$geo: A = g · h : 2 = 6 · 4 : 2 = 12 cm²$` (siehe [H3](#h3-inhalt)), Winkelketten als `$geo: α + β + γ = 180°$` (siehe [K3](#k3-inhalt)). Ohne Präfix würden sie als Term-Identität geprüft.
  - Schritt-Notizen (`note`) in Aufgaben sind Klartext ohne `$…$`; in Widgets sind sie Markup.
  - **Auswahlfragen** verraten die Antwort nicht: Werte in den Optionen als gleichartiger Klartext („47°“, „7,5 cm²“; bei Ketten alle als Kette in Klartext), `$…$` nur, wenn auch mindestens eine falsche Option gesetzt ist, Buchstaben in Sätzen ungesetzt („Seite b“). Das Widget derselben Karte darf die Antwort nicht anzeigen (z. B. Startwert eines `protractor`).
  - Texte sind Deutsch, Du-Form, sachlich genug für die Oberstufe.

Tests: `content.test.ts` prüft für jedes Teilthema: gültiges Deck, beide Fragearten, die Widgets seiner Art, KaTeX im strikten Modus für Texte, Terme, Gleichungen und Widget-LaTeX, Wahrheit der Aussagen sowie Beispiele (gehören zum Teilthema, Musterlösung gilt als richtig).

## Schritt 4: Seiten und Übung

Hier ist meist nichts zu tun:

- `SubtopicPage` rendert Erklärung (`CardDeck`), Beispiele, Formeln und die Übung für jeden Pfad aus dem Katalog; `isTermSubtopic`, `isEquationSubtopic`, `isTaskPracticeSubtopic`, `isIntersectionSubtopic`, `isGeometrySubtopic` bzw. `isConstructionSubtopic` wählt `Practice`, `EquationPractice`, `FunctionPractice`, `IntersectionPractice`, `GeometryPractice` oder `ConstructionPractice`.
- Die Übungen und ihre Zustände sind themenunabhängig; bei Funktionen und Geometrie entscheidet die Aufgabenart über die Antwort (siehe [F5](#f5-übung) und [H5](#h5-übung)). Bei Termen ergeben sich die Eingabetasten aus den Buchstaben der Aufgabe.
- `progress.ts` legt den Fortschritt für alle Einträge von `ALL_SUBTOPIC_IDS` an. Neue Teilthemen brauchen keine Migration; ältere Speicherstände bleiben gültig. Der Kartenstand (`lemmio:cards`) ist je Deck-Id getrennt.

Nur wenn ein Teilthema eine andere Eingabe oder Rückmeldung braucht (andere Tasten, andere Chips), werden `MathInput.tsx` bzw. `EquationEntry.tsx` erweitert. Die Rückmeldung der Term-Übung ist an `CheckResult` gebunden, die der Gleichungs-Übung an `EquationFeedback`, die der Funktions-Übungen an `FunctionFeedback` bzw. `IntersectionFeedback`, die der Geometrie-Übung an `GeometryFeedback`, die der Konstruktions-Übung an `ConstructionFeedback` (siehe [Architektur](architektur.md#übung-srcpractice)).

## Schritt 5: Design einhalten

Das Theme-System verlangt für neue Oberflächen nur Disziplin, keine Einrichtung:

- Farben ausschließlich über die Tokens aus `src/index.css` (`var(--surface)`, `var(--text)`, `var(--accent)` …). Keine festen Farbwerte. So funktionieren beide Themes ohne weiteren Code.
- Braucht eine neue Komponente eine Farbe, die es nicht gibt, ein neues Token **in beiden Blöcken** (`:root` und `:root[data-theme='dark']`) anlegen und den Kontrast prüfen (Text mindestens 4,5:1, Rahmen und Zustandsmarken mindestens 3:1).
- Zustände nie nur über Farbe: Zeichen (✓/✗) oder Text dazu, wie bei `SkillPath` und den Chips.
- Touch-Ziele mindestens `2.75rem` hoch, Layout ab 360 px Breite ohne Überlauf.
- Einen neuen `localStorage`-Schlüssel mit Präfix `lemmio:` versehen, mit `try/catch` lesen und schreiben und im Fehlerfall weiterarbeiten wie `theme.ts`, `progress.ts` und `storage.ts`; README (Abschnitt Datenschutz) und Architektur nachziehen.
- Nichts am Inline-Skript in `index.html` ändern, außer Schlüssel oder Farben des Themes ändern sich (dann alle drei Stellen, siehe [Theme-System](architektur.md#theme-system)).

Beide Themes im Browser ansehen (Schalter „Design“ in der Kopfzeile), auch mobil bei 360 px.

## Schritt 6: Prüfen und abschließen

```bash
scripts/dev.sh check    # Lint, Tests und Build wie in der CI
```

`npm` läuft nur im Dev-Container, nicht auf dem Host. Danach per Hand: jedes neue Teilthema durchklicken (alle Karten, Fragen und Widgets mit Maus und Tastatur, ein Mal mit `prefers-reduced-motion`), eine Serie spielen, Seite neu laden (Fortschritt und Kartenstand bleiben), beide Themes ansehen, Direktlink auf die Unterseite öffnen.

README (Abschnitt „Inhalte“) und `docs/` bei Bedarf nachziehen. Zum Release einer Einheit gehören `CHANGELOG.md`, `docs/release-notes/v<version>.md`, die Version in `package.json` und ein Tag `release-v<version>`.

## Neues Gleichungs-Teilthema

Beispiel: ein viertes Teilthema unter `algebra/lineare-gleichungen`. Gleichungen müssen **linear in genau einer Variablen** sein, mit **ganzzahligen Koeffizienten**; in der Musterlösung und in allen Zeilen bleiben die Zahlen unter 100. Alles andere (Brüche, Textaufgaben, nichtlineare Gleichungen) ist eine [neue Aufgabenart](#neue-aufgabenart).

### G1: Katalog

Siehe Schritt 1: Eintrag unter `subtopics` des Themas `lineare-gleichungen`, z. B. `slug: 'beispiel'`. Der Pfad ist dann `algebra/lineare-gleichungen/beispiel`.

### G2: Generator

Datei: `src/math/equations/tasks.ts`.

1. **Konstante** neben `TRANSFORM`, `BRACKETS` und `SPECIAL` anlegen: `const EXAMPLE = 'algebra/lineare-gleichungen/beispiel'`.
2. **Varianten** als Union (`type ExampleVariant = …`) und als gewichtete Liste `readonly (readonly [Variante, Gewicht])[]` (mit Beispielgleichung im Kommentar) anlegen. Genug Varianten und Wertebereiche, damit eine Serie aus 10 Aufgaben ohne Wiederholung entsteht (der Test `offers enough variety` prüft das).
3. **Entwurfsfunktion** `draftExample(rng: Rng): Draft` schreiben. Sie wählt eine Variante (`pickWeighted`) und gibt `{ variant, left, right }` zurück oder `undefined`, wenn die gezogenen Zahlen nicht passen (der Generator zieht dann neu). Jeder Entwurf geht von einer **ganzzahligen Lösung `s`** aus (`randInt(rng, -9, 9)`) und rechnet die letzte freie Zahl daraus, damit die Lösung ganz bleibt. Bausteine: `lin(a, b, x)` (`a·x + b`), `scaled(p, inner)` (`p(inner)`), `mostlyPositive`, `randInt`, `randNonZero`, `pickVar` (Variable), `add`, `neg`, `group`, `num`. Zufall nur über `rng`.
4. **Registrieren** in `equationGenerators`: `[EXAMPLE]: generatorFor(EXAMPLE, draftExample)`. `EQUATION_SUBTOPIC_IDS` und `ALL_SUBTOPIC_IDS` leiten sich ab. `generatorFor` baut die Aufgabe mit `buildEquationTask` (Musterlösung aus `solveStepByStep`) und verwirft Aufgaben, in denen irgendeine Zahl keine ganze Zahl oder größer als 99 ist (`hasSmallIntegers`). Passt kaum ein Entwurf, läuft der Generator in einer Endlosschleife; die Wertebereiche also großzügig wählen und im Test prüfen.
5. **Musterlösung:** `solveStepByStep` löst Klammern auf, fasst zusammen, bringt x nach links und die Zahlen nach rechts und teilt. Reicht dieser Weg für das Teilthema, ist nichts zu tun. Braucht das Teilthema einen anderen Lösungsweg, wird `src/math/equations/solve.ts` erweitert (und seine Tests); das gilt dann für alle Gleichungs-Teilthemen.
6. **Varianten benennen:** Der Name der Variante erscheint in Tests und später in Statistiken. Bei Sonderfällen sagt das Präfix die erwartete Lösungsmenge (`none-…`, `all-…`, `single-…`); der Test `sonderfaelle` liest sie daran ab.

Nichts weiter exportieren: `src/math/equations/index.ts` exportiert `equationGenerators`, `EQUATION_SUBTOPIC_IDS`, `generateEquationTask`, `generateEquationSeries` und `buildEquationTask` bereits.

### G3: Inhalt

Datei: `src/content/gleichungen-<name>.ts`, registriert in `src/content/index.ts` (Schritt 3).

1. `const TOPIC = 'algebra/lineare-gleichungen/beispiel'` und ein `SubtopicContent` mit `cards`, `examples`, `formulaIds`.
2. **Karten:** mindestens eine `balance` und ein `equation-steps`; beide Fragearten.
   - `equation-steps`: `start` (Gleichung in Eingabesyntax), `steps[]` mit `operation` (`'| - x'`, `'| : 2'`, `'T'` für „Term umformen“, `'⇄'`), `equation` (die Zeile **nach** der Umformung), `note?`; `solution` (z. B. `'L = {3}'`). Jeder Schritt wird mit `checkStep` geprüft, die Lösungsmenge gegen `solveEquation`. Ist `equation` zusammengefasster als nötig, ist das erlaubt.
   - `balance`: `equation`, `mode` (`steps` mit `steps: ['| - x', '| - 2', '| : 2']`, oder `explore`, optional mit `operations`). Eine eindeutige Lösung muss ganzzahlig und ≥ 0 sein; je Seite höchstens 6 x-Stücke und 12 Einer. `steps` kennt nur `+ T`, `- T`, `: n` (2 bis 6, nur bei gleichmäßiger Teilbarkeit) und `· (-1)`; „Term umformen“ und „⇄“ lassen sich nicht darstellen, die Musterlösung aus `solveStepByStep` also nicht ungeprüft übernehmen. Gleichungen mit negativer Lösung sind (noch) nicht darstellbar und gehören in `equation-steps`.
3. **Beispiele:** `task: buildEquationTask(TOPIC, parse('4(x - 2)'), parse('2x + 6'))`; optional `comment`. Die Musterlösung zeigt die Seite in Schulnotation.
4. **Formeln:** `formulaIds` verweist auf vorhandene Einträge (`equation-add`, `equation-subtract`, `equation-multiply`, `equation-divide`, `equation-swap`, `solution-single`, `solution-empty`, `solution-all`, …) oder auf neue in `formulaSheets['algebra/lineare-gleichungen']`.
5. **Texte:** Gleichungen als `$eq: …$` (siehe Schritt 3), Terme und Behauptungen als `$…$`.

### G4: Tests von Hand ergänzen

Diese Stellen enthalten feste Tabellen oder Zahlen und laufen nicht von selbst mit:

| Datei | Was ergänzen |
|---|---|
| `src/math/equations/tasks.test.ts` | Test `cover the three subtopics of linear equations …`: Liste der Ids; Titel und Zahl anpassen |
| `src/math/equations/tasks.test.ts` | Block `subtopic specifics`: ein Test für die Besonderheiten der neuen Varianten (z. B. immer Klammern, immer eine Lösung) |
| `src/content/content.test.ts` | Test `works through the planned examples`: Zeile mit den Beispielen des neuen Teilthemas (`Gleichung → Lösungsmenge`) |
| `src/routes.test.tsx` | `expect(subtopics).toHaveLength(18)` (alle Teilthemen der App) auf die neue Zahl |
| `src/content/content.test.ts` | nur wenn eine neue Formelgruppe entsteht: `has rules for equations and the three kinds of solution sets` (Liste der Gruppentitel) |

Alles andere (Katalog, Inhalte, Seiten, Fortschritt, Generator-Eigenschaften wie Determinismus, kleine ganze Zahlen, Musterlösung Zeile für Zeile gültig) läuft über `ALL_SUBTOPIC_IDS` bzw. `EQUATION_SUBTOPIC_IDS` automatisch mit.

### G5: Übung

Nichts zu tun: `EquationPractice` und `equationSession.ts` arbeiten mit jeder Id aus `EQUATION_SUBTOPIC_IDS`. Fortschritt, Skill-Pfad und Serienergebnis kommen mit. Nur wenn das Teilthema andere Umformungen braucht als `+ − · :`, „Term umformen“ und „⇄“, müssen `readOperation`, `checkStep` und die Tastenreihe in `EquationEntry.tsx` erweitert werden.

## Neues Funktions-Teilthema

Beispiel: ein fünftes Teilthema unter `funktionen/lineare-funktionen`. Die Zahlen sind ganz (m, n und alle Punkte), Punkte liegen im Fenster `FUNCTION_WINDOW` (−8…8). Brüche und Dezimalzahlen als Steigung, Textaufgaben und andere Funktionstypen sind eine [neue Aufgabenart](#neue-aufgabenart).

### F1: Katalog

Siehe Schritt 1: Eintrag unter `subtopics` des Themas `lineare-funktionen`, z. B. `slug: 'beispiel'`. Ein neues Thema im Bereich `funktionen` braucht zusätzlich einen Eintrag in `formulaSheets` (Schlüssel `funktionen/<thema>`), damit es im Formelsatz erscheint.

### F2: Generator

Dateien: `src/math/functions/types.ts` und `tasks.ts`.

1. **Aufgabenart:** Passt keine der vorhandenen `FunctionTask`-Arten (`read-equation`, `draw-graph`, `from-point-slope`, `from-two-points`, `point-test`, `zero`, `intersection`), einen neuen Zweig der Union in `types.ts` ergänzen, mit `fn`, `instruction` und `steps` (Musterlösung als `FunctionSolutionLine`, jede Zeile mit `text`, `latex`, `note?`). Ist eine Gleichung zu lösen, trägt die Aufgabe eine `EquationTask` aus `buildEquationTask` in `equation`.
2. **Builder** `build<Name>Task(…)` mit festen Zahlen anlegen (liefert die Beispiele) und `check…` in `check.ts`, falls die Antwort eine neue Prüfung braucht. Zahlen nur über `Rational` und die Hilfen aus `analysis.ts` (`valueAt`, `zeroOf`, `intersect`, …).
3. **Generator** `generate<Name>Task(rng)` schreiben, Zufall nur über `rng`; Wertebereiche in der Doku-Kommentarzeile festhalten. Eine Serie aus 10 Aufgaben muss ohne Wiederholung entstehen (`key` der Aufgabe unterscheidet).
4. **Registrieren** in `functionGenerators` unter dem Pfad des Teilthemas (neue Konstante neben `GRAPH`, `SET_UP`, …). `FUNCTION_SUBTOPIC_IDS`, `ALL_SUBTOPIC_IDS` und `AnySubtopicId` leiten sich ab. Neue `check…`/`build…`-Funktionen in `src/math/functions/index.ts` exportieren.

### F3: Inhalt

Datei: `src/content/funktionen-<name>.ts`, registriert in `src/content/index.ts` (Schritt 3).

1. **Karten:** Der Test verlangt mindestens ein Koordinatensystem-Widget (`line-sliders`, `slope-triangle`, `line-points`, `value-table`, `two-lines`) und beide Fragearten (`choice`, `term`). Funktionsterme in Term-Fragen ohne Präfix („Ergänze f(x) = …“). Daten der Widgets: [Architektur](architektur.md#interaktive-elemente); Punkte müssen im Fenster liegen, Werte ganz sein; `validateDeck` meldet Verstöße.
2. **Funktionen im Text** als `$fn: …$` (Funktionsgleichung, Funktionswert, Punkt, Wert von m oder n). Nie `$…$` für Funktionsgleichungen: sie würden als Term-Identität geprüft. Buchstaben wie m und n gehen in `$fn:` nicht, `f(0) = n` steht als Klartext. Gleichungen (`x = -2`) und Lösungsmengen bleiben `$eq: …$`.
3. **Beispiele:** `task: buildPointSlopeTask(…)`, `buildTwoPointsTask(…)`, … aus `src/math/functions`. Die Beispiel-Karte zeigt automatisch ein statisches Koordinatensystem (`functionExampleFigure` in `functionFigure.ts`) und den Lösungsweg. Figur ganzzahlig und im Fenster; bei neuer Aufgabenart `functionExampleFigure` und `FunctionSolutionSteps` ergänzen.
4. **Formeln:** `formulaIds` verweist auf Einträge aus `formulaSheets['funktionen/lineare-funktionen']`; neue Einträge als `StatementEntry` (`kind: 'statement'`, `latex`; nur gesetzt, nicht nachgerechnet).

### F4: Tests von Hand ergänzen

| Datei | Was ergänzen |
|---|---|
| `src/math/functions/tasks.test.ts` | Liste der Funktions-Ids (`FUNCTION_SUBTOPIC_IDS` muss genau die vier bzw. fünf Ids enthalten); ein Test für die Besonderheiten der neuen Aufgaben (Wertebereiche, Sonderfälle) |
| `src/content/content.test.ts` | Test `works through the planned examples`: Beispiele des neuen Teilthemas; ggf. die Liste der Formelgruppen |
| `src/routes.test.tsx` | `expect(subtopics).toHaveLength(18)` (alle Teilthemen der App) auf die neue Zahl |

Katalog, Inhalte, Seiten, Fortschritt und die Eigenschaften der Generatoren (Determinismus, Musterlösung gilt als richtig) laufen über `ALL_SUBTOPIC_IDS` bzw. `FUNCTION_SUBTOPIC_IDS` automatisch mit.

### F5: Übung

- Antwortet das Teilthema mit einer der vorhandenen Arten (Gleichung, gezeichneter Graph, Punktprobe, Nullstelle), die Id in `TASK_PRACTICE_SUBTOPIC_IDS` (`src/practice/functionSession.ts`) aufnehmen: `FunctionPractice` und `SubtopicPage` greifen dann von selbst. `answerKind(task)` ordnet die Aufgabenart ihrer Antwortart zu.
- Eine neue Antwortart bekommt einen Zweig in `FunctionAnswer` und `submitFunctionAnswer`, eine Eingabe in `FunctionPractice.tsx` und Rückmeldungen in `FunctionFeedback`.
- Braucht das Teilthema eine Rechnung Zeile für Zeile (wie der Schnittpunkt), eine eigene Zustandsdatei auf Basis von `equationSession.ts` anlegen (Vorlage: `intersectionSession.ts`, eingebettete `EquationSession`) und eine eigene Komponente (Vorlage: `IntersectionPractice`); `EquationEntry` lässt das Feld „Lösungsmenge“ weg, wenn man ihm keinen Handler übergibt.

## Neues Geometrie-Teilthema

Beispiel: ein fünftes Teilthema unter `geometrie/vierecke-und-flaechen`, also eine weitere Figur (z. B. der Drachen). Ein Teilthema ist hier eine Figur mit Fläche und Umfang; Längen sind ganze Zahlen oder enden auf ,5, Ergebnisse und Zwischenzahlen haben höchstens zwei Nachkommastellen (die Teiler beim Rückwärts-Lösen höchstens eine, damit jede Zeile als endliche Dezimalzahl druckbar bleibt). Einheiten außer cm und cm² (mm, dm, m²), Winkel, Körper und Textaufgaben sind eine [neue Aufgabenart](#neue-aufgabenart).

### H1: Katalog und Formelsatz

Siehe Schritt 1: Eintrag unter `subtopics` des Themas `vierecke-und-flaechen`. Im Formelsatz bekommt die neue Figur je einen Eintrag in den Gruppen „Flächeninhalt“ und „Umfang“ unter `geometrie/vierecke-und-flaechen` (`StatementEntry` über `geometryStatement`; das LaTeX kommt aus `calculationToLatex(…, [formulaFor(shape, quantity)])`, nicht von Hand).

### H2: Mathe-Kern

Dateien: `src/math/geometry/` (`types.ts`, `formulas.ts`, `figures.ts`, `drawing.ts`, `tasks.ts`).

1. **Figur:** `ShapeKind` in `types.ts` um den Namen erweitern (ggf. `Letter` um neue Buchstaben). Die `switch`-Anweisungen über `ShapeKind` sind erschöpfend, TypeScript meldet jede Stelle, die einen Zweig braucht.
2. **Formeln:** `areaFormula` und `perimeterFormula` in `formulas.ts` (Eingabesyntax, z. B. `e·f/2`). `formulaLetters`, `calculationChain` und die Musterlösung leiten sich daraus ab.
3. **Eckpunkte und Aufgaben:** In `tasks.ts` die Builder `buildAreaTask`, `buildPerimeterTask` und `buildReverseTask` um die Figur erweitern. Die Ecken A, B, C(, D) laufen gegen den Uhrzeigersinn, A = (0|0) und AB liegt auf der x-Achse; die Höhe führt von D bzw. C auf die Gerade AB. `buildFigure(shape, vertices, labelled, measures, unknown?)` setzt die Beschriftungen (`FigureLabel`); `src/shapes` platziert sie nach festen Regeln, meist ist dort nichts zu tun. Bei Rückwärts-Aufgaben liefert `buildReverseTask` die Einsetzzeile (`substitution`) und die `EquationTask` mit `numbers: 'decimal'`.
4. **Zeichenaufgaben:** `buildDrawHeightTask`, `buildCompleteShapeTask` und `buildDrawAreaTask` arbeiten mit ganzzahligen Gitterpunkten im Fenster `GEOMETRY_WINDOW` (x 0…12, y 0…10, 1 Kästchen Rand). Die Prüfung der Art der Figur steht in `hasRightShape` (`drawing.ts`); für die neue Figur einen Zweig ergänzen (exakt, über die Funktionen aus `polygon.ts`). Wo die gesuchte Ecke nicht aus der Figurart folgt (wie bei der Fläche), entscheidet `polygonArea`. `drawnPolygon` bekommt einen Zweig, wenn eine Ecke der Figur der Lernenden aus der gesetzten folgt (Parallelogramm: C = B + D − A).
5. **Generator:** eine Konstante neben `PARALLELOGRAM`, `TRIANGLE`, `RHOMBUS` und `TRAPEZOID`, ein Eintrag in `PLANS` (Typ `GeometryTopic` erweitern) und in `geometryGenerators`. Ein Plan hat `series` (die 10 Plätze der Serie, Variante je Platz) und `builders` (je Variante eine Funktion `(rng, variant) => GeometryTask | undefined`; `undefined` heißt: neu ziehen). Der Name der Variante bestimmt die Art (`variantKind`: `area…`, `reverse…`, `draw-height…`, `complete…`, `draw-area`, sonst Umfang). Die Serie hat feste Plätze: vier bis fünf Fläche, eine Umfang, zwei Rückwärts, zwei bis drei Zeichnen, verteilt wie bei den vorhandenen Teilthemen. Längen mit `drawLength` (ganz oder ,5), Zufall nur über `rng`. `GEOMETRY_SUBTOPIC_IDS`, `ALL_SUBTOPIC_IDS` und `AnySubtopicId` leiten sich ab.

Nichts weiter exportieren, wenn nur Builder und Generator erweitert wurden: `src/math/geometry/index.ts` exportiert sie bereits.

### H3: Inhalt

Datei: `src/content/geometrie-<name>.ts`, registriert in `src/content/index.ts` (Schritt 3). Vorlage: `geometrie-trapez.ts` (7 Karten) bzw. `geometrie-parallelogramm.ts` (9 Karten).

1. **Karten:** ein Figuren-Widget mindestens (`shear` beim Parallelogramm, sonst `decompose` mit der eigenen Figur), beide Fragearten. Das Deck folgt dem Gang Figur kennen (`shape-points` zum Ziehen der Ecken) → Herleitung (`shear` bzw. `decompose`) → Regler (`shape-sliders`) → Umfang → Rückwärts → typische Fehler. Daten der Widgets und ihre Grenzen: [Architektur](architektur.md#interaktive-elemente); `validateDeck` meldet Verstöße (jede Reglerstellung muss eine Figur ergeben, Ecken im Gitter, `decompose` höchstens 16 cm breit).
2. **Fragen:** Term-Fragen nur mit ganzzahliger Antwort und `form: 'expanded'`; Werte mit ,5 stehen nur in Auswahlfragen (über `geo:` oder als Klartext, z. B. „24,5 cm²“).
3. **Rechnungen im Text** als `$geo: …$`: eine Größenkette mit der Größe links (`A`, `u` oder eine Länge) und optionaler Einheit am Ende (`$geo: A = g · h : 2 = 6 · 4 : 2 = 12 cm²$`) oder eine Gleichung in einer Länge, auch mit Umformung (`$geo: 18 = 4,5h | : 4,5$`). Falsche Ketten in Auswahl-Optionen schreibt man als Klartext, nicht mit `geo:` (Fehler beim Lesen). Dezimalzahlen stehen **nur** in `geo:`; in `$…$`, `eq:` und Antworten von Term-Fragen würden sie als Bruch gesetzt (der Inhaltstest meldet das). Ein `$A$` oder `$A = g·h:2$` ohne Präfix wird nicht als Fläche gelesen: Der Term-Parser faltet `A` zu `a`.
4. **Beispiele:** nur `area`, `perimeter` und `reverse`: `task: exampleTask(buildAreaTask('kite', { … }))` (`exampleTask` aus `geometryExample.ts` verengt auf `GeometryExampleTask`). Die Karte zeigt `ShapeFigure` und den Lösungsweg (`GeometrySolutionSteps`); bei Rückwärts folgen auf die Einsetzzeile die Zeilen der Gleichung in Schulnotation.
5. **Formeln:** `formulaIds` verweist auf Einträge aus `formulaSheets['geometrie/vierecke-und-flaechen']` (`area-…`, `perimeter-…`); neue Einträge siehe H1.

### H4: Tests von Hand ergänzen

| Datei | Was ergänzen |
|---|---|
| `src/math/geometry/tasks.test.ts` | Konstante und Plätze der neuen Figur in `KINDS` (Art je Platz der Serie); Test `has the four subtopics …` (Liste der Ids, Zahl); die Tests mit den Varianten je Platz (`lists the variants of a series slot by slot`) und für Besonderheiten der neuen Aufgaben (Wertebereiche, Sonderfälle) |
| `src/content/content.test.ts` | Tabelle `SHAPE_OF` (letztes Segment der Id → `ShapeKind`); Test `works through the planned examples`: Zeilen für die Beispiele des neuen Teilthemas (`area → 12 cm²`, `reverse → h = 4 cm`); die Gruppen und Einträge des Formelsatzes (`has the groups of geometry …`) |
| `src/routes.test.tsx` | `expect(subtopics).toHaveLength(18)` auf die neue Zahl; wird die Figuren-Demo (`/dev/figuren`) um die neue Figur ergänzt, die Zahl der Figuren im Demo-Test dort anpassen |
| `src/pages/pages.test.tsx` | nur wenn die Zahl der Zeilen einer Musterlösung vom Muster abweicht (`extraLines`) |

Katalog, Inhalte, Seiten, Fortschritt und die Eigenschaften der Generatoren (Determinismus, Musterkette gilt als richtig, Rückwärts-Zeilen gültig, Zeichenaufgaben mit der Musterlösung richtig) laufen über `ALL_SUBTOPIC_IDS` bzw. `GEOMETRY_SUBTOPIC_IDS` automatisch mit.

### H5: Übung

Nichts zu tun, wenn die Aufgabenarten bleiben: `GeometryPractice` und `geometrySession.ts` arbeiten mit jeder Id aus `GEOMETRY_SUBTOPIC_IDS`; die Phasen, Rückmeldungen und Tasten ergeben sich aus der Aufgabenart. Eine neue Aufgabenart (z. B. Rückwärts für den Umfang) braucht

- einen `kind` in `GeometryTask` (`types.ts`) samt Builder und Musterlösung,
- einen Zweig in `submit…` und in `GeometryFeedback` (`geometrySession.ts`) sowie in `geometryPhase`,
- eine Eingabe und eine Rückmeldung in `GeometryPractice.tsx` (Tasten in `geometryKeys.ts`) und eine Zeile in `WorkedExampleCard`/`GeometrySolutionSteps`, falls es Beispiele dazu gibt.

Zeichenaufgaben nutzen `GeometryGrid` und `geometryDrawing.ts` (`placement`, `startPoint`, `baseLine`); eine Grundseite, die weder waagerecht noch senkrecht liegt, ist in `baseAxis` nicht vorgesehen. Beachte das Wort „Einheit“: Auf dem ersten Blick jeder Seite darf es nicht stehen (Routentest `does not mention "Einheit"`), die Radiogruppe heißt deshalb „Ergebnis in“.

## Neues Konstruktions-Teilthema

Beispiel: ein fünftes Teilthema unter `geometrie/winkel-und-dreiecke`. Winkel sind ganze Grad, Längen ganz oder mit ,5 cm, alles muss auf das Blatt (12 × 10 cm) passen und mit den Werkzeugen (Raster 0,5 cm und 1°) zeichenbar sein.

### K1: Katalog und Formelsatz

Siehe Schritt 1. Formelsatz-Einträge (`StatementEntry`) kommen in die Gruppen „Winkel“ oder „Konstruktion“ unter `geometrie/winkel-und-dreiecke`.

### K2: Mathe-Kern

Dateien: `src/math/construction/` (`types.ts`, `checks.ts`, `steps.ts`, `tasks.ts`).

1. **Aufgabenart:** Reichen die vorhandenen Arten von `ConstructionTask` nicht, einen neuen `kind` ergänzen, mit `figure` (Startzustand) und `steps`. Jeder Schritt braucht `actions`, die beschreiben, was gezeichnet wird; daraus entstehen Widget, Beispielblatt und Musterlösung.
2. **Prüfung** in `checks.ts`: in Gleitkomma mit `EPS_LENGTH` und `EPS_ANGLE`, an der fertigen Figur, unabhängig von Lage und Drehsinn.
3. **Builder** `build<Name>Task` mit festen Zahlen; er wirft `RangeError`, wenn die Werte unmöglich sind oder die Figur nicht aufs Blatt passt.
4. **Generator:** in `tasks.ts` eine Konstante neben `MEASURE`, `ANGLE_SUM`, `CONSTRUCTION` und `SPECIAL`, ein Plan in `PLANS` (10 feste Plätze) und ein Eintrag in `constructionGenerators`. Zufall nur über `rng`. `CONSTRUCTION_SUBTOPIC_IDS`, `ALL_SUBTOPIC_IDS` und `AnySubtopicId` leiten sich ab.

### K3: Inhalt

Datei: `src/content/<name>.ts` (Vorlagen `winkelsumme.ts`, `konstruktion.ts`), registriert in `src/content/index.ts`.

1. **Karten:** beide Fragearten (Term-Antworten ganzzahlig) und die Widgets des Teilthemas; dafür einen Eintrag in `ANGLE_WIDGETS` in `content.test.ts` anlegen.
2. **Winkel im Text** als `$geo: …$` (mit α–δ oder `°`).
3. **Beispiele:** `task: build…Task(…)` aus `src/math/construction`; `WorkedExampleCard` zeigt Winkelfigur bzw. Konstruktionsblatt und Lösungsweg.

### K4: Tests von Hand ergänzen

| Datei | Was ergänzen |
|---|---|
| `src/math/construction/tasks.test.ts` | Test `has the four subtopics …` (Liste der Ids) und die Besonderheiten der neuen Aufgaben |
| `src/content/content.test.ts` | `ANGLE_WIDGETS`, `works through the planned examples`, ggf. Formelgruppen |
| `src/routes.test.tsx` | `expect(subtopics).toHaveLength(18)` auf die neue Zahl |

### K5: Übung

Bei vorhandenen Aufgabenarten nichts zu tun: `ConstructionPractice` und `constructionSession.ts` arbeiten mit jeder Id aus `CONSTRUCTION_SUBTOPIC_IDS`. Eine neue Art braucht einen Zweig in `submit…` und `ConstructionFeedback`, in `boardSetup` (Werkzeuge, `pointNames`, Name des Bretts), in `attemptOf` und in den Rückmeldungen von `ConstructionPractice.tsx`. Ein neues Werkzeug ist ein eigener Sub-Task (`BoardTool`, `cursor.ts`, `texts.ts`, `ConstructionBoard`).

## Neue Widget-Art

Interaktive Elemente sind Datenobjekte mit Diskriminator `kind`. Eine neue Art braucht:

1. **Typ** in `src/cards/types.ts`: Interface mit `kind: '<name>'` und Datenfeldern, in die Union `CardWidget` aufnehmen; Dokumentation am Typ (Zweck, Grenzen).
2. **Logik** in `src/cards/<name>.ts`, rein und ohne React: Modell aus den Daten bauen, `…Problems(widget)` für die Prüfung (leere Liste = gültig), Zustandsübergänge als Funktionen, Texte für die Live-Region, Terme für den Satz. Über `src/cards/index.ts` exportieren.
3. **Validierung** in `src/cards/validate.ts`: Fall in `widgetProblems`, die Terme in `cardTerms`, ggf. LaTeX in `deckLatex` und Notizen in `cardMarkup`. Der `switch` ist erschöpfend, TypeScript meldet fehlende Fälle.
4. **Ansicht** in `src/components/cards/<Name>View.tsx` und ein `case` in `CardWidgetView.tsx`.
   - Widgets mit Koordinatensystem bauen auf `CoordinatePlane` (`src/components/plane`) und `src/plane` auf; die gemeinsamen Daten (`name`, `window`, `label`) und Prüfungen stehen in `src/cards/lineCommon.ts`; das Koordinatensystem selbst ist gesteuert, der Zustand liegt im Widget.
   - Widgets mit Figuren zeigen `ShapeFigure` (`src/components/shapes`, Logik `src/shapes`) oder ein Gitter ohne Achsen (`CoordinatePlane` mit `axes={false}` und `polygons`, Eckennamen über `labelDirection`/`vertexLabelDirections`); die Regeln der Ecken stehen in `src/cards/shapePoints.ts`, Beispiele für Animation und Schritte in `decompose.ts`.
   - Bedienung per Maus, Touch und Tastatur; `prefers-reduced-motion` beachten (`useReducedMotion`, `animate` aus `src/motion`).
   - Eine Live-Region sagt jeden Schritt an; Zustände nie nur über Farbe.
   - Widgets, die Pfeiltasten selbst nutzen, rufen `preventDefault()` auf, sonst blättert das Deck mit.
   - Lint-Falle `react-hooks/refs`: beim Rendern keine Ref-Callbacks in Hilfsfunktionen erzeugen und keine Closures mit Ref-Zugriff weiterreichen; Elemente notfalls über `data-*`-Attribute finden.
5. **Tests:** Unit-Tests der Logik (`src/cards/<name>.test.ts`), Komponententest (`src/components/cards/<Name>View.test.tsx`), eine Demo-Karte in `src/pages/dev/demoDeck.ts` (der Test in `routes.test.tsx` nimmt die Kartenzahl aus dem Demo-Deck) und die Vorgabe in `content.test.ts` (`uses the card features`), falls ein Thema die Art verlangen soll.

## Neue Aufgabenart

Die Antwort ist weder ein Term noch eine zeilenweise gelöste lineare Gleichung noch eine der Funktions-Antworten (z. B. eine Bruchgleichung, eine Textaufgabe, eine quadratische Funktion). Dann gilt wie bei den Gleichungen, Funktionen und der Geometrie: eigenes Register statt Aufweichen der bestehenden. Das fünfte Register (`src/math/construction`, `constructionSession.ts`, `ConstructionPractice`) ist die jüngste Vorlage.

1. **Mathe-Kern:** eigenes Modul (z. B. `src/math/<art>/`) mit Aufgabentyp, Lesen der Eingabe, Prüfung, Generatoren und Musterlösung; ohne React, mit Unit-Tests.
2. **Register:** `<art>Generators` und `<ART>_TOPIC_IDS` im Modul, in `src/math/topics.ts` in `ALL_SUBTOPIC_IDS` und `AnySubtopicId` aufnehmen und eine Prüffunktion `is<Art>Subtopic` ergänzen; `src/math/index.ts` exportiert sie.
3. **Übung:** eigene Zustandsdatei in `src/practice/` (wie `equationSession.ts`, auf Basis von `SeriesState`) und eine eigene Komponente (wie `EquationPractice`) mit `PracticeProgress`, `SeriesSummary` und `SkillPath`; in `SubtopicPage` über die Prüffunktion einbinden.
4. **Inhalte:** `WorkedExample.task` (`ExampleTask`) und die Prüffunktionen (`isEquationTask`, `isFunctionTask`, `isGeometryTask`, `isConstructionTask`) in `src/content/types.ts` um die neue Aufgabe erweitern; das Beispiel-Rendering in `WorkedExampleCard` ergänzen. Die Tests in `content.test.ts` und `pages.test.tsx` unterscheiden bisher nur Term-, Gleichungs-, Funktions-, Geometrie- und Konstruktions-Teilthemen und werden um die neue Art erweitert.
5. **Fortschritt:** `progress.ts` nimmt jede Id aus `ALL_SUBTOPIC_IDS` auf; eine Migration ist nicht nötig.
