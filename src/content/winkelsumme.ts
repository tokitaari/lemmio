import { buildExteriorAngleTask, buildIsoscelesTask, buildThirdAngleTask } from '../math'
import type { SubtopicContent } from './types'

/**
 * Angles 2: the angle sum of a triangle (torn-off corners, a draggable
 * corner), triangles by their angles and sides, isosceles and equilateral
 * triangles, the exterior angle.
 */
export const winkelsumme: SubtopicContent = {
  cards: [
    {
      id: 'ecken-abreissen',
      title: 'Die Ecken abreißen',
      body: [
        'Reiße die drei Ecken eines Dreiecks ab und lege sie an einer Geraden aneinander.',
        'Sie füllen genau einen gestreckten Winkel. Das gilt für jedes Dreieck: $geo: α + β + γ = 180°$.',
      ],
      widget: { kind: 'tear-corners', angles: { α: 50, β: 60 } },
      question: {
        kind: 'choice',
        prompt: 'Welchen Winkel bilden die drei Ecken zusammen?',
        options: [
          { text: 'einen gestreckten Winkel, 180°', correct: true },
          { text: 'einen rechten Winkel, 90°', feedback: 'Die drei Stücke füllen einen ganzen Halbkreis über der Geraden.' },
          { text: 'einen Vollwinkel, 360°', feedback: 'Die Stücke liegen nur auf einer Seite der Geraden.' },
        ],
        explanation: 'α, β und γ liegen nebeneinander auf einer Geraden: zusammen 180°.',
      },
    },
    {
      id: 'winkelsumme',
      title: 'Die Winkelsumme',
      body: ['Ziehe die Ecke C. Die drei Winkel ändern sich, ihre Summe bleibt immer 180°.'],
      widget: { kind: 'angle-sum', start: { α: 50, β: 60 } },
      question: {
        kind: 'term',
        prompt: 'In einem Dreieck ist $geo: α = 45°$ und $geo: β = 75°$. Wie groß ist γ in Grad?',
        answer: '60',
        form: { kind: 'expanded' },
        explanation: '$geo: γ = 180° − α − β = 180° − 45° − 75° = 60°$',
      },
    },
    {
      id: 'dritter-winkel',
      title: 'Den dritten Winkel berechnen',
      body: [
        'Kennst du zwei Winkel eines Dreiecks, ziehst du beide von 180° ab.',
        'Schreibe die Rechnung als Kette: $geo: γ = 180° − α − β = 180° − 50° − 60° = 70°$.',
      ],
      question: {
        kind: 'term',
        prompt: 'Im Dreieck ABC ist $geo: β = 35°$ und $geo: γ = 100°$. Wie groß ist α in Grad?',
        answer: '45',
        form: { kind: 'expanded' },
        explanation: '$geo: α = 180° − β − γ = 180° − 35° − 100° = 45°$',
      },
    },
    {
      id: 'nach-winkeln',
      title: 'Spitz, recht oder stumpf',
      body: [
        'Nach seinem größten Winkel heißt ein Dreieck spitzwinklig (alle Winkel kleiner als 90°), rechtwinklig (ein Winkel genau 90°) oder stumpfwinklig (ein Winkel größer als 90°).',
        'Ziehe C so, dass γ ein rechter Winkel wird.',
      ],
      widget: { kind: 'angle-sum', start: { α: 40, β: 70 }, target: { angle: 'γ', value: 90 } },
      question: {
        kind: 'choice',
        prompt: 'Ein Dreieck hat die Winkel 30°, 60° und 90°. Wie heißt es?',
        options: [
          { text: 'rechtwinklig', correct: true },
          { text: 'spitzwinklig', feedback: 'Ein Winkel ist genau 90°, nicht kleiner.' },
          { text: 'stumpfwinklig', feedback: 'Kein Winkel ist größer als 90°.' },
        ],
        explanation: 'Ein Winkel ist genau 90°, das Dreieck ist rechtwinklig.',
      },
    },
    {
      id: 'stumpf',
      title: 'Höchstens ein stumpfer Winkel',
      body: [
        'Auch im stumpfwinkligen Dreieck füllen die drei Ecken genau einen gestreckten Winkel.',
        'Deshalb hat ein Dreieck höchstens einen stumpfen oder rechten Winkel: Zwei davon hätten zusammen schon 180° oder mehr.',
      ],
      widget: { kind: 'tear-corners', angles: { α: 110, β: 30 }, c: 5 },
      question: {
        kind: 'choice',
        prompt: 'Kann ein Dreieck zwei rechte Winkel haben?',
        options: [
          { text: 'Nein, dann wäre die Summe schon 180° und für den dritten Winkel bliebe nichts.', correct: true },
          { text: 'Ja, wenn der dritte Winkel 0° hat.', feedback: 'Mit einem Winkel von 0° gibt es kein Dreieck.' },
          { text: 'Ja, wie im Quadrat.', feedback: 'Das Quadrat ist ein Viereck mit vier rechten Winkeln.' },
        ],
        explanation: 'Zwei rechte Winkel ergeben schon 180°, für den dritten Winkel bliebe nichts übrig.',
      },
    },
    {
      id: 'gleichschenklig',
      title: 'Gleichschenklige Dreiecke',
      body: [
        'Nach den Seiten heißt ein Dreieck gleichschenklig, wenn zwei Seiten gleich lang sind. Sie heißen Schenkel, die dritte Seite heißt Basis.',
        'Die beiden Winkel an der Basis (Basiswinkel) sind gleich groß. Mit der Spitze γ gilt: $geo: α = β = (180° − γ) : 2$.',
      ],
      widget: { kind: 'angle-sum', start: { α: 50, β: 50 } },
      question: {
        kind: 'term',
        prompt: 'In einem gleichschenkligen Dreieck ist die Spitze $geo: γ = 40°$. Wie groß ist ein Basiswinkel in Grad?',
        answer: '70',
        form: { kind: 'expanded' },
        explanation: '$geo: α = (180° − γ) : 2 = (180° − 40°) : 2 = 70°$',
      },
    },
    {
      id: 'gleichseitig',
      title: 'Gleichseitige Dreiecke',
      body: [
        'Im gleichseitigen Dreieck sind alle drei Seiten gleich lang und alle drei Winkel gleich groß.',
        'Jeder Winkel hat deshalb $geo: α = 180° : 3 = 60°$.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Ein Dreieck hat drei gleich große Winkel. Wie groß ist jeder?',
        options: [
          { text: '60°', correct: true },
          { text: '90°', feedback: 'Drei rechte Winkel ergäben 270°.' },
          { text: '180°', feedback: 'Das ist die Summe aller drei Winkel.' },
        ],
        explanation: '$geo: α = 180° : 3 = 60°$',
      },
    },
    {
      id: 'aussenwinkel',
      title: 'Außenwinkel',
      body: [
        'Verlängert man die Seite AC über C hinaus, entsteht bei C der Außenwinkel δ. Er ist der Nebenwinkel von γ: $geo: δ = 180° − γ$.',
        'Weil auch $geo: α + β = 180° − γ$ ist, ist der Außenwinkel so groß wie die beiden anderen Innenwinkel zusammen: $geo: δ = α + β$.',
      ],
      question: {
        kind: 'term',
        prompt: 'Es ist $geo: α = 50°$ und $geo: β = 65°$. Wie groß ist der Außenwinkel δ bei C in Grad?',
        answer: '115',
        form: { kind: 'expanded' },
        explanation: '$geo: δ = α + β = 50° + 65° = 115°$',
      },
    },
    {
      id: 'typische-fehler',
      title: 'Typische Fehler',
      body: [
        'Einen Winkel vergessen: Ziehe beide bekannten Winkel von 180° ab, nicht nur einen.',
        'Gleichschenklig: Gleich groß sind die beiden Basiswinkel, nicht die Spitze und ein Basiswinkel.',
        'Außenwinkel: δ ist die Summe der beiden anderen Innenwinkel, nicht 180° minus beide.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Es ist $geo: α = 50°$ und $geo: β = 60°$. Welche Rechnung für γ stimmt?',
        options: [
          { text: '$geo: γ = 180° − 50° − 60° = 70°$', correct: true },
          { text: 'γ = 180° − 50° = 130°', feedback: 'β fehlt noch.' },
          { text: 'γ = 50° + 60° = 110°', feedback: 'Das ist der Außenwinkel δ bei C.' },
        ],
        explanation: 'Beide bekannten Winkel kommen weg: $geo: γ = 180° − α − β = 70°$.',
      },
    },
  ],
  examples: [
    { title: 'Der dritte Winkel', task: buildThirdAngleTask({ α: 50, β: 60 }) },
    { title: 'Rechtwinkliges Dreieck', task: buildThirdAngleTask({ α: 35, γ: 90 }) },
    { title: 'Gleichschenkliges Dreieck', task: buildIsoscelesTask({ apex: 40 }) },
    { title: 'Außenwinkel', task: buildExteriorAngleTask({ α: 50, β: 65 }) },
  ],
  formulaIds: ['angle-sum', 'angle-exterior', 'angle-base', 'angle-equilateral'],
}
