# Architekturüberblick

Lemmio ist eine reine Frontend-SPA: React, TypeScript und Vite, statisch auf GitHub Pages gehostet. Es gibt kein Backend und keine Konten. Zustand, der über einen Besuch hinausgeht, liegt in `localStorage`.

Stand: Einheit 5 (Dreieckskonstruktionen und Winkel), Release `release-v0.0.5` folgt.

## Schichten

```text
pages/ + components/        Darstellung (React)
        │
        ├── catalog.ts      Struktur: Bereich → Thema → Teilthema
        ├── content/        Karten, Beispiele, Formelsatz (Daten + KaTeX-Satz)
        ├── cards/          Kartenfolgen: Datenmodell, Zustand, Speicher, Logik der Widgets
        ├── plane/          Koordinatensystem: reine Logik
        ├── shapes/         Figuren (Flächen, Winkel): reine Logik für Layout und Beschriftung
        ├── construction/   Konstruktionsbrett: reine Logik (Zustand, Fangpunkte, Werkzeuge)
        ├── practice/       Übungsserien (reiner Zustand) und Fortschritt
        ├── motion/         Animationshilfen
        ├── theme/          Theme-Wahl
        │
        └── math/           Mathe-Kern (Terme, Gleichungen, Funktionen, Geometrie, Konstruktion), ohne React
```

Abhängigkeiten zeigen nur nach unten. `src/math` kennt weder React noch den Browser. `src/practice/session.ts`, `equationSession.ts`, `functionSession.ts`, `functionDrawing.ts`, `intersectionSession.ts`, `geometrySession.ts`, `geometryDrawing.ts`, `constructionSession.ts`, `src/plane`, `src/shapes`, `src/construction` und fast alles in `src/cards` (alles außer dem Hook `useDeck`) sind reiner Zustand bzw. reine Logik ohne React und deshalb ohne DOM testbar. `src/content/types.ts` und `src/cards/types.ts` verweisen nur über Typen aufeinander.

## Verzeichnisse

| Pfad | Inhalt |
|---|---|
| `index.html` | Einstieg, `lang="de"`, Inline-Skript für das Theme |
| `src/main.tsx` | Start: `initTheme()`, Router (`basename` aus `import.meta.env.BASE_URL`), KaTeX-CSS, `index.css` |
| `src/routes.tsx` | Routen (siehe [Katalog und Routing](#katalog-und-routing)) |
| `src/catalog.ts` | Katalog: Bereiche, Themen, Teilthemen, Klasse; Hilfsfunktionen |
| `src/math/` | Mathe-Kern für Terme: Parser, Polynome, Prüfung, Generatoren (`tasks/`); `topics.ts` fasst die fünf Register zusammen |
| `src/math/equations/` | Mathe-Kern für Gleichungen: Lesen, Prüfen, Lösen, Generatoren |
| `src/math/functions/` | Mathe-Kern für lineare Funktionen: Lesen, Prüfen, Analyse, Ausgabe, Aufgaben und Generatoren |
| `src/math/geometry/` | Mathe-Kern für Flächeninhalt und Umfang: Formeln, Rechenketten, Einsetzen, Polygon-Analyse, Zeichenprüfung, Aufgaben und Generatoren |
| `src/math/construction/` | Mathe-Kern für Winkel und Konstruktionen: Gleitkomma-Geometrie, Dreiecke, Winkelketten, Prüfungen, Aufgaben und Generatoren |
| `src/construction/` | Konstruktionsbrett, reine Logik: `board.ts`, `snap.ts`, `cursor.ts`, `actions.ts`, `texts.ts`, `setSquare.ts`, `marks.ts` |
| `src/plane/` | Koordinatensystem, reine Logik: `plane.ts`, `index.ts` |
| `src/shapes/` | Figuren, reine Logik: `shapes.ts` (Layout und Beschriftung), `angleMarks.ts` (Winkelbögen und Winkelfiguren), `index.ts` |
| `src/cards/` | `types.ts`, `deck.ts`, `storage.ts`, `useDeck.ts`, `validate.ts`; Logik der Widgets: `areaModel.ts`, `balance.ts`, `equationSteps.ts`, `lineCommon.ts`, `lineSliders.ts`, `slopeTriangle.ts`, `linePoints.ts`, `valueTable.ts`, `twoLines.ts`, `shapeSliders.ts`, `shapePoints.ts`, `shear.ts`, `decompose.ts`, `angleSum.ts`, `protractor.ts`, `tearCorners.ts`, `constructionSteps.ts` |
| `src/motion/` | `motion.ts` (`animate`, `runSequence`, Presets), `hooks.ts` |
| `src/content/` | Inhalte je Teilthema (`ausmultiplizieren.ts`, …, `gleichungen-umformen.ts`, …, `funktionen-steigung-und-graph.ts`, …, `geometrie-parallelogramm.ts`, …), `index.ts`, `formulas.ts`, `markup.ts`, `functionFigure.ts`, `geometryExample.ts`, `types.ts`, `poly.ts` |
| `src/practice/` | `session.ts`, `equationSession.ts`, `functionSession.ts`, `functionDrawing.ts`, `intersectionSession.ts`, `geometrySession.ts`, `geometryDrawing.ts`, `constructionSession.ts`, `progress.ts`, `useSubtopicProgress.ts` |
| `src/theme/` | `theme.ts`, `useTheme.ts` |
| `src/components/` | `Layout`, `Breadcrumb`, `ThemeToggle`, `Practice`, `EquationPractice`, `EquationEntry`, `EquationWork`, `EquationFeedbackMessage`, `FunctionPractice`, `IntersectionPractice`, `GeometryPractice`, `GeometryGrid`, `GeometrySolutionSteps`, `ConstructionPractice`, `ConstructionSolutionSteps`, `angleKeys.ts`, `FunctionExamplePlane`, `FunctionSolutionSteps`, `functionKeys.ts`, `geometryKeys.ts`, `MathInput`, `PracticeProgress`, `SeriesSummary`, `SkillPath`, `Chip`, `InputEcho`, `SolutionSteps`, `EquationSolutionSteps`, `Tex`, `RichText`, `FormulaList`, `WorkedExampleCard` |
| `src/components/cards/` | `CardDeck`, `CardPath`, `CardWidgetView`, `ChoiceQuestionView`, `TermQuestionView`, `QuestionStatus`, `TermStepsView`, `AreaModelView`, `BalanceView`, `EquationStepsView`, `LineSlidersView`, `SlopeTriangleView`, `LinePointsView`, `ValueTableView`, `TwoLinesView`, `ShapeSlidersView`, `ShapePointsView`, `ShearView`, `DecomposeView`, `AngleSumView`, `ProtractorView`, `TearCornersView`, `ConstructionStepsView`, `pieceMotion.ts` |
| `src/components/plane/` | `CoordinatePlane` |
| `src/components/shapes/` | `ShapeFigure`, `ShapeDrawing`, `AngleFigure`, `AngleMarkDrawing` |
| `src/components/construction/` | `ConstructionBoard`, `ConstructionSheet`, `SetSquareShape`, `SetSquareLens` |
| `src/pages/` | `Home`, `SubtopicPage`, `FormulaSheet`, `NotFound`; `dev/` mit der Kartendemo, der Koordinatensystem-Demo, der Figuren-Demo und der Konstruktions-Demo |
| `src/index.css` | Design-Tokens beider Themes und alle Styles (eine Datei) |
| `src/test/` | Testumgebung (`setup.ts`, jest-dom) und Testhilfe `matchMedia.ts` (`mockReducedMotion`) |

Tests liegen neben dem Code (`*.test.ts` bzw. `*.test.tsx`).

## Katalog und Routing

`src/catalog.ts` ist die einzige Quelle der Struktur: `Area` → `Topic` (mit `grade`, der Klasse) → `Subtopic`. Startseite, Navigation, Breadcrumb, Fußzeile und Formelsatz werden daraus abgeleitet. Hilfen: `allSubtopics`, `findSubtopic`, `subtopicPath`, `gradesOf`, `filterByGrade`, `gradeLabel`. Bereiche richten sich nach den Inhaltsfeldern des KLP NRW.

Der **Pfad `bereich/thema/teilthema`** ist überall derselbe Schlüssel: die Route (mit führendem Slash), die `SubtopicId` im Mathe-Kern, die Deck-Id der Karten, der Schlüssel für Inhalte und Fortschritt. `SubtopicId` ist nur als Muster `${string}/${string}/${string}` typisiert; welche Ids es gibt, entscheiden der Katalog und die Generator-Register. `SubtopicId` bezeichnet wie `Subtopic` im Katalog die Teilthema-Ebene, `Topic` die Thema-Ebene.

Routen (`routes.tsx`, alle unter `Layout`):

| Route | Seite |
|---|---|
| `/` | `Home`: Teilthemen nach Bereich und Thema, Klassen-Badge, Filter (`?klasse=8`) |
| `/formelsatz` | `FormulaSheet` |
| `/:area/:topic/:subtopic` | `SubtopicPage`; ein Pfad, der nicht im Katalog steht, liefert `NotFound` |
| `/dev/karten`, `/dev/koordinaten`, `/dev/figuren`, `/dev/konstruktion` | Karten-, Koordinatensystem-, Figuren- und Konstruktions-Demo, nur bei `import.meta.env.DEV`; im Build fehlen die Routen samt Modulen |
| `*` | `NotFound` |

`createBrowserRouter(routes, { basename: import.meta.env.BASE_URL })`. Lokal ist `BASE_URL` gleich `/`, in der CI `/<repo>/` (Variable `BASE_PATH` in `vite.config.ts`). Es gibt keine Weiterleitungen alter Routen.

Auf GitHub Pages gibt es kein serverseitiges Routing. Die CI kopiert deshalb `dist/index.html` nach `dist/404.html`. Direktlinks funktionieren, der HTTP-Status ist aber 404.

## Mathe-Kern für Terme (`src/math`)

Einstieg ist `src/math/index.ts`.

- **Eingabe:** `parser.ts` liest Terme in Schulschreibweise (`2x`, `3(x+1)`, `^2` und `²`, `·`/`*`/`×`, `:` und `/`, Dezimalkomma, echtes Minus `−`). Vorzeichen stehen nur am Anfang bzw. nach `(`. `parse` wirft `TermError`; `readTerm` fängt das ab und liefert `{ ok, … }`.
- **Normalform:** `polynomial.ts` und `normalize.ts` bringen einen Term in ein kanonisches Polynom (`Polynomial`, Koeffizienten als `Rational`). Zwei Terme sind gleichwertig, wenn ihre Polynome gleich sind (`areEquivalent`).
- **Prüfung:** `checkAnswer(task, input)` prüft zuerst Äquivalenz, dann die verlangte Form (`form.ts`: `expanded` oder `factored`). Ergebnis: `correct`, `wrong`, `wrong-form` (mit `hint.code` und deutschem `hint.message`) oder `invalid` (mit `error.code`, `error.message`, `error.position`, `error.length`). `checkAnswer` nimmt jeden `AnswerKey` (`expected`, `form`), nicht nur `Task`; so prüfen auch die Term-Fragen der Karten.
- **Ausgabe:** `toLatex` für KaTeX, `toText` für Klartext (wieder einlesbar).
- **Aufgaben:** `tasks/` enthält je Teilthema einen Generator (`expand.ts`, `binomial.ts`, `factor.ts`). `generators` ist die Tabelle `SubtopicId → Generator`, `SUBTOPIC_IDS` wird daraus abgeleitet. `generateTask` und `generateSeries` vermeiden Wiederholungen über `task.key`. Jede `Task` trägt `instruction`, `prompt`, `steps[]` (Musterlösung), `solution`, `key` und `form`. `build*Task`-Funktionen erzeugen dieselben Aufgaben mit festen Zahlen für Beispiele.
- **Zufall:** `Rng` ist eine Funktion `() => number`. In der App ist es `Math.random`, in Tests `createRng(seed)`.

Aufgaben haben nur ganzzahlige Koeffizienten; Variablen sind `x`, `y`, `a`, `b`.

## Mathe-Kern für Gleichungen (`src/math/equations`)

Über `src/math/index.ts` re-exportiert (`export * from './equations'`). Eine Gleichung wird Zeile für Zeile gelöst; die Antwort ist kein einzelner Term. Deshalb gibt es eigene Typen, Prüfungen und Generatoren.

- **Typen** (`types.ts`): `Equation` (`left`, `right` als `Expr`); `Operation` ist `{ kind: 'add' | 'subtract' | 'multiply' | 'divide', operand }`, `{ kind: 'simplify' }` („Term umformen“) oder `{ kind: 'swap' }` („⇄“); `SolutionSet` ist `single` (`value`), `empty` oder `all`; `EquationTask` trägt `topic`, `variant`, `key`, `instruction`, `variable`, `equation`, `steps[]` (je `operation`, `equation`, `note`), `solutionSet`, `solutionNote`. Ein Schritt bedeutet: `operation` auf die Zeile davor angewandt ergibt `equation`.
- **Lesen:** `readEquation(input)` (genau ein `=`), `readOperation(input)` (`| + 3x`, `| - 5`, `| · (-2)`, `| : 4`, `⇄`, `T` oder `Term umformen`; der Strich ist optional; Summen als Operand nur in Klammern) und `readSolutionSet(input)` (`L = {3}`, `L = { }`, `L = ℚ`, auch `Q` und `∅`, auch ohne `L =`). `readOperation` trennt `reason: 'invalid'` (nicht lesbar) von `'not-allowed'` (lesbar, aber keine zulässige Umformung: Mal oder geteilt durch einen Term mit x, durch 0, nichtlinear; jeweils mit deutschem Hinweis).
- **Prüfen:** `checkStep(previous, operation, input)` → `correct` (mit der geparsten `equation` für die nächste Zeile), `wrong` (`left` und `right` je Seite, `keepsSolutions`: Zeile hat noch dieselbe Lösungsmenge, passt aber nicht zur angegebenen Umformung, z. B. zwei Schritte auf einmal) oder `invalid`. `checkSolutionSet(task, input)` → `correct`, `wrong` (`given`) oder `invalid`. Jede Seite wird für sich auf Äquivalenz zu „alte Seite ∘ Umformung“ geprüft; wie weit zusammengefasst ist, spielt keine Rolle. `equationForm(equation)` unterscheidet `solved` (`x = c`), `solved-swapped` (`c = x`), `statement` (`3 = 5`) und `open`.
- **Ausgabe:** `equationToText/Latex`, `operationToText/Latex`, `solutionSetToText/Latex`; der Text ist wieder einlesbar.
- **Musterlösung:** `solveStepByStep(equation)` löst Klammern auf, ordnet und fasst zusammen (je „Term umformen“), tauscht die Seiten, falls die Variable nur rechts steht, bringt die Variablen-Terme nach links und die Zahlen nach rechts und teilt durch den Koeffizienten (bei −1 mit `| · (-1)`). Sie endet mit `x = c` oder einer Aussage ohne Variable.
- **Generatoren** (`tasks.ts`): `equationGenerators` (Tabelle `SubtopicId → Generator`) und `EQUATION_SUBTOPIC_IDS` daraus. `buildEquationTask(topic, left, right)` erzeugt eine Aufgabe mit festen Zahlen (für Beispiele); `generateEquationTask` und `generateEquationSeries` verhalten sich wie bei Termen. Jede Aufgabe geht von einer ganzzahligen Lösung aus und rechnet die letzte freie Zahl daraus; Lösungen liegen in −9…9, alle Zahlen in der Rechnung unter 100 (`hasSmallIntegers`).

## Mathe-Kern für Funktionen (`src/math/functions`)

Über `src/math/index.ts` re-exportiert. Lineare Funktionen `f(x) = mx + n` mit ganzzahligen m und n; die Antworten sind Funktionsgleichungen, Punkte, Funktionswerte, Nullstellen, gezeichnete Geraden und Schnittpunkte. Dateien: `types.ts`, `read.ts`, `check.ts`, `analysis.ts`, `print.ts`, `tasks.ts`.

- **Typen:** `LinearFunction` (`name` „f“ oder „g“, `m`, `n` als `Rational`), `Point` (`x`, `y`), `LineThroughPoints` (`function` | `vertical` | `same-point`), `FunctionZero` (`single` | `none` | `all`), `Intersection` (`point` | `parallel` | `identical`), `FunctionSolutionLine` (`text`, `latex`, `note?`).
- **Lesen** (`read…` ohne Ausnahme, `parse…` wirft `TermError`): `readFunction` (`f(x) = 2x - 3`, `y = …` oder nur der Term; andere Variable als x → `wrong-variable`), `readPoint` (`P(2|5)`, `(2|5)`, `P(2;5)`; ein Komma als Trenner wird mit Hinweis abgelehnt, weil es das Dezimalkomma ist), `readFunctionValue` (`f(2) = 5`, auch Ketten `f(2) = 3·2 - 1 = 5`).
- **Prüfen:** `checkFunction` (Äquivalenz und Form; bei falscher Antwort getrennt Steigung und Achsenabschnitt), `checkPoint` (Koordinaten müssen ausgerechnet sein), `checkDrawnLine(fn, p, q)` (nur die Gerade zählt, nicht die gewählten Punkte; `vertical` und `same-point` sind keine Antwort), `checkFunctionValue`, `checkZero` (`N(z|0)`, `x = z` oder die Antwort „keine Nullstelle“) und `checkIntersection` (Punkt, „parallel“ oder „identical“).
- **Analyse:** `valueAt`, `isOnGraph`, `slopeFromPoints`, `lineThroughPoints`, `zeroOf`, `intersect` (löst `mx + n = m'x + n'` mit `solveEquation`), `substitute` (setzt eine Zahl ein, z. B. `3·2 - 1`).
- **Ausgabe:** `functionToText/Latex`, `pointToText/Latex` (`P(2|-3)`, der Text ist wieder einlesbar), `numberToText/Latex`.
- **Aufgaben:** `FunctionTask` ist eine Union über `kind`: `read-equation`, `draw-graph`, `from-point-slope`, `from-two-points`, `point-test`, `zero`, `intersection`. Jede Aufgabe trägt `fn`, `instruction` und `steps` (Musterlösung als `FunctionSolutionLine`); wo eine Gleichung zu lösen ist (n bestimmen, Nullstelle, Gleichsetzen), steht zusätzlich eine `EquationTask` aus `buildEquationTask` in `equation`, damit sie wie in Einheit 2 Zeile für Zeile geübt werden kann. `build…Task` erzeugen Aufgaben mit festen Zahlen (für Beispiele).
- **Generatoren:** `functionGenerators`, `FUNCTION_SUBTOPIC_IDS`, `generateFunctionTask`, `generateFunctionSeries`. Alle Punkte liegen im Fenster `FUNCTION_WINDOW` (−8…8), alle Zahlen sind ganz.

## Mathe-Kern für Geometrie (`src/math/geometry`)

Über `src/math/index.ts` re-exportiert. Flächeninhalt und Umfang von Parallelogramm, Dreieck, Raute und Trapez; Längen in cm, ganz oder mit ,5 (intern `Rational`). Die Antworten sind Rechenketten mit Einheit, eingesetzte Formeln und Punkte im Gitter. Dateien: `types.ts`, `formulas.ts`, `figures.ts`, `calculation.ts`, `substitution.ts`, `polygon.ts`, `drawing.ts`, `attempt.ts`, `tasks.ts`.

- **Typen:** `ShapeKind` (`parallelogram`, `triangle`, `rhombus`, `trapezoid`), `Letter` (a–h: g Grundseite, h Höhe, a–d Seiten, e und f Diagonalen der Raute), `Measures` (Länge je Buchstabe), `Quantity` (`area` | `perimeter`), `Unit` (`cm` | `cm²`), `TaskFigure` (`shape`, `vertices` A, B, C(, D) gegen den Uhrzeigersinn, `labels` mit gegebenen und gesuchten Längen, `diagonals`). Die Höhe führt immer von D (Parallelogramm, Trapez) bzw. C (Dreieck) auf die Gerade AB und kann außerhalb von AB enden.
- **Formeln** (`formulas.ts`): `areaFormula`, `perimeterFormula`, `formulaFor`. Fläche: Parallelogramm `g·h`, Dreieck `g·h/2`, Raute `e·f/2`, Trapez `(a + c)·h/2`. Umfang: `2·(a + b)`, `a + b + c`, `4·a`, `a + b + c + d`. `calculationChain` baut die Musterkette (Formel → eingesetzt → innere Summen → Ergebnis), `insertMeasures` setzt Längen ein, `calculationToText/Latex` und `withUnit/withUnitLatex` geben sie aus.
- **Dezimalausgabe:** `PrintOptions` (`numbers: 'fraction' | 'decimal'`) geht an `toText`/`toLatex` und an die Printer der Gleichungen (`equationToText/Latex`, `operationToText/Latex`, `solutionSetToText/Latex`), an `solveStepByStep` und `buildEquationTask`. Mit `decimal` erscheinen endliche Dezimalbrüche mit Komma (`7,5`, LaTeX `7{,}5`), alles andere bleibt Bruch. Ohne Option ist die Ausgabe unverändert (die alten Themen zeigen weiter Brüche). `EquationTask.numbers?: 'decimal'` markiert Aufgaben, die so gedruckt werden; die Oberfläche übergibt dann `DECIMAL` an die Printer. Falle: `.map(toText)` übergibt den Index als Option, also `.map((e) => toText(e))`. Das Einlesen von `7,5` und `7.5` ging schon vorher.
- **Rechenkette** (`calculation.ts`): `parseCalculation` liest die Größe links (`A`, `u` oder eine Länge a–h) mit einem eigenen Leser **vor** dem Term-Parser, weil dieser Großbuchstaben faltet (`A` würde `a`). `checkCalculation(key, input, unit | null)` prüft in dieser Reihenfolge: unlesbar, fremder Buchstabe oder getippte Einheit → `invalid`; keine Einheit gewählt → `missing-unit` (kein Versuch); erstes falsches Glied → `wrong` (mit `value`, `unit`, `result`, `consistent` und der Stelle `at`); dann Formhinweise → `wrong-form` (`missing-quantity`, `wrong-quantity`, `unevaluated-result`, `decimal-result` für einen Bruch statt einer Dezimalzahl, `missing-calculation` für „A = 12“ ohne Rechnung); sonst `correct`. Alle Glieder müssen gleich sein, das letzte muss ausgerechnet sein. Buchstaben der Figur werden mit den Maßen eingesetzt. `resultForm(expr)` unterscheidet Zahl, Bruch und nicht ausgerechnet.
- **Einsetzen** (`substitution.ts`): Bei Rückwärts-Aufgaben setzt man zuerst die Formel in der gesuchten Größe ein (`12 = 6 · h : 2`). `checkSubstitution(key, input)` → `correct` (jede Seite äquivalent zur erwarteten, auch mit getauschten Seiten, auch `12 = 3h`), `wrong` (lesbar, aber andere Lösung), `wrong-form` (`not-substituted-only`: dieselbe Lösung, aber nicht eingesetzt, z. B. `h = 4` oder `24 = 6h`) oder `invalid` mit einem Hinweis wie „Setze für g die Zahl 6 ein.“
- **Polygone** (`polygon.ts`, exakt mit `Rational`): `polygonArea`, `isSimplePolygon` (nicht entartet, nicht überschlagen), `classifyQuadrilateral` (`trapezoid`, `parallelogram`, `rhombus`), `areParallel`, `arePerpendicular`, `footOfPerpendicular`, `lineParameter`, `isOnLine`, `segmentsIntersect`, `exactDistance`.
- **Zeichnen prüfen** (`drawing.ts`): `checkFoot(task, F)` → `correct` (nur der exakte Fußpunkt) | `wrong` (`onLine`: F liegt auf der Geraden AB, `perpendicular`: die Höhe steht senkrecht). `checkDrawing(task, placed)` → `correct` | `wrong` (`shape`: Art der Figur, `area`: Fläche), beides exakt aus den Koordinaten; die Lage zählt nur, wo sie eindeutig ist. `drawnPolygon(task, placed)` liefert die Figur der Lernenden (beim Parallelogramm in `draw-area` mit C = B + (D − A)) für die gestrichelte Darstellung.
- **Aufgaben:** `GeometryTask` ist eine Union über `kind`: `area`, `perimeter`, `reverse` (Rückwärts), `draw-height`, `complete-shape`, `draw-area`. Jede trägt `topic`, `variant`, `key`, `instruction`, `shape` und `steps` (Musterlösung als `GeometrySolutionLine` mit `text`, `latex`, `note?`). `area` und `perimeter` tragen `figure` und `calculation` (`CalculationKey`), `reverse` zusätzlich `unknown`, `substitution` und `equation` (eine `EquationTask` mit `numbers: 'decimal'`, die Zeile für Zeile gelöst wird). Die Zeichenaufgaben tragen Gitterpunkte (`Point`) im Fenster `GEOMETRY_WINDOW` (x 0…12, y 0…10): `draw-height` die Ecken, die Grundseite und den Fußpunkt, `complete-shape` die gegebenen Ecken und die Lösung, `draw-area` die gegebenen Ecken, eine mögliche Lösung und die Fläche. `build…Task` erzeugen Aufgaben mit festen Zahlen (für Beispiele).
- **Generatoren:** `geometryGenerators`, `GEOMETRY_SUBTOPIC_IDS`, `generateGeometryTask`, `generateGeometrySeries(topic, rng, { kinds? })`. Eine Serie hat 10 Aufgaben mit festen Plätzen je Teilthema (vier bis fünf Fläche, eine Umfang, zwei Rückwärts, zwei bis drei Zeichnen) statt einer Zufallsmischung. `kinds` wandelt Plätze anderer Arten in Flächenaufgaben um; die Übung nutzt seit Einheit 4 die ganze Serie. Zahlen: ganz oder auf ,5; Ergebnisse und Zwischenzahlen höchstens mit zwei Nachkommastellen.

## Mathe-Kern für Winkel und Konstruktionen (`src/math/construction`)

Über `src/math/index.ts` re-exportiert. Dateien: `types.ts`, `geometry.ts`, `triangle.ts`, `angleInput.ts`, `angleCalculation.ts`, `checks.ts`, `steps.ts`, `tasks.ts`.

- **Gleitkomma-Kern:** Anders als die Flächen-Geometrie rechnet dieses Modul nicht mit `Rational`, weil Kreisschnitte und Winkel wie 37° irrational sind. Punkte sind `Pt` (cm, y nach oben), Richtungen Grad gegen den Uhrzeigersinn ab der x-Achse. Verglichen wird mit `EPS_LENGTH` (0,01 cm) und `EPS_ANGLE` (0,01°), nur gegen Rundungsfehler: Die Werkzeuge rasten auf 0,5 cm und 1° ein, eine Rasterstufe daneben ist falsch. `Curve` ist `line`, `ray`, `segment`, `circle` oder `arc`; `intersectCurves` liefert 0 bis 2 Schnittpunkte.
- **Dreiecke** (`triangle.ts`): Bezeichnungen a = BC, b = CA, c = AB, α bei A, β bei B, γ bei C; der Außenwinkel heißt δ. `solveTriangle` → `unique`, `ambiguous` (SsW), `underdetermined` (WWW) oder `impossible`; dazu `triangleFromPoints`, `placeTriangle` und die Dreiecksarten.
- **Winkelketten:** `normalizeAngleInput` macht aus α–δ (auch `alpha` … `delta`) und `°` Term-Syntax gleicher Länge, sodass der Term-Parser unverändert bleibt und Fehlerpositionen stimmen. `checkAngleCalculation(key, input)` → `correct`, `wrong`, `wrong-form` oder `invalid`; `checkAngleValue` prüft einen gemessenen Winkel und erkennt die andere Skala und den inneren statt des überstumpfen Winkels.
- **Prüfungen an der Figur** (`checks.ts`): `checkDrawnAngle` (beide Seiten des gegebenen Schenkels sind richtig), `checkConstructedTriangle` (nur die gegebenen Stücke an den Ecken A, B, C; Lage und Drehsinn egal), `checkPerpendicularBisector`, `checkAngleBisector`.
- **Aufgaben:** `ConstructionTask` ist eine Union über `kind`: `angle-calculation`, `measure-angle`, `draw-angle`, `construct-triangle`, `perpendicular-bisector`, `angle-bisector`. Jede trägt `topic`, `variant`, `key`, `instruction`, `figure` (`ConstructionFigure`: benannte Punkte, Strecken, Gleichheitsstriche, Winkel) und `steps`. Ein `ConstructionStep` hat `text`, `latex?`, `note?` und `actions`: was gezeichnet wird. Daraus entstehen die Schrittliste der Musterlösung, das Widget `construction-steps` und das statische Blatt.
- **Generatoren:** `constructionGenerators`, `CONSTRUCTION_SUBTOPIC_IDS`, `generateConstructionTask`, `generateConstructionSeries(topic, rng, { kinds? })`; je Teilthema 10 feste Plätze, Blatt `CONSTRUCTION_SHEET` (12 × 10 cm). `build…Task` erzeugen Aufgaben mit festen Zahlen und werfen `RangeError`, wenn die Werte unmöglich sind oder die Figur nicht aufs Blatt passt.

### Fünf Register

Term-, Gleichungs-, Funktions-, Geometrie- und Konstruktions-Generatoren stehen bewusst in getrennten Tabellen (`generators`/`SUBTOPIC_IDS`, `equationGenerators`/`EQUATION_SUBTOPIC_IDS`, `functionGenerators`/`FUNCTION_SUBTOPIC_IDS`, `geometryGenerators`/`GEOMETRY_SUBTOPIC_IDS`, `constructionGenerators`/`CONSTRUCTION_SUBTOPIC_IDS`). `src/math/topics.ts` fasst sie zusammen: `ALL_SUBTOPIC_IDS`, `isTermSubtopic`, `isEquationSubtopic`, `isFunctionSubtopic`, `isGeometrySubtopic`, `isConstructionSubtopic` und die Typen `TermSubtopicId`, `EquationSubtopicId`, `FunctionSubtopicId`, `GeometrySubtopicId`, `ConstructionSubtopicId`, `AnySubtopicId`. Alles, was alle Teilthemen betrifft (Katalogtest, Inhalte, gespeicherter Fortschritt), nutzt `ALL_SUBTOPIC_IDS`; `SubtopicPage` wählt über Prüffunktionen die passende Übung.

## Koordinatensystem (`src/plane`, `components/plane`)

Ein wiederverwendbarer Baustein außerhalb von `src/cards`: Er ist kein Karten-Widget, sondern wird von den Geraden-Widgets, den Beispielen und der Funktions-Übung genutzt.

- **Logik** (`src/plane`, rein, ohne React): `PlaneWindow` (ganzzahlig, 0 auf beiden Achsen sichtbar, Spannweite 4 bis 20, Standard −8…8, gleicher Maßstab auf beiden Achsen), `PlaneLine` (`function` mit m und n oder `vertical`), `PointDrag` (`free`, `vertical`, `horizontal`, `on-line` mit optionalem `range`). Geometrie: `planeFrame`, `toView`/`fromView`, `clientToPlane`, `gridLines`, `axisTicks`, `clipLine` (Gerade auf das Fenster zuschneiden). Punkte: `snapPoint` (rastet schon beim Ziehen auf Gitterpunkte ein; belegte Punkte anderer ziehbarer Punkte sind gesperrt), `movePoint` (Tastatur), `placeAt` (Tippen). Texte mit echtem Minus (`pointLabelText`, `lineText`, `pointAnnouncement`, …). `planeWindowProblems` und `pointProblems` prüfen Daten für `validateDeck`.
- **Komponente** `CoordinatePlane` ist gesteuert: Sie zeigt nur die übergebenen `lines` und `points`; der Zustand liegt beim Aufrufer (`onPointChange`, optional `onPlace` für Tippen, `describe`, `overlay` als Render-Prop für eigene Zeichnung wie das Steigungsdreieck). Geraden tragen eine Beschreibung (`description`), damit ein Graph zum Ablesen die Gleichung nicht verrät.
- **Bedienung:** Maus und Touch über Pointer Events (`setPointerCapture`, `touch-action: none` nur an ziehbaren Punkten), Tastatur über Pfeile, Pos1/Ende und Bild↑/↓ (mit `preventDefault`). Ziehbare Punkte sind `role="slider"` (`aria-roledescription` „verschiebbarer Punkt“, `aria-valuetext` `x = …, y = …`). Eine Live-Region sagt Schritte, Ränder und gesperrte Punkte an. Keine Animation im Baustein.
- **Gitter für die Geometrie:** `axes={false}` zeigt ein reines Gitter ohne Achsen, Zahlen und Achsennamen (Fenster x 0…12, y 0…10, ein Kästchen = 1 cm; Name und Beschreibung nennen das, die Ansagen bleiben „x = 2, y = 3“). `polygons` (`PlanePolygonItem`: `points`, `tone?`, `dashed?`, `filled?`, `description`) zeichnet Vielecke über dem Gitter. `bounds` an den Bindungen `free`, `vertical` und `horizontal` begrenzt einen ziehbaren Punkt auf einen Teil des Fensters (ein dadurch gestoppter Tastaturschritt wird als „Grenze erreicht“ angesagt). `labelDirection` je Punkt setzt den Namen außerhalb des Fokusrings in eine Richtung; `vertexLabelDirections` aus `src/shapes` liefert die Richtungen für die Ecken einer Figur (ohne Angabe steht der Name oben rechts).
- **Demo:** `/dev/koordinaten` (`src/pages/dev/PlaneDemo.tsx`, nur im Dev-Server).

## Figuren (`src/shapes`, `components/shapes`)

Maßstäbliche Darstellung der Aufgabenfiguren (`TaskFigure`), gebaut wie das Koordinatensystem: reine Logik, dünne SVG-Schicht. Sie dient den Geometrie-Widgets, den Beispielen und der Übung.

- **Logik** (`src/shapes`, rein, rechnet in cm mit y nach oben; Gleitkomma nur zum Zeichnen): `layoutShape(figure)` → `ShapeLayout` mit `vertices`, `height` (Spitze, Fußpunkt, `outside`, `onVertex`, Verlängerung der Grundseite, rechter Winkel), `diagonals` (Raute: e = AC, f = BD mit rechtem Winkel in der Mitte), `labels` (Seiten, Höhe, Diagonalen und Eckennamen mit geschätzter Textbox), `bounds` und `description` (Text für Screenreader, z. B. „Dreieck ABC: Grundseite g = 6 cm, Höhe h gesucht. Die Höhe liegt außerhalb, auf der Verlängerung von AB.“). `shapeViewBox`, `shapeToView` (dieselbe Abbildung wie `toView` des Koordinatensystems).
- **Platzierung nach festen Regeln:** Seitenbeschriftungen waagerecht (nicht entlang schräger Seiten gedreht) außen an der Seitenmitte, Buchstabe kursiv („g = 6,5 cm“), gesuchte Länge „h = ?“ in Akzentfarbe; Eckennamen A–D außen auf der Winkelhalbierenden; die Höhe gestrichelt mit Fußpunkt und rechtem Winkel (0,4 cm), die Beschriftung innen, wenn sie passt, sonst außen. Die Verlängerung der Grundseite erscheint nur, wenn der Fußpunkt außerhalb von AB liegt, dünn gestrichelt und 0,5 cm über den Fußpunkt hinaus. Eine Kollisionsprüfung zwischen Beschriftungen gibt es nicht; ein Halo in Hintergrundfarbe hält Text lesbar.
- **Maßstab:** fest, 1 cm = 20 SVG-Einheiten (`SHAPE_UNIT`, wie `UNIT` des Koordinatensystems) und bei voller Größe 25 px je cm (`max-width` aus der viewBox; auf schmalen Schirmen kleiner).
- **Komponenten:** `ShapeFigure` (eigenes `<svg role="img">` mit der Beschreibung; `bounds?` für einen festen Rahmen, wenn sich die Figur ändert) und `ShapeDrawing` (SVG-Gruppe mit `variant` `figure` | `attempt` (gestrichelt in `danger`, ohne Füllung), `outline?` (ohne Umriss und Eckennamen, als Overlay über einem Gitter) und `decorative?`). CSS `.shape-*` in `src/index.css`, nur Tokens.
- **Demo:** `/dev/figuren` (`src/pages/dev/ShapesDemo.tsx`, nur im Dev-Server): alle Figuren in allen Lagen (Höhe innen und außen, halbe Zahlen, Umfang, rückwärts) und zwei Gitter ohne Achsen.

## Konstruktionsbrett (`src/construction`, `components/construction`)

Das Blatt für Messen, Zeichnen und Konstruieren (12 × 10 cm, Karopapier nur zur Orientierung), gebaut wie die anderen Bausteine: reine Logik, dünne SVG-Schicht.

- **Zustand** (`board.ts`): `BoardState` (`objects` in Zeichenreihenfolge, gegebene zuerst, `past` für Rückgängig). Objekte sind `point`, `segment`, `line`, `ray`, `circle` sowie die Marken `angle` und `equal` (keine Kurven, keine Fangpunkte). `createBoard(figure)` übernimmt eine `ConstructionFigure`; `addToBoard` nimmt einen `Draft` an oder lehnt ihn ab; „Alles löschen“ setzt auf die Startfigur zurück und lässt sich rückgängig machen.
- **Fangpunkte** (`snapPoints`): benannte Punkte, Streckenenden und alle Schnittpunkte; zusammenfallende zählen einmal, der Name gewinnt. Keine Gitterpunkte. Raster (`snap.ts`): Längen und Radien 0,5 cm, Richtungen 1°.
- **Werkzeuge** (`cursor.ts`): Lineal, Gerade, Zirkel (voller Kreis), Geodreieck, Punkt benennen. `keyStep` (Tastatur) und `aimCursor` (Zeiger) liefern den nächsten `BoardCursor` und gegebenenfalls einen `Draft`; `actions.ts` wendet ihn an und liefert die Ansage (`texts.ts`).
- **Geodreieck** (`setSquare.ts`): verkleinert (Nullkante 10 cm, Skala 0–180° in zwei Reihen). Anlegen auf einen Fangpunkt, Drehen (rastet auf Linien ein), dann die Markierung setzen: Es entstehen ein Strahl und ein Winkelbogen in einem Schritt. Der Modus `read` zeichnet nichts und dient dem Messen. Unter dem Blatt zeigt eine Lupe die Skala an der Markierung.
- **`ConstructionBoard`** ist gesteuert (`state`, `onChange`, `tools?`, `pointNames?`, `setSquare?`, `label?`); Werkzeug, Cursor und Ansage sind interner Zustand, deshalb bindet die Übung das Brett mit `key` je Aufgabe. Sind mehrere Namen aus `pointNames` frei, wählt man ihn in der Radiogruppe „Name“.
- **Bedienung:** Maus und Touch (ziehen oder zweimal tippen; `touch-action: none` auf dem ganzen Blatt), Tastatur (`role="application"`: Pfeile wählen Fangpunkt, Länge, Richtung oder Radius, Enter bestätigt, Escape bricht ab). Jede Änderung wird angesagt; eine versteckte Liste „Auf dem Blatt“ nennt alle Objekte.
- **`ConstructionSheet`** zeigt eine fertige Konstruktion statisch (Beispiele, Musterlösung); `attempt` legt die Objekte der Lernenden gestrichelt in `danger` darüber.
- **Winkelbögen und Namen:** `src/shapes/angleMarks.ts` platziert Bögen und Beschriftungen („α = 50°“, „γ = ?“) mit Prüfung auf Überdeckung; `AngleFigure` ist die statische Winkelfigur, `AngleMarkDrawing` zeichnet die Bögen auch in Brett und Widgets. `marks.ts` rückt Punktnamen von Linien und Winkelbögen weg (Kreise sind kein Hindernis).
- **Demo:** `/dev/konstruktion` (`src/pages/dev/ConstructionDemo.tsx`, nur im Dev-Server).

## Karten (`src/cards`, `components/cards`)

Erklärungen sind Kartenfolgen (ähnlich brilliant.org): Eine Karte zur Zeit, je Karte Text, höchstens ein interaktives Element und meist eine Zwischenfrage. Alles ist reine Daten, damit Node-Tests jede Folge prüfen können.

### Datenmodell (`types.ts`)

- `Deck`: `id` (der `SubtopicId`-Pfad) und `cards`.
- `Card`: `id` (stabil, Kleinbuchstaben und Bindestriche; der gespeicherte Stand bezieht sich darauf), `title`, `body` (Absätze als Markup), optional `widget` und `question`.
- `CardWidget` ist eine Union mit dem Diskriminator `kind`: `term-steps`, `area-model`, `balance`, `equation-steps`, `line-sliders`, `slope-triangle`, `line-points`, `value-table`, `two-lines`, `shape-sliders`, `shape-points`, `shear`, `decompose`, `angle-sum`, `protractor`, `tear-corners`, `construction-steps`.
- `CardQuestion`: `choice` (`prompt`, `options[]` mit `text`, genau eine mit `correct: true`, optional `feedback`; `explanation?`) oder `term` (`prompt`, `term?` groß angezeigt, `answer` als Musterlösung in Eingabesyntax, `form`, `variables?`, `explanation?`). Term-Fragen werden mit `checkAnswer` geprüft (`termQuestionKey` baut den Schlüssel).

### Zustand und Speicher

- `deck.ts` ist wie `session.ts` ein reiner Zustand: `DeckState` (`index`, `questions` je Karten-Id mit `resolved`, `misses`, `feedback`). Eine Karte ist erreichbar, wenn alle Karten davor erledigt sind (keine Frage oder Frage gelöst); erreichbar ist also immer ein Präfix der Folge (`lastReachable`). Bei Auswahl- und Term-Fragen gibt es beliebig viele Versuche. `wrong` und `wrong-form` zählen als Fehlversuch, `invalid` nicht. „Lösung anzeigen“ (`reveal`) gibt es erst nach einem Fehlversuch. Zwischenfragen zählen nicht in den Übungsfortschritt.
- `storage.ts` speichert unter `lemmio:cards` (Version 1) je Deck `{ current: Karten-Id, resolved: { Karten-Id: 'correct' | 'revealed' } }`. Antworten und Rückmeldungen werden nicht gespeichert. Unbekannte Karten-Ids werden beim Laden verworfen, die gespeicherte Position bleibt erreichbar. `useDeck(deck)` bindet Zustand und Speicher an React; die Komponente wird mit `key={deck.id}` eingebunden.
- `validate.ts`: `validateDeck(deck)` liefert Strukturfehler (Id-Format, doppelte Ids, leere Titel, Widget- und Fragenprobleme; jede Antwort einer Term-Frage muss ihre eigene Prüfung bestehen). `deckMarkup`, `deckTerms` und `deckLatex` liefern alle Texte, Terme bzw. LaTeX-Teile, die ein Deck außerhalb des Markups setzt. Die Inhaltstests rufen sie für jedes Deck auf.

### Oberfläche

`CardDeck` zeigt die aktuelle Karte mit Kartenleiste (`CardPath`, springt nur zu erreichten Karten), Zähler und „Zurück“/„Weiter“. Gesperrte Knöpfe tragen `aria-disabled` und nennen den Grund. ←/→ blättern, außer der Fokus liegt in einem Feld oder einer Radiogruppe. Der Fokus geht beim Blättern auf die Kartenüberschrift, nach gelöster Frage auf „Weiter“. Nach der letzten erledigten Karte erscheint der Abschlussblock (`finish`), auf der Themenseite der Link „Weiter zur Übung“. `CardWidgetView` wählt über `widget.kind` die Komponente; der `switch` ist erschöpfend, TypeScript meldet einen fehlenden Fall. Widgets, die Pfeiltasten selbst nutzen, rufen `preventDefault()` auf.

### Animation (`src/motion`)

Keine Animationsbibliothek. `animate(el, keyframes, options)` nutzt die Web Animations API; die Keyframes enden im CSS-Ruhezustand (kein `fill`). Ohne WAAPI, bei `prefers-reduced-motion` oder nach Abbruch ist die Animation sofort fertig. Dazu `ENTER`-Presets, `DURATION`, `delay`, `runSequence` und die Hooks `useReducedMotion` und `useSequencePlayer`. Bei reduzierter Bewegung zeigen die Widgets statt „Abspielen“ den Knopf „Alle zeigen“. In Tests setzt `mockReducedMotion` (`src/test/matchMedia.ts`) die Einstellung.

### Interaktive Elemente

| Widget | Zweck | Logik (rein) | Ansicht |
|---|---|---|---|
| `term-steps` | Term Schritt für Schritt umformen; jeder Schritt muss zum Start äquivalent sein | `validate.ts` | `TermStepsView` |
| `area-model` | Produkt zweier Summen als Rechteck mit Teilflächen | `areaModel.ts` | `AreaModelView` |
| `balance` | Gleichung als Waage | `balance.ts` | `BalanceView` |
| `equation-steps` | Gleichung Zeile für Zeile mit Umformung | `equationSteps.ts` | `EquationStepsView` |
| `line-sliders` | Gerade mit Reglern für m und n, optional Zielgerade | `lineSliders.ts` | `LineSlidersView` |
| `slope-triangle` | Steigungsdreieck („rechts“/„hoch“), entlang der Geraden ziehbar | `slopeTriangle.ts` | `SlopeTriangleView` |
| `line-points` | Gerade durch zwei ziehbare Punkte, Gleichung und Wertetabelle folgen | `linePoints.ts` | `LinePointsView` |
| `value-table` | y-Werte eintragen, Punkte erscheinen | `valueTable.ts` | `ValueTableView` |
| `two-lines` | zwei Geraden mit Schnittpunkt, parallel, identisch | `twoLines.ts` | `TwoLinesView` |
| `shape-sliders` | Maße einer Figur mit Reglern, Figur und Formel folgen | `shapeSliders.ts` | `ShapeSlidersView` |
| `shape-points` | ziehbare Ecken im Gitter, Grundseite, Höhe und Fläche folgen live | `shapePoints.ts` | `ShapePointsView` |
| `shear` | Scherung: obere Ecke waagerecht ziehen, die Fläche bleibt gleich | `shear.ts` | `ShearView` |
| `decompose` | Zerlegen und Verdoppeln in Schritten (mit Animation) | `decompose.ts` | `DecomposeView` |
| `angle-sum` | Dreiecksecke C ziehen, Winkel und Summe 180° folgen | `angleSum.ts` | `AngleSumView` |
| `protractor` | Schenkel unter dem Geodreieck drehen und ablesen | `protractor.ts` | `ProtractorView` |
| `tear-corners` | Ecken abreißen und an eine Gerade legen (mit Animation) | `tearCorners.ts` | `TearCornersView` |
| `construction-steps` | Konstruktion Schritt für Schritt (mit Animation) | `constructionSteps.ts` | `ConstructionStepsView` |

**`term-steps`** (`start`, `steps[]` mit `term` und `note?`, `label?`): „Nächster Schritt“/„Von vorn“, „Abspielen“/„Anhalten“ bzw. „Alle zeigen“.

**`area-model`** (`first`, `second`, `mode`, `lengths?`, `label?`): `first` ist die linke Kante (Zeilen), `second` die obere Kante (Spalten), je 1 bis 3 Summanden in Eingabesyntax. Modi: `expand` (Teilflächen aufdecken, dann zusammenfassen), `factor` (Teilflächen gegeben, Seiten aufdecken: Faktorisieren rückwärts), `explore` (maßstäblich, Längen per Griff ziehen, Zahlenprobe). Ohne `lengths` ist es eine Skizze, mit `lengths` maßstäblich (nur Summanden wie `3` oder `2x`); `explore` braucht `lengths` mit `min` und `max`. Negative Summanden sind abgeschnittene Streifen mit echter Geometrie; gleichartige Terme tragen Farbe und Symbol (●■▲◆). Die Griffe sind selbst `role="slider"` (Pfeiltasten, Pos1/Ende), Pointer Events mit `setPointerCapture`, `touch-action: none` nur am Griff. Teilflächen und Seiten sind Buttons. `areaModelProblems` prüft die Daten für `validateDeck`.

**`balance`** (`equation`, `mode`, `steps?`, `operations?`, `label?`): Ein Kästchen wiegt x, ein Gewicht 1, negative Terme sind Ballons. Die Neigung folgt der echten Lösung; das Kästchen zeigt nur „x“. Darum muss eine eindeutige Lösung ganzzahlig und ≥ 0 sein (Sonderfälle ohne oder mit unendlich vielen Lösungen gehen, die Waage ist dann nie oder immer im Gleichgewicht). Grenzen: je Seite höchstens 6 x-Stücke und 12 Einer. Zulässige Umformungen: `+ T`, `- T` (ganze Zahlen und ganzzahlige Vielfache der Variablen), `: n` für n = 2…6 (nur wenn sich alles gleichmäßig teilen lässt), `· (-1)` und `: (-1)`. Modus `steps` wendet vorgegebene Umformungen auf beide Seiten an; Modus `explore` bietet eine Palette, die Wahl „beide Seiten / nur links / nur rechts“ (native Radiogruppe) und „Rückgängig“. `applyMove` liefert `pans`, `frames` (Stücke kommen dazu, Paare werden markiert und heben sich auf) und eine Zusammenfassung oder eine Ablehnung (`not-divisible`, `no-room`) mit Hinweis. Die Grafik ist ein SVG mit `role="img"` und vollständiger Beschreibung; Balken und Schalen bewegen sich per CSS-`transform` mit Transition (bei reduzierter Bewegung aus). Die Musterlösungen aus `solveStepByStep` lassen sich nicht ungeprüft als `steps` übernehmen, weil „Term umformen“ und „⇄“ nicht darstellbar sind (`balanceProblems` simuliert alle Schritte).

**`equation-steps`** (`start`, `steps[]` mit `operation`, `equation`, `note?`, `solution?`, `label?`): `operation` steht in der Syntax von `readOperation` (`| - x`, `T`, `⇄`). Bei `+ − · :` erscheint zuerst eine Zwischenzeile mit der Umformung auf beiden Seiten (Operanden in Akzentfarbe), dann die zusammengefasste Zeile; „T“ und „⇄“ ergeben nur die neue Zeile. Am Ende steht die Schulnotation mit der Umformung neben jeder Zeile und der Lösungsmenge. `equationStepsProblems` prüft jeden Schritt mit `checkStep` und die Lösungsmenge gegen `solveEquation`; `describeFrame` liefert den Text der Live-Region.

**Geraden-Widgets** (alle auf `CoordinatePlane`, ohne Animation, nur ganze Zahlen in den Daten; gemeinsame Felder `name?` (Standard `f`), `window?`, `label?`; gemeinsame Logik in `lineCommon.ts`):

- `line-sliders` (`m`, `n` je `{ value, min?, max? }`, `vary?`, `target?`): native `<input type="range">`; Regler, die nicht variieren, entfallen. Die Gleichung steht im `aria-valuetext`. Mit `target` erscheint eine gestrichelte Zielgerade, „Geschafft“ sperrt aber nichts.
- `slope-triangle` (`m` ≠ 0, `n`, `at?`, `run?`, `resizable?`): Das Dreieck liegt immer vom linken Punkt aus („rechts“ > 0, „hoch“ kann negativ sein) und ist ein `overlay` des Koordinatensystems. Die Punkte sind `on-line` gebunden.
- `line-points` (`points`, `table?`, `target?`): zwei freie Punkte; Bruchsteigungen werden gekürzt gezeigt, eine senkrechte Gerade ist „keine Funktion“.
- `value-table` (`m`, `n`, `table?`, `given?`, `show?`): Textfelder mit Prüfung bei Enter und beim Verlassen. Nur ein ausgerechneter, richtiger Wert setzt den Punkt; falsche Werte erzeugen keinen Punkt.
- `two-lines` (`f`, `g` als Zahlen oder Term, `vary?`, `gRange?`, `equate?`, `names?`): Schnittpunkt S auch mit Bruchkoordinaten (KaTeX); parallel und identisch als Statustext.

**Figuren-Widgets** (Geometrie; Längen in cm, ganz oder mit ,5):

- `shape-sliders` (`shape`, `quantity?` Fläche oder Umfang, `measures`, `offset?`, `label?`): `measures` nennt genau die Buchstaben der Formel; eine Zahl ist fest, ein Objekt `{ value, min?, max? }` ein Regler (Schritt 0,5, Standard 1…10, Längen 1…12). `offset` (Vielfaches von 0,5) verschiebt die Oberseite bzw. die Spitze; `offset: 0` ergibt ein Rechteck bzw. ein rechtwinkliges Dreieck. `ShapeFigure` mit festem Rahmen aus den Reglerenden, darunter die Formel mit eingesetzten Zahlen; das Ergebnis steht im `aria-valuetext`, eine eigene Live-Region gibt es nicht. `shapeSlidersProblems` stellt sicher, dass **jede** Reglerstellung eine Figur ergibt (Trapez c < a, Dreiecksungleichung).
- `shape-points` (`shape`, `vertices`, `target?`): Die Ecken liegen im Gitter 0…12 × 0…10 und sind teilweise ziehbar (`MOVABLE_VERTICES`); die Bindungen halten die Figur gültig: Grundseite AB immer waagerecht (damit h ganzzahlig bleibt), beim Parallelogramm folgt C (C = B + D − A), beim Trapez bleibt C auf der Parallelen zu AB, bei der Raute sind die Diagonalen achsenparallel mit gemeinsamem Mittelpunkt und geraden Längen. g, h und A folgen live, bei einer Höhe außerhalb steht ein Hinweis. Mit `target` (Fläche, Vielfaches von 0,5, erreichbar) gibt es ein Ziel, das „Weiter“ nicht sperrt.
- `shear` (`shape` `parallelogram` | `triangle`, `vertices`): Nur die obere Ecke lässt sich waagerecht ziehen (Parallelogramm D, C folgt; Dreieck C). Die Parallele zu AB ist gestrichelt eingezeichnet, beim Parallelogramm zusätzlich das Rechteck g × h zum Vergleich; Status „Rechteck“ bzw. „rechtwinklig“. Ohne Animation.
- `decompose` (`shape`, `measures`, `offset?`): feste Maße, drei Schritte mit Animation (Verschieben und Drehen um 180°, `DURATION.move` = 700 ms). Parallelogramm: an der Höhe schneiden, das Dreieck um g verschieben, Rechteck. Dreieck und Trapez: eine Kopie um 180° um die Mitte M von BC drehen, Parallelogramm, Hälfte. Raute: Rechteck e × f, die vier Dreiecke in die Ecken drehen, Hälfte. Die Rechnung steht als Zeilen darunter („Parallelogramm: g·h = …“). Bedienung wie `term-steps`; jedes Bild höchstens 16 cm breit (`decomposeProblems`). Teilstücke werden nicht per Drag & Drop bewegt.

**Winkel-Widgets** (Winkel in ganzen Grad):

- `angle-sum` (`start` mit α und β, `c?`, `target?`, `label?`): AB ist fest, C ist ziehbar und rastet so ein, dass α und β ganze Grad sind; jeder Winkel hat mindestens 10°. Pfeiltasten bewegen C, Pos1 setzt zurück.
- `protractor` (`start`, `first?` `right` | `left`, `switchable?`, `target?`, `label?`): Das Geodreieck liegt fest auf S; `first` bestimmt, welche Zahlenreihe zählt. Der Schenkel SQ ist drehbar (1° bis 179°).
- `tear-corners` (`angles` mit α und β, `c?`, `label?`): drei Schritte: abreißen, α und β anlegen, γ um 180° gedreht in die Lücke; jeder Winkel hat mindestens 20°.
- `construction-steps` (`construction`, `label?`): `triangle` (SSS, SWS, WSW mit `given`), `perpendicular-bisector` (`length`) oder `angle-bisector` (`value`). Die Schritte kommen aus den Buildern des Mathe-Kerns (`task.steps`), also dieselben wie in der Musterlösung. Bei reduzierter Bewegung „Alle zeigen“.

Neue Widget-Arten: [Anleitung](neue-einheit.md#neue-widget-art).

### Demo

`/dev/karten` (`src/pages/dev`, nur im Dev-Server) zeigt eine Beispielkarte je Widget und Modus. Der Test in `routes.test.tsx` nimmt die Kartenzahl aus dem Demo-Deck.

## Inhalte (`src/content`)

`subtopicContent[subtopicId]` ist ein `SubtopicContent`: `cards` (die Kartenfolge), `examples` (Titel, `task`, optional `comment`) und `formulaIds`. `subtopicContent` ist mit `satisfies Record<SubtopicId, SubtopicContent>` typisiert; `findContent(id)` gibt für unbekannte Ids `undefined` zurück.

- **Beispiele:** `WorkedExample.task` ist ein `ExampleTask`: eine `Task` (Terme), eine `EquationTask`, eine `FunctionTask`, eine `ConstructionTask` (`isConstructionTask`) oder eine `GeometryExampleTask` (`area`, `perimeter` oder `reverse`; Zeichenaufgaben sind keine Beispiele). `isFunctionTask`, `isGeometryTask` (`'shape' in task`) und `isEquationTask` unterscheiden; Funktions- und Rückwärts-Aufgaben tragen auch eine `equation`, `isEquationTask` schließt sie deshalb aus. `exampleTask(task)` in `geometryExample.ts` verengt die Ergebnisse der Geometrie-Builder auf `GeometryExampleTask`. Die Beispiele entstehen mit `build*Task` bzw. `buildEquationTask`, die Musterlösung kommt also aus dem Mathe-Kern. `WorkedExampleCard` zeigt Terme mit `SolutionSteps`, Gleichungen mit `EquationSolutionSteps` (Schulnotation: Umformung und Notiz neben der Zeile, letzte Zeile die Lösungsmenge), Funktionsaufgaben mit `FunctionExamplePlane` (statisches Koordinatensystem aus `functionExampleFigure`) und `FunctionSolutionSteps`, Geometrieaufgaben mit `ShapeFigure` und `GeometrySolutionSteps` (bei Rückwärts: Formel, eingesetzte Zeile, dann die Zeilen der Gleichung in Schulnotation mit Dezimalkomma, als Ergebnis `h = 4 cm`).
- **Markup:** `$…$` steht für einen Term in Eingabesyntax, auch als Kette mit `=` und `≠`; `markup.ts` setzt ihn über `toLatex`, Malpunkte aus der Quelle bleiben erhalten. Jede Kette in `$…$` wird als **Behauptung** geprüft: nie `$a = 3x$` als Zuordnung schreiben, sondern „$3x$ steht für $a$“; falsche Gleichungen nur mit `≠`.
- **Gleichungen im Text** (`$eq: …$`): eine Gleichung, eine Gleichung mit Umformung (`$eq: 3x + 2 = x + 8 | - x$`), eine Umformung allein (`$eq: | : 2$`, `$eq: | ⇄$`) oder eine Lösungsmenge (`$eq: L = {3}$`, `{ }`, `ℚ`). Sie werden gelesen und gesetzt, aber nicht als Behauptung geprüft. Gelesen wird mit `readEquation`, `readOperation` und `readSolutionSet`, die Seiten werden mit `termToLatex` gesetzt.
- **Funktionen im Text** (`$fn: …$`): eine Funktionsgleichung (`$fn: f(x) = 2x - 3$`), ein Funktionswert auch als Kette (`$fn: f(2) = 2·2 - 1 = 3$`), ein Punkt (`$fn: P(2|3)$`) oder ein Wert von m bzw. n (`$fn: m = (9 - 3)/(4 - 1) = 2$`). Gelesen mit `readFunction`, `readFunctionValue` und `readPoint` (`readFunctionSegment` in `markup.ts`); alle Glieder einer Kette müssen gleich sein, ob ein Funktionswert zu einer genannten Funktion passt, wird nicht geprüft. Buchstaben wie m und n gehen nicht (`f(0) = n` bleibt Klartext).
- **Geometrie im Text** (`$geo: …$`): eine Größenkette mit der Größe links (`A`, `u` oder eine Länge a–h), Gliedern in Buchstaben und Zahlen und optionaler Einheit am Ende (`$geo: A = g · h : 2 = 6 · 4 : 2 = 12 cm²$`; A → cm², sonst cm) oder eine Gleichung in einer Länge, auch mit Umformung (`$geo: 18 = 4,5h | : 4,5$`). Die Größe links wird vor dem Term-Parser gelesen (siehe Rechenkette); gesetzt wird mit Dezimalkomma, Malpunkte bleiben, `:` und `/` werden Bruchstrich. Glieder nur aus Zahlen müssen untereinander gleich sein, Glieder mit Buchstaben werden nur gesetzt (`readGeometrySegment` in `markup.ts`). Schreibfallen: Ein `$A$` oder `$A = g·h:2$` ohne Präfix würde der Term-Parser als `a` bzw. als falsche Identität werten; Dezimalzahlen stehen daher nur in `geo:` (nicht in `$…$`, `eq:` oder Antworten von Term-Fragen, dort würden sie als Bruch gesetzt); falsche Ketten in Auswahl-Optionen schreibt man als Klartext.
- **Winkel im Text:** Ein `$geo:`-Segment mit α–δ oder `°` ist eine Winkelkette (`$geo: γ = 180° − α − β = 180° − 50° − 60° = 70°$`, auch `$geo: α = γ$`). Glieder ohne Winkelnamen müssen gleich sein; gesetzt wird wie geschrieben, `:` bleibt Doppelpunkt.
- **Beispiele zu Winkeln und Konstruktionen:** Rechnen und Messen zeigen eine `AngleFigure`, Zeichnen und Konstruieren ein `ConstructionSheet`, jeweils mit `ConstructionSolutionSteps`.
- **Auswahlfragen** dürfen die Antwort nicht verraten: Werte in den Optionen als gleichartiger Klartext, und ein Widget auf der Karte zeigt die Antwort nicht an (ein Test prüft beides).
- **Formelsatz** (`formulas.ts`): `formulaSheets` ist eine Tabelle `"bereich/thema" → Gruppen`. Ein Eintrag (`SheetEntry`) ist eine `Formula` (Identität, `lhs` und `rhs`), eine `EquivalenceRule` (`from`, `to`, `condition?`), eine `SolutionSetRule` (`line`, `set`) oder ein `StatementEntry` (`latex`, `condition?`; nur gesetzt und mit KaTeX geprüft, nicht als Aussage nachgerechnet). `findFormula(id)` liefert jeden Eintrag, `allFormulas` nur die Identitäten, `allEntries` alle, `entryLatex` setzt einen Eintrag. `FormulaSheet` zeigt je Thema des Katalogs eine Sektion; Themen ohne Formeln fehlen. Die Geometrie-Gruppen „Flächeninhalt“ und „Umfang“ unter `geometrie/vierecke-und-flaechen` sind `StatementEntry`; ihr LaTeX kommt aus dem Mathe-Kern (`calculationToLatex` mit `formulaFor`), nicht aus Handarbeit.
- **Tests** (`content.test.ts`): Formel-Ids eindeutig; jede Identität wahr; jede Äquivalenzregel erhält die Lösungen (geprüft mit Zahlen); jede Lösungsmengen-Regel liest die richtige Menge ab; je Teilthema: gültiges Deck (`validateDeck`), beide Fragearten vorhanden, Term-Teilthemen mit Flächenmodell, Gleichungs-Teilthemen mit Waage und `equation-steps`, Funktions-Teilthemen mit einem Koordinatensystem-Widget, Flächen-Teilthemen mit einem Figuren-Widget (Parallelogramm mit `shear`, die anderen mit `decompose` für die eigene Figur), Winkel-Teilthemen mit ihren Widgets (`ANGLE_WIDGETS`), alle Terme und Gleichungen lesbar und mit KaTeX im strikten Modus setzbar, alle Behauptungen in `$…$` wahr, jedes Beispiel gehört zum Teilthema und seine Musterlösung gilt als richtig. Ein falscher Text lässt die CI scheitern.

## Übung (`src/practice`)

Es gibt sechs Übungskomponenten mit derselben Serienlogik. `SubtopicPage` wählt `Practice` für Term-Teilthemen, `EquationPractice` für Gleichungs-Teilthemen, `FunctionPractice` für die ersten drei Funktions-Teilthemen, `IntersectionPractice` für den Schnittpunkt, `GeometryPractice` für die Flächen-Teilthemen und `ConstructionPractice` für Winkel und Dreiecke (`isTermSubtopic`, `isEquationSubtopic`, `isTaskPracticeSubtopic`, `isIntersectionSubtopic`, `isGeometrySubtopic`, `isConstructionSubtopic`) und bindet sie mit `key={id}` an das Teilthema: Ein Wechsel startet eine frische Serie.

**Gemeinsam:**

- `SeriesState` in `session.ts` (`tasks`, `index`, `outcomes`) mit `isTaskFinished`, `isSeriesOver`, `countCorrect`, `finishedBetween`. Eine Serie hat `SERIES_LENGTH` = 10 Aufgaben; „Lösung anzeigen“ zählt als falsch.
- `progress.ts` und `useSubtopicProgress.ts`: Fortschritt je Teilthema (`answered`, `correct`, `lastSeries`) unter `lemmio:progress` (Version 1, ein Eintrag für alle Teilthemen aus `ALL_SUBTOPIC_IDS`). Beim Lesen wird validiert; kaputte oder fremde Daten fallen auf „leer“ zurück. Ist Speichern nicht möglich, zeigt die Übung eine Warnung und arbeitet im Speicher weiter. Ein neues Teilthema braucht keine Migration.
- Komponenten `PracticeProgress` (Fortschrittstext, Speicherwarnung, bestätigtes Zurücksetzen), `SeriesSummary` (Serienergebnis), `SkillPath`, `Chip`, `InputEcho`.

### Terme (`Practice`, `session.ts`)

`Session` (`tasks`, `index`, `outcomes`, `feedback`); Übergänge: `createSession`, `submitAnswer`, `revealSolution`, `nextTask`. `correct` und `wrong` beenden die Aufgabe und zeigen die Musterlösung; `wrong-form` und `invalid` zeigen nur einen Hinweis und erlauben einen neuen Versuch.

| Ergebnis | Klasse | Chips |
|---|---|---|
| `correct` | `.feedback-correct` | ✓ äquivalent, ✓ Form ok |
| `wrong` | `.feedback-wrong` | ✗ nicht äquivalent |
| `wrong-form` | `.feedback-form` | ✓ äquivalent, ✗ Form nicht ok |
| `revealed` | `.feedback-wrong` | keine |
| `invalid` | `.feedback-invalid` | keine (stattdessen markierte Eingabe) |

Die Eingabetasten ergeben sich aus den Buchstaben der Aufgabe (`MathInput`).

### Gleichungen (`EquationPractice`, `equationSession.ts`)

`EquationSession` (`tasks`, `index`, `outcomes`, `lines`, `feedback`); `lines` sind die akzeptierten Zeilen der aktuellen Aufgabe (`EquationLine`: `operation`, `equation`). Übergänge: `createEquationSession`, `submitLine`, `submitSolutionSet`, `revealEquationSolution`, `nextEquationTask`.

- `submitLine(session, operationInput, equationInput)` liest erst die Umformung (`readOperation`), dann die Zeile und prüft sie mit `checkStep` gegen die letzte akzeptierte Zeile (oder die Aufgabengleichung). Nur `correct` hängt eine Zeile an.
- `submitSolutionSet(session, input)` ist erst erlaubt, wenn die letzte Zeile gelöst ist (`canGiveSolutionSet`: `equationForm` ≠ `open`; `c = x` genügt, ohne „⇄“), sonst `not-solved`. Dann `checkSolutionSet`.
- **Wertung nur über das Ergebnis:** Zeilenfehler (`line-wrong`, auch mit `keepsSolutions`), nicht zulässige und unlesbare Eingaben lassen sich beliebig oft korrigieren und beenden nichts. Richtig ist die Aufgabe, wenn die Lösungsmenge stimmt und die Lösung nicht angezeigt wurde. Eine falsche, lesbare Lösungsmenge beendet die Aufgabe als falsch (`set-wrong`). „Lösung anzeigen“ geht jederzeit und zählt falsch.
- `EquationFeedback`: nicht final sind `line-correct`, `line-wrong`, `operation-invalid`, `operation-not-allowed`, `equation-invalid`, `not-solved`, `set-invalid`; final sind `set-wrong`, `correct`, `revealed`.
- **Oberfläche:** Liste „Deine Rechnung“ in Schulnotation (Umformung neben der Zeile davor; je akzeptierter Zeile die Chips „Umformung ok“ und „beide Seiten ok“; am Ende die Lösungsmenge mit Chip), darunter die Live-Region mit der Rückmeldung, dann `EquationEntry`. Das sind die Felder „Umformung“, „Neue Zeile“ (ein Formular, „Zeile prüfen“) und „Lösungsmenge“ (eigenes Formular, „Lösungsmenge prüfen“) sowie „Lösung anzeigen“. Eine Tastenreihe („Mathe-Tasten“) folgt dem Feld mit Fokus; Tasten behalten den Fokus im Feld. Die Tasten „Term umformen“, „⇄“, `{ }` und `ℚ` ersetzen den Feldinhalt, `L = {…}` setzt den Cursor in die Klammer. Der Fokus wandert per Effekt zum nächsten sinnvollen Feld. Nach Abschluss erscheint die Musterlösung (`EquationSolutionSteps`).

### Funktionen (`FunctionPractice`, `functionSession.ts`)

Gilt für `TASK_PRACTICE_SUBTOPIC_IDS` (Steigung und Graph, Funktionsgleichung aufstellen, Punktprobe und Nullstelle). `FunctionSession` (`tasks`, `index`, `outcomes`, `feedback`); Übergänge `createFunctionSession`, `submitFunctionAnswer`, `revealFunctionSolution`, `nextFunctionTask`.

- **Antwortarten** (`FunctionAnswer`, gewählt über `answerKind(task)`): `equation` (Text), `graph` (zwei Gitterpunkte, geprüft wird nur die Gerade), `point-test` (Rechnung plus ja/nein) und `zero` (Text oder die Taste „keine Nullstelle“). Eine Antwort der falschen Art ändert nichts.
- **Wertung:** Wie bei Termen beendet eine lesbare Antwort die Aufgabe, richtig oder falsch. `wrong-form`, `invalid`, fehlende Punkte, eine senkrechte Gerade, gleiche Punkte und eine fehlende Entscheidung erlauben einen neuen Versuch. Punktprobe: zuerst die Rechnung, dann die Entscheidung; richtig nur, wenn beides stimmt. „Lösung anzeigen“ zählt falsch.
- **Zeichnen:** `functionDrawing.ts` (`Drawing`, `startPoint`, `drawnLine`). Tippen setzt P, dann Q; beide Punkte sind ziehbar und per Tastatur bewegbar, „Punkt setzen“ ist der Weg für Tastaturnutzer. Die Gerade erscheint ohne Gleichung. Eine falsche Gerade steht in der Musterlösung gestrichelt neben der richtigen.
- **Eingabe:** `MathInput` mit eigenen Tasten (`keys`, `MathKey` in `functionKeys.ts`: `FUNCTION_KEYS`, `valueKeys(x)`, `ZERO_KEYS`, `POINT_KEYS`).
- Die Musterlösung zeigt `FunctionExamplePlane` und `FunctionSolutionSteps`.

### Schnittpunkt (`IntersectionPractice`, `intersectionSession.ts`)

Aufgaben wechseln zwischen zwei Formen (`intersectionMode`): ungerader Platz in der Serie **Ablesen** (Graphen von f und g ohne Gleichungen, Antwort `S(x|y)` oder eine Taste), gerader Platz **Rechnen**. Identische Geraden gibt es nur als Rechnen, weil im Graphen nur eine Gerade sichtbar wäre.

- `IntersectionSession` bettet eine `EquationSession` für `task.equation` ein; `submitIntersectionLine` ruft `submitLine` auf. `intersectionPhase` ist `lines` (Gleichung lösen, bis `equationForm` nicht mehr `open` ist), `value` (y mit `f(c) = …` ausrechnen, f oder g) oder `answer`. `answerOptions` bietet beim Ablesen Punkt und Tasten, beim Rechnen nach `x = c` nur den Punkt und nach einer Aussage nur die Tasten „kein Schnittpunkt“ und „unendlich viele“.
- **Wertung:** Zeilenfehler und unlesbare Eingaben sind unbegrenzt korrigierbar; „nicht ausgerechnet“ erlaubt einen neuen Versuch; eine lesbar falsche Rechnung, ein falscher Punkt oder eine falsche Taste beendet die Aufgabe als falsch.
- **Gemeinsame Bausteine mit der Gleichungs-Übung:** `EquationEntry` lässt das Feld „Lösungsmenge“ weg, wenn `onSubmitSolutionSet` und `setRef` fehlen; `EquationWork`, `EquationFeedbackMessage`, `Unreadable` und `equationFocus.ts` stammen aus `EquationPractice`.

### Geometrie (`GeometryPractice`, `geometrySession.ts`, `geometryDrawing.ts`)

Gilt für alle `GEOMETRY_SUBTOPIC_IDS`; die Serie kommt aus `generateGeometrySeries(topic, rng)` (feste Plätze, siehe [Mathe-Kern](#mathe-kern-für-geometrie-srcmathgeometry)). `GeometrySession` (`tasks`, `index`, `outcomes`, `foot`, `equation`, `feedback`) baut auf `SeriesState` auf; `equation` ist bei Rückwärts-Aufgaben eine eingebettete `EquationSession`, `foot` der gesperrte Fußpunkt einer Höhen-Aufgabe. `geometryPhase(session)` ist `point` (Punkt im Gitter setzen), `calculation` (Rechenkette und Einheit), `substitution` (Rückwärts: Formel einsetzen), `lines` (Rückwärts: Gleichung lösen) oder `unit` (Rückwärts: Einheit wählen). Übergänge: `createGeometrySession`, `submitCalculation`, `submitSubstitution`, `submitGeometryLine`, `submitGeometryUnit`, `submitGeometryPoint`, `revealGeometrySolution`, `nextGeometryTask`.

- **Fläche und Umfang:** `submitCalculation(session, input, unit)` mit `checkCalculation`. Unlesbare Eingaben (`calculation-invalid`), Formhinweise (`calculation-form`) und eine fehlende Einheit (`missing-unit`, kein Versuch) erlauben einen neuen Versuch; eine lesbar falsche Kette (`calculation-wrong`) oder eine falsche Einheit (`unit-wrong`) beendet die Aufgabe als falsch. Die Einheit wird gewählt (Radiogruppe), nie getippt; sie bleibt nach einem nicht finalen Fehlversuch stehen und wird je Aufgabe zurückgesetzt.
- **Rückwärts:** `submitSubstitution` prüft die eingesetzte Zeile mit `checkSubstitution`. Eine richtige Zeile, **so wie getippt** (auch mit getauschten Seiten oder schon zusammengefasst, etwa `12 = 3h`), wird die Startzeile der eingebetteten `EquationSession`; `submitGeometryLine` ruft `submitLine` aus Einheit 2 unverändert auf. Die Aufgabe endet in `lines`, sobald `isSolvedLine` gilt (`h = c` oder `c = h` mit einer ganzen oder Dezimalzahl). `h = 15/2` ist eine richtige Zeile, aber noch kein Ende (`result-fraction`, Hinweis „als Dezimalzahl“). Danach wählt man die Einheit (`submitGeometryUnit`). Zeilenfehler sind unbegrenzt korrigierbar; ein Einsetzen mit anderer Lösung (`substitution-wrong`) oder eine falsche Einheit beendet die Aufgabe als falsch.
- **Zeichnen:** `submitGeometryPoint(session, placed)` prüft den einen gesetzten Punkt. `draw-height`: Ist er der Fußpunkt F (`checkFoot`), wird er gesperrt (`foot-correct`), und es folgt die Phase `calculation` mit der Rechenkette; die Längen liest man im Gitter ab. Ein falscher Fußpunkt beendet die Aufgabe (`foot-wrong` mit `onLine` und `perpendicular`). `complete-shape` und `draw-area`: `checkDrawing` entscheidet sofort (`drawing-correct` oder `drawing-wrong` mit `shape` und `area`). Ohne Punkt gibt es nur den Hinweis `missing-point` und einen neuen Versuch. Ein falscher Punkt wird nicht erneut versucht.
- **Wertung gesamt:** Wie bei den anderen Übungen beendet eine lesbare falsche Antwort die Aufgabe, Formfehler, Unlesbares und Zeilenfehler nicht; „Lösung anzeigen“ zählt falsch.
- **Zeichenhilfen** (`geometryDrawing.ts`, rein): `isDrawingTask`, `givenVertices`, `baseAxis` und `baseLine` (Grundseite waagerecht oder senkrecht, andere Lagen werden nicht erzeugt), `placement(task, tap)` (ein Tippen wird für F auf die Gerade AB projiziert), `startPoint(task)` (für „Punkt setzen“: der Gitterpunkt nahe der Fenstermitte, nie auf einer gegebenen Ecke und nie auf der Lösung, damit der Start nichts verrät), `toPoint` und `toGridPoint`.
- **Oberfläche:** `GeometryPractice` (Props `topic: GeometrySubtopicId`, `rng?`) zeigt `PracticeProgress`, `SkillPath`, Zähler, Anweisung und bei Rechenaufgaben `ShapeFigure`, bei Zeichenaufgaben stattdessen `GeometryGrid` (`mode` `entry` | `solution`): Gitter ohne Achsen mit den gegebenen Ecken (Namen außen auf der Winkelhalbierenden), dem gesetzten Punkt, der gezeichneten Figur und nach dem richtigen F der Höhe. Punkte setzt man durch Tippen, Ziehen oder mit „Punkt setzen“ (dann hat der Punkt den Fokus, und die Pfeiltasten bewegen ihn) und „Punkt entfernen“. In der Musterlösung steht die Lösung gefüllt, der eigene falsche Punkt bzw. die eigene Figur gestrichelt in `danger` (`.grid-attempt-line`). Texteingaben (`TextEntry`) haben Felder „Deine Rechnung“ bzw. „Formel eingesetzt“ mit Tasten aus `geometryKeys.ts` (`calculationKeys(key)`: Größe, Buchstaben der Figur, `= · : + ( ) ,`; `substitutionKeys(unknown)`); das Lösen nutzt `EquationEntry` ohne Feld „Lösungsmenge“ und mit Taste `,` (`decimalKey`); die Einheit wählt eine Radiogruppe. Chips: „Rechnung ok“, „Ergebnis (nicht) ok“, „Einheit (nicht) ok“, „Fußpunkt ok“, „Figur (nicht) ok“, „Fläche (nicht) ok“, beim Einsetzen „linke/rechte Seite (nicht) ok“. Der Fokus folgt per Effekt der Phase (Textfeld, erster Punkt bzw. „Punkt setzen“, die Einheit, nach Abschluss „Musterlösung“). Die Musterlösung zeigt `ShapeFigure` bzw. `GeometryGrid` und `GeometrySolutionSteps` (bei Zeichenaufgaben ihre `steps` mit dem Punkt und den abgelesenen Längen).
- **Das Wort „Einheit“:** Der Routentest `does not mention "Einheit"` in `routes.test.tsx` prüft den ersten Blick jeder Seite. Die Radiogruppe der Rechenkette heißt deshalb „Ergebnis in“, der Hinweis „Ob cm oder cm², wählst du darunter.“; als Mathe-Begriff darf das Wort in Rückmeldungen und in der Radiogruppe „Einheit von h“ stehen.
- **Umbauten für die Wiederverwendung:** `EquationWork` druckt bei `task.numbers === 'decimal'` mit `DECIMAL`, `EquationFeedbackMessage` nimmt `options?: PrintOptions`, `EquationEntry` die Prop `decimalKey`; die älteren Übungen sind unverändert.

### Winkel und Konstruktionen (`ConstructionPractice`, `constructionSession.ts`)

Gilt für alle vier `CONSTRUCTION_SUBTOPIC_IDS`. `ConstructionSession` (`tasks`, `index`, `outcomes`, `feedback`) baut auf `SeriesState` auf; Übergänge `createConstructionSession`, `submitAngleCalculation`, `submitMeasuredAngle`, `submitDrawnAngle`, `submitConstruction`, `revealConstructionSolution`, `nextConstructionTask`. Der Zustand des Bretts liegt in der Komponente, nicht in der Session.

| Aufgabe | Eingabe | Brett |
|---|---|---|
| Winkel berechnen | Rechenkette (Tasten aus `angleKeys.ts`) | keins, `AngleFigure` |
| Winkel messen | Gradzahl | nur Geodreieck, Modus `read` |
| Winkel zeichnen | letzter gezeichneter Strahl ab S | nur Geodreieck |
| Dreieck konstruieren | benannte Ecken A, B, C | alle Werkzeuge |
| Mittelsenkrechte, Winkelhalbierende | zuletzt gezeichnete Strecke, Gerade oder Strahl | nur Zirkel und Gerade |

- **Wertung:** Unlesbares, Formhinweise und Unvollständiges (kein Schenkel, Ecke ohne Namen, Ecken auf einer Geraden, keine Linie) erlauben einen neuen Versuch; eine lesbare falsche Antwort beendet die Aufgabe, „Lösung anzeigen“ zählt falsch.
- **Rückmeldung** beim Dreieck mit einem Chip je gegebenem Stück und dem gemessenen Wert.
- **Musterlösung:** `AngleFigure` mit eingetragenem Wert bzw. `ConstructionSheet` mit der eigenen Figur aus `attemptOf(feedback)`, darunter `ConstructionSolutionSteps`.

### Skill-Pfad und Breadcrumb

- `SkillPath` zeigt eine Serie als Pfad aus Knoten statt als Fortschrittsbalken. Props: `total`, `outcomes`, `current` (fehlt am Ende der Serie), `label`. Zustände: `correct`, `wrong`, `current`, `todo`. Fertige Knoten tragen ✓ oder ✗, jeder Knoten hat einen Text für Screenreader („Aufgabe 3: richtig“), der aktuelle Knoten `aria-current="step"`. Die Liste bekommt `role="list"` ausdrücklich, weil Safari die Listensemantik ohne `list-style` verwirft.
- `Breadcrumb` nimmt `trail` (Slugs aus dem Katalog; Bindestriche werden als Unterstriche gezeigt) und zeigt z. B. `start / algebra / terme / binomische_formeln`. Nur „start“ ist ein Link; Übersichtsseiten für Bereich und Thema gibt es noch nicht.

## Theme-System

Genau zwei Themes: `light` und `dark` (`Theme` in `src/theme/theme.ts`). Es gibt keinen dritten Zustand „System“: Die Systemeinstellung liefert nur den Standardwert, bis die Lernenden selbst wählen.

**Ablauf:**

1. **Vor dem ersten Rendern** läuft das Inline-Skript in `index.html`. Es liest `localStorage['lemmio:theme']`; gilt der Wert nicht (`light` oder `dark`) oder ist der Speicher gesperrt, nimmt es `prefers-color-scheme`. Es setzt `data-theme` und `style.colorScheme` am `<html>`-Element und die Farbe im `<meta name="theme-color">`. Dadurch gibt es kein Aufblitzen im falschen Theme.
2. **`initTheme()`** in `main.tsx` gleicht den App-Zustand damit ab und folgt Änderungen der Systemeinstellung, solange nichts gespeichert ist.
3. **`ThemeToggle`** (Kopfzeile, Gruppe „Design“, Schaltflächen „Hell“ und „Dunkel“ mit `aria-pressed`) ruft über `useTheme` die Funktion `chooseTheme` auf. Sie wendet das Theme an und speichert es unter `lemmio:theme`. Ab dann hat die Wahl Vorrang vor der Systemeinstellung.
4. **`useTheme`** liest den aktiven Wert mit `useSyncExternalStore` aus `data-theme`; `applyTheme` benachrichtigt die Abonnenten.

**Speicher:** `lemmio:theme` ist von Fortschritt (`lemmio:progress`) und Kartenstand (`lemmio:cards`) getrennt. Zurücksetzen des Fortschritts ändert weder Theme noch Kartenstand. Alle Speicherzugriffe sind in `try/catch` gefasst; ohne Speicher gilt die Wahl nur für den Besuch.

**Farben:** `src/index.css` definiert die Design-Tokens als CSS-Variablen. Die Werte für Hell stehen in `:root`, `:root[data-theme='dark']` überschreibt sie. Komponenten verwenden nur Tokens (`--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--success`, `--danger`, `--warning` usw.), keine festen Farben. Der Kontrast jedes Text/Hintergrund-Paars liegt in beiden Themes bei mindestens 4,5:1 (WCAG 2.2 AA), Rahmen und Zustandsmarken bei mindestens 3:1.

**Drei Stellen müssen übereinstimmen**, wenn sich etwas ändert:

| Was | Wo |
|---|---|
| Schlüssel `lemmio:theme` | `THEME_STORAGE_KEY` in `src/theme/theme.ts` und Inline-Skript in `index.html` |
| Farbe der Browserleiste (`#e9edfb` hell, `#0a1028` dunkel) | `THEME_COLORS` in `theme.ts`, Inline-Skript und `<meta name="theme-color">` in `index.html`, `--bg` in `index.css` |
| Gültige Werte `light` / `dark` | `isTheme` in `theme.ts` und Inline-Skript |

`src/theme/theme.test.tsx` führt das Inline-Skript aus `index.html` aus und prüft, dass es dieselben Werte setzt wie die App (Schlüssel, Farbe der Browserleiste, Vorrang der gespeicherten Wahl).

**Ein Token ändern:** in beiden Blöcken von `index.css` anpassen und die Kontrastpaare prüfen, in denen es vorkommt.

## Build, CI und Deployment

- `npm run build` führt `tsc -b` und `vite build` aus. KaTeX und React/Router liegen in eigenen Chunks (`vite.config.ts`), damit Browser sie über App-Updates hinweg zwischenspeichern.
- `.github/workflows/ci.yml`: Lint, Tests, Build mit `BASE_PATH=/<repo>/`, Kopie von `index.html` nach `404.html`. Auf `main` folgt der Deploy nach GitHub Pages.
- Der Dev-Container (`.devcontainer/`, `scripts/dev.sh`) ist in der [README](../README.md) beschrieben. `npm` läuft nur im Container; `scripts/dev.sh check` führt Lint, Tests und Build wie die CI aus.

## Entscheidungen, die man kennen sollte

- **Keine Konten, kein Backend, kein Tracking.** Neue Funktionen dürfen nichts an Server senden.
- **Drei Datenspeicher, je ein Schlüssel:** `lemmio:progress`, `lemmio:cards` und `lemmio:theme`. Neue Schlüssel bekommen das Präfix `lemmio:`.
- **Der Katalog ist die einzige Quelle der Struktur.** Routen, Navigation, Startseite und Formelsatz leiten sich daraus ab; „Einheit“ erscheint nirgends in der Oberfläche.
- **Mathe-Kern ohne React.** Neue Logik für Aufgaben und Prüfungen gehört dorthin, nicht in Komponenten. Dasselbe gilt für die Logik der Widgets (`src/cards`).
- **Fünf Register für Aufgaben.** Eine Aufgabenart, deren Antwort kein einzelner Term ist, bekommt ein eigenes Register und eine eigene Übung; sie wird nicht in `generators` gepresst. Bisher: Terme, Gleichungen, Funktionen, Geometrie, Konstruktion.
- **Dezimalausgabe nur auf Anforderung.** Die Printer geben Zahlen als Brüche aus, außer die Aufgabe verlangt `numbers: 'decimal'` (nur die Geometrie). Die Oberfläche muss die Option dann selbst an die Printer geben (`DECIMAL`).
- **Figuren sind maßstäblich und fest:** 1 cm ist überall gleich groß (`ShapeFigure`, Gitter, Widgets). Beschriftungen folgen festen Platzierungsregeln statt einer Kollisionsprüfung.
- **Größen mit Großbuchstaben (`A`, `u`) lassen sich nicht über den Term-Parser lesen** (er faltet Groß- zu Kleinbuchstaben). Sie stehen nur in Rechenketten und im Markup `$geo: …$`, die vor dem Parser gelesen werden.
- **Zwei Arten Geometrie:** Flächen rechnen exakt mit `Rational` (`math/geometry`), Winkel und Konstruktionen mit Gleitkomma und kleiner Toleranz (`math/construction`).
- **Koordinatensystem und Konstruktionsbrett sind getrennte Bausteine:** Das eine rastet auf Gitterpunkte, das andere auf Schnittpunkte, 0,5 cm und 1°.
- **Das Koordinatensystem ist ein gesteuerter Baustein.** Zustand (Punkte, Geraden) liegt beim Aufrufer, die Logik in `src/plane`; Widgets und Übung nutzen denselben Baustein.
- **Eine Wahrheit für Texte:** Aussagen in Erklärtexten stehen in `$…$` und werden von den Tests bewiesen; Decks und Widgets werden von `validateDeck` geprüft.
- **Animationen nur im Browser** (SVG, React, Web Animations API), immer mit `prefers-reduced-motion`.
- **Barrierefreiheit:** Zustände nie nur über Farbe (Zeichen und Text dazu), Touch-Ziele mindestens 44 px (`min-height: 2.75rem`), bedienbar ab 360 px Breite, interaktive Elemente per Tastatur und Touch bedienbar, Änderungen über Live-Regionen angesagt.
- **Test-Falle bei Lazy-Routen:** Routentests für `/dev/…` mit großem Inhalt (z. B. `/dev/karten`, `/dev/figuren`) brauchen beim vollen Parallellauf mehr als die 1 s von `findByRole`: dort `{ timeout: 10_000 }` und 20 s Test-Timeout setzen.
- **Lint-Falle (React-Compiler, `react-hooks/refs`):** Beim Rendern keine Ref-Callbacks in Hilfsfunktionen außerhalb des JSX-Returns erzeugen und keine Funktion aufrufen, der eine Closure mit Ref-Zugriff übergeben wird (z. B. Handler-Fabriken). Handler nur als Prop durchreichen; Elemente notfalls über `data-*`-Attribute finden (so im Flächenmodell).
