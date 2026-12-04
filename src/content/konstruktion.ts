import { buildTriangleConstructionTask } from '../math'
import type { SubtopicContent } from './types'

/**
 * Constructions 1: congruent triangles, constructing from three sides (SSS),
 * two sides and the angle between them (SWS) and one side with its two
 * angles (WSW); when a triangle is unique and when it cannot be constructed.
 */
export const konstruktion: SubtopicContent = {
  cards: [
    {
      id: 'kongruent',
      title: 'Deckungsgleiche Dreiecke',
      body: [
        'Zwei Dreiecke heißen kongruent (deckungsgleich), wenn man sie genau aufeinanderlegen kann, notfalls umgedreht.',
        'Für eine Konstruktion brauchst du drei passende Angaben. Dann sind alle Dreiecke, die du daraus zeichnest, kongruent.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Zwei Dreiecke sind kongruent. Was gilt sicher?',
        options: [
          { text: 'Sie stimmen in allen Seiten und allen Winkeln überein.', correct: true },
          { text: 'Sie liegen an derselben Stelle.', feedback: 'Lage und Drehung spielen keine Rolle.' },
          {
            text: 'Sie haben nur denselben Flächeninhalt.',
            feedback: 'Kongruente Dreiecke haben denselben Flächeninhalt, aber derselbe Flächeninhalt allein reicht nicht.',
          },
        ],
        explanation: 'Kongruente Dreiecke passen genau aufeinander: Alle Seiten und alle Winkel stimmen überein.',
      },
    },
    {
      id: 'sss',
      title: 'Drei Seiten (SSS)',
      body: [
        'Gegeben sind $geo: a = 4 cm$, $geo: b = 5 cm$ und $geo: c = 6 cm$.',
        'Zeichne c, dann um A einen Kreis mit dem Radius b und um B einen Kreis mit dem Radius a. Ein Schnittpunkt der Kreise ist C.',
      ],
      widget: { kind: 'construction-steps', construction: { kind: 'triangle', given: { a: 4, b: 5, c: 6 } } },
      question: {
        kind: 'choice',
        prompt: 'Die beiden Kreise schneiden sich in zwei Punkten. Welcher ist C?',
        options: [
          { text: 'Beide sind richtig: Die Dreiecke sind spiegelbildlich und kongruent.', correct: true },
          { text: 'Nur der obere.', feedback: 'Auch der untere Punkt ist b von A und a von B entfernt.' },
          { text: 'Keiner, C liegt auf AB.', feedback: 'Dann gäbe es kein Dreieck.' },
        ],
        explanation: 'Beide Schnittpunkte haben die richtigen Abstände. Die beiden Dreiecke sind Spiegelbilder, also kongruent.',
      },
    },
    {
      id: 'kreise',
      title: 'Warum Kreise?',
      body: [
        'Alle Punkte auf dem Kreis um A mit dem Radius b sind genau b vom Punkt A entfernt.',
        'C muss b von A und a von B entfernt sein. Das erfüllen genau die Schnittpunkte der beiden Kreise.',
      ],
      question: {
        kind: 'term',
        prompt: 'Für das Dreieck mit $geo: a = 4 cm$, $geo: b = 5 cm$ und $geo: c = 6 cm$ zeichnest du einen Kreis um B. Welchen Radius hat er in cm?',
        answer: '4',
        form: { kind: 'expanded' },
        explanation: 'Der Kreis um B hat den Radius $geo: a = 4 cm$, denn a ist die Seite BC.',
      },
    },
    {
      id: 'sws',
      title: 'Zwei Seiten und der Winkel dazwischen (SWS)',
      body: [
        'Gegeben sind $geo: b = 5 cm$, $geo: c = 6 cm$ und der Winkel zwischen ihnen, $geo: α = 50°$.',
        'Zeichne c, trage in A den Winkel α an und miss auf dem freien Schenkel die Länge b ab. So erhältst du C.',
      ],
      widget: { kind: 'construction-steps', construction: { kind: 'triangle', given: { b: 5, c: 6, α: 50 } } },
      question: {
        kind: 'choice',
        prompt: 'Welcher Winkel liegt zwischen den Seiten b und c?',
        options: [
          { text: 'α, denn b und c treffen sich in A.', correct: true },
          { text: 'β', feedback: 'β liegt bei B, zwischen a und c.' },
          { text: 'γ', feedback: 'γ liegt bei C, zwischen a und b.' },
        ],
        explanation: 'b = CA und c = AB treffen sich in A. Der Winkel dort heißt α.',
      },
    },
    {
      id: 'wsw',
      title: 'Eine Seite und zwei Winkel (WSW)',
      body: [
        'Gegeben sind $geo: c = 6 cm$ und die beiden Winkel an dieser Seite, $geo: α = 50°$ und $geo: β = 60°$.',
        'Zeichne c und trage in A den Winkel α und in B den Winkel β an. Die freien Schenkel schneiden sich in C.',
      ],
      widget: { kind: 'construction-steps', construction: { kind: 'triangle', given: { c: 6, α: 50, β: 60 } } },
      question: {
        kind: 'term',
        prompt: 'Wie groß ist γ in diesem Dreieck in Grad?',
        answer: '70',
        form: { kind: 'expanded' },
        explanation: '$geo: γ = 180° − α − β = 180° − 50° − 60° = 70°$',
      },
    },
    {
      id: 'eindeutig',
      title: 'Wann ist das Dreieck eindeutig?',
      body: [
        'Mit drei Seiten (SSS), zwei Seiten und dem Winkel dazwischen (SWS) oder einer Seite und den beiden Winkeln daran (WSW) ist das Dreieck eindeutig: Alle Lösungen sind kongruent. Das sind die Kongruenzsätze.',
        'Drei Winkel reichen nicht: Es gibt große und kleine Dreiecke mit denselben Winkeln.',
        'Zwei Seiten und ein Winkel, der nicht zwischen ihnen liegt, können zwei verschiedene Dreiecke ergeben.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Welche Angaben legen ein Dreieck eindeutig fest?',
        options: [
          { text: '$geo: c = 6 cm$, $geo: α = 40°$ und $geo: β = 70°$', correct: true },
          { text: '$geo: α = 40°$, $geo: β = 70°$ und $geo: γ = 70°$', feedback: 'Drei Winkel legen nur die Form fest, nicht die Größe.' },
          {
            text: '$geo: a = 4 cm$, $geo: c = 6 cm$ und $geo: α = 30°$',
            feedback: 'α liegt nicht zwischen a und c. Hier entstehen zwei verschiedene Dreiecke.',
          },
        ],
        explanation: 'Eine Seite und die beiden Winkel daran (WSW) legen das Dreieck eindeutig fest.',
      },
    },
    {
      id: 'nicht-konstruierbar',
      title: 'Nicht konstruierbar',
      body: [
        'Nicht jede Angabe ergibt ein Dreieck. Zwei Seiten zusammen müssen immer länger sein als die dritte Seite (Dreiecksungleichung).',
        'Bei WSW müssen die beiden Winkel zusammen kleiner als 180° sein, sonst treffen sich die freien Schenkel nicht.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Welches Dreieck lässt sich konstruieren?',
        options: [
          { text: 'a = 3 cm, b = 4 cm, c = 6 cm', correct: true },
          { text: 'a = 2 cm, b = 3 cm, c = 6 cm', feedback: '2 cm und 3 cm zusammen sind kürzer als 6 cm. Die Kreise treffen sich nicht.' },
          { text: 'c = 5 cm, α = 100°, β = 90°', feedback: 'α und β zusammen sind schon mehr als 180°.' },
        ],
        explanation: '3 cm + 4 cm sind mehr als 6 cm, und auch die anderen beiden Paare sind länger als die dritte Seite.',
      },
    },
    {
      id: 'typische-fehler',
      title: 'Typische Fehler',
      body: [
        'Falscher Radius: Der Kreis um A hat den Radius b (die Seite CA), der Kreis um B den Radius a (die Seite BC).',
        'Winkel an der falschen Ecke: α liegt immer bei A, β bei B und γ bei C.',
        'Bei SWS muss der Winkel zwischen den beiden gegebenen Seiten liegen.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Du konstruierst aus a, b und c. Welchen Radius hat der Kreis um A?',
        options: [
          { text: 'b, denn b ist die Seite CA.', correct: true },
          { text: 'a', feedback: 'a ist die Seite BC; sie gehört zum Kreis um B.' },
          { text: 'c', feedback: 'c ist die Strecke AB, die schon gezeichnet ist.' },
        ],
        explanation: 'Der Kreis um A enthält alle Punkte, die b von A entfernt sind, also auch C.',
      },
    },
  ],
  examples: [
    { title: 'Drei Seiten (SSS)', task: buildTriangleConstructionTask({ a: 4, b: 5, c: 6 }) },
    { title: 'Zwei Seiten und der Winkel dazwischen (SWS)', task: buildTriangleConstructionTask({ b: 5, c: 6, α: 50 }) },
    { title: 'Eine Seite und zwei Winkel (WSW)', task: buildTriangleConstructionTask({ c: 6, α: 50, β: 60 }) },
  ],
  formulaIds: ['congruence-sss', 'congruence-sws', 'congruence-wsw', 'triangle-inequality', 'angle-sum'],
}
