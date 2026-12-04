import { buildAngleBisectorTask, buildPerpendicularBisectorTask, buildTriangleConstructionTask } from '../math'
import type { SubtopicContent } from './types'

/**
 * Constructions 2: equilateral and right-angled triangles, the perpendicular
 * bisector of a segment and the bisector of an angle.
 */
export const besondereKonstruktionen: SubtopicContent = {
  cards: [
    {
      id: 'gleichseitig',
      title: 'Gleichseitiges Dreieck',
      body: [
        'Alle drei Seiten sind gleich lang. Zeichne AB und schlage um A und um B Kreise mit dem Radius AB.',
        'Ein Schnittpunkt der Kreise ist C. Alle drei Winkel haben 60°.',
      ],
      widget: { kind: 'construction-steps', construction: { kind: 'triangle', given: { a: 5, b: 5, c: 5 } } },
      question: {
        kind: 'term',
        prompt: 'Ein gleichseitiges Dreieck hat die Seitenlänge 5 cm. Welchen Radius haben die beiden Kreise in cm?',
        answer: '5',
        form: { kind: 'expanded' },
        explanation: 'Beide Kreise haben den Radius $geo: a = 5 cm$, so lang wie jede Seite.',
      },
    },
    {
      id: 'rechtwinklig-katheten',
      title: 'Rechtwinklig aus zwei Katheten',
      body: [
        'Im rechtwinkligen Dreieck heißen die Seiten am rechten Winkel Katheten, die Seite gegenüber heißt Hypotenuse.',
        'Gegeben sind $geo: a = 4 cm$, $geo: b = 3 cm$ und $geo: γ = 90°$: Zeichne eine Kathete, trage an ihrem Ende mit dem Geodreieck einen rechten Winkel an und miss darauf die zweite Kathete ab.',
      ],
      widget: { kind: 'construction-steps', construction: { kind: 'triangle', given: { a: 4, b: 3, γ: 90 } } },
      question: {
        kind: 'choice',
        prompt: 'Welche Seite ist im Dreieck mit dem rechten Winkel γ die Hypotenuse?',
        options: [
          { text: 'c, sie liegt dem rechten Winkel gegenüber.', correct: true },
          { text: 'a', feedback: 'a liegt am rechten Winkel, ist also eine Kathete.' },
          { text: 'b', feedback: 'b liegt am rechten Winkel, ist also eine Kathete.' },
        ],
        explanation: 'Der rechte Winkel liegt bei C, zwischen a und b. Gegenüber liegt die Hypotenuse c.',
      },
    },
    {
      id: 'rechtwinklig-winkel',
      title: 'Rechtwinklig aus Kathete und Winkel',
      body: [
        'Gegeben sind die Kathete $geo: b = 4 cm$, der rechte Winkel $geo: γ = 90°$ und $geo: α = 40°$.',
        'Das ist eine Seite mit den beiden Winkeln daran (WSW): b liegt zwischen A und C.',
      ],
      widget: { kind: 'construction-steps', construction: { kind: 'triangle', given: { b: 4, α: 40, γ: 90 } } },
      question: {
        kind: 'term',
        prompt: 'Wie groß ist β in diesem Dreieck in Grad?',
        answer: '50',
        form: { kind: 'expanded' },
        explanation: '$geo: β = 180° − α − γ = 180° − 40° − 90° = 50°$',
      },
    },
    {
      id: 'mittelsenkrechte',
      title: 'Mittelsenkrechte',
      body: [
        'Die Mittelsenkrechte einer Strecke AB steht senkrecht auf AB und geht durch ihre Mitte.',
        'Schlage um A und um B Kreise mit demselben Radius, der größer ist als die halbe Strecke. Die Gerade durch die beiden Schnittpunkte ist die Mittelsenkrechte.',
      ],
      widget: { kind: 'construction-steps', construction: { kind: 'perpendicular-bisector', length: 6, direction: 20 } },
      question: {
        kind: 'choice',
        prompt: 'Die Strecke AB ist 6 cm lang. Mit welchem Radius klappt die Konstruktion nicht?',
        options: [
          { text: '2 cm', correct: true },
          { text: '4 cm', feedback: '4 cm ist mehr als die Hälfte von 6 cm, die Kreise schneiden sich.' },
          { text: '6 cm', feedback: '6 cm ist mehr als die Hälfte von 6 cm, das klappt.' },
        ],
        explanation: 'Mit 2 cm erreichen sich die Kreise nicht, denn 2 cm und 2 cm sind zusammen weniger als 6 cm.',
      },
    },
    {
      id: 'gleich-weit',
      title: 'Gleich weit entfernt',
      body: [
        'Jeder Punkt der Mittelsenkrechten ist von A und von B gleich weit entfernt.',
        'Deshalb liegen die Schnittpunkte der beiden gleich großen Kreise auf ihr.',
      ],
      question: {
        kind: 'term',
        prompt: 'P liegt auf der Mittelsenkrechten von AB und ist 7 cm von A entfernt. Wie weit ist P von B entfernt, in cm?',
        answer: '7',
        form: { kind: 'expanded' },
        explanation: 'Jeder Punkt der Mittelsenkrechten ist von A und B gleich weit entfernt: 7 cm.',
      },
    },
    {
      id: 'winkelhalbierende',
      title: 'Winkelhalbierende',
      body: [
        'Die Winkelhalbierende teilt einen Winkel in zwei gleich große Winkel.',
        'Schlage um S einen Kreis, der beide Schenkel schneidet. Um diese beiden Schnittpunkte schlägst du Kreise mit demselben Radius. Die Gerade durch S und ihren Schnittpunkt halbiert den Winkel.',
      ],
      widget: { kind: 'construction-steps', construction: { kind: 'angle-bisector', value: 70, direction: 15 } },
      question: {
        kind: 'term',
        prompt: 'Ein Winkel hat 70°. Wie groß sind die beiden Hälften in Grad?',
        answer: '35',
        form: { kind: 'expanded' },
        explanation: '$geo: 70° : 2 = 35°$',
      },
    },
    {
      id: 'typische-fehler',
      title: 'Typische Fehler',
      body: [
        'Verschiedene Radien: Bei Mittelsenkrechte und Winkelhalbierender brauchen beide Kreise denselben Radius.',
        'Zu kleiner Radius: Die Kreise um A und um B müssen sich schneiden.',
        'Hypotenuse verwechselt: Der rechte Winkel liegt zwischen den beiden Katheten, die Hypotenuse liegt ihm gegenüber.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Du zeichnest um A einen Kreis mit 4 cm und um B einen mit 5 cm. Ist die Gerade durch ihre Schnittpunkte die Mittelsenkrechte von AB?',
        options: [
          { text: 'Nein, die beiden Radien müssen gleich sein.', correct: true },
          { text: 'Ja, die Radien sind egal.', feedback: 'Nur bei gleichen Radien sind die Schnittpunkte von A und B gleich weit entfernt.' },
          { text: 'Ja, wenn AB länger als 5 cm ist.', feedback: 'Auf die Länge kommt es hier nicht an, sondern auf gleiche Radien.' },
        ],
        explanation: 'Die Schnittpunkte liegen nur dann auf der Mittelsenkrechten, wenn sie von A und B gleich weit entfernt sind.',
      },
    },
  ],
  examples: [
    { title: 'Gleichseitiges Dreieck', task: buildTriangleConstructionTask({ a: 5, b: 5, c: 5 }) },
    { title: 'Rechtwinkliges Dreieck aus zwei Katheten', task: buildTriangleConstructionTask({ a: 4, b: 3, γ: 90 }) },
    { title: 'Mittelsenkrechte', task: buildPerpendicularBisectorTask(6, 20) },
    { title: 'Winkelhalbierende', task: buildAngleBisectorTask(70, 15) },
  ],
  formulaIds: ['angle-equilateral', 'angle-sum', 'congruence-sws', 'congruence-wsw'],
}
