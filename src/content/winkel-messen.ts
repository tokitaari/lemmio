import { buildDrawAngleTask, buildMeasureAngleTask, buildSupplementaryTask } from '../math'
import type { SubtopicContent } from './types'

/**
 * Angles 1: vertex and legs, the kinds of angles, measuring and drawing with
 * the set square (two scales, reflex angles), supplementary and vertical
 * angles.
 */
export const winkelMessen: SubtopicContent = {
  cards: [
    {
      id: 'scheitel-und-schenkel',
      title: 'Scheitel und Schenkel',
      body: [
        'Ein Winkel besteht aus zwei Schenkeln, die von einem gemeinsamen Punkt ausgehen. Dieser Punkt heißt Scheitel.',
        'Winkel bezeichnet man mit griechischen Buchstaben: α (alpha), β (beta), γ (gamma) und δ (delta). Ihre Größe misst man in Grad, z. B. $geo: α = 40°$.',
        'Drehe den Schenkel SQ und beobachte, wie der Winkel wächst.',
      ],
      widget: { kind: 'protractor', start: 40 },
      question: {
        kind: 'choice',
        prompt: 'Welcher Punkt ist der Scheitel des Winkels α?',
        options: [
          { text: 'S, denn dort beginnen beide Schenkel.', correct: true },
          { text: 'P', feedback: 'P liegt nur auf dem Schenkel SP.' },
          { text: 'Q', feedback: 'Q liegt nur auf dem Schenkel SQ.' },
        ],
        explanation: 'Der Scheitel ist der gemeinsame Anfangspunkt der beiden Schenkel.',
      },
    },
    {
      id: 'winkelarten',
      title: 'Winkelarten',
      body: [
        'Nach ihrer Größe unterscheidet man: spitzer Winkel (kleiner als 90°), rechter Winkel (genau 90°), stumpfer Winkel (zwischen 90° und 180°), gestreckter Winkel (genau 180°), überstumpfer Winkel (zwischen 180° und 360°) und Vollwinkel (360°).',
        'Stelle einen rechten Winkel ein.',
      ],
      widget: { kind: 'protractor', start: 40, target: 90 },
      question: {
        kind: 'choice',
        prompt: 'Was für ein Winkel ist $geo: α = 135°$?',
        options: [
          { text: 'ein stumpfer Winkel', correct: true },
          { text: 'ein spitzer Winkel', feedback: 'Spitze Winkel sind kleiner als 90°.' },
          { text: 'ein überstumpfer Winkel', feedback: 'Überstumpfe Winkel sind größer als 180°.' },
        ],
        explanation: '135° liegt zwischen 90° und 180°, der Winkel ist also stumpf.',
      },
    },
    {
      id: 'geodreieck',
      title: 'Messen mit dem Geodreieck',
      body: [
        'Lege die Mitte des Geodreiecks auf den Scheitel S und die Nullkante auf den Schenkel SP.',
        'Lies an der Skala ab, die auf SP mit 0 beginnt: Dort, wo der Schenkel SQ sie kreuzt, steht die Größe des Winkels.',
      ],
      widget: { kind: 'protractor', start: 47 },
      question: {
        kind: 'choice',
        prompt: 'Die Nullkante liegt auf SP, die äußere Skala beginnt dort mit 0. SQ kreuzt die Skalen bei 47 und bei 133. Wie groß ist α?',
        options: [
          { text: '$geo: α = 47°$', correct: true },
          { text: '133°', feedback: 'Diese Zahl gehört zur anderen Skala; sie beginnt auf der anderen Seite mit 0.' },
          { text: '90°', feedback: 'Der Winkel ist kleiner als ein rechter Winkel.' },
        ],
        explanation: 'Es zählt die Skala, die auf SP mit 0 beginnt: $geo: α = 47°$.',
      },
    },
    {
      id: 'zwei-skalen',
      title: 'Zwei Skalen',
      body: [
        'Das Geodreieck hat zwei Zahlenreihen: außen von rechts nach links, innen von links nach rechts.',
        'Zeigt SP nach links, liest du an der inneren Skala ab. Es zählt immer die Skala, die auf SP mit 0 beginnt.',
      ],
      widget: { kind: 'protractor', start: 125, first: 'left' },
      question: {
        kind: 'term',
        prompt: 'Ein Winkel ist spitz. An den beiden Skalen liest du 35 und 145 ab. Wie groß ist der Winkel in Grad?',
        answer: '35',
        form: { kind: 'expanded' },
        explanation: 'Ein spitzer Winkel ist kleiner als 90°, also $geo: α = 35°$.',
      },
    },
    {
      id: 'ueberstumpf',
      title: 'Überstumpfe Winkel',
      body: [
        'Ein überstumpfer Winkel ist größer als 180°. Die Skala des Geodreiecks reicht nur bis 180°.',
        'Miss deshalb den Winkel auf der anderen Seite der Schenkel und ziehe ihn von 360° ab, z. B. $geo: α = 360° − 110° = 250°$.',
      ],
      question: {
        kind: 'term',
        prompt: 'Auf der anderen Seite der Schenkel misst du 70°. Wie groß ist der überstumpfe Winkel in Grad?',
        answer: '290',
        form: { kind: 'expanded' },
        explanation: '$geo: α = 360° − 70° = 290°$',
      },
    },
    {
      id: 'winkel-zeichnen',
      title: 'Winkel zeichnen',
      body: [
        'Zeichne zuerst den Schenkel SP. Lege das Geodreieck mit der Mitte auf S und mit der Nullkante auf SP.',
        'Markiere die Gradzahl an der Skala, die auf SP mit 0 beginnt, und verbinde die Markierung mit S.',
        'Stelle $geo: α = 125°$ ein.',
      ],
      widget: { kind: 'protractor', start: 60, target: 125 },
      question: {
        kind: 'choice',
        prompt: 'Du sollst $geo: α = 40°$ zeichnen. SP zeigt nach rechts, die äußere Skala beginnt dort mit 0. Wo markierst du?',
        options: [
          { text: 'bei 40 auf der äußeren Skala', correct: true },
          { text: 'bei 140 auf der äußeren Skala', feedback: 'So entsteht ein Winkel von 140°.' },
          { text: 'bei 40 auf der inneren Skala', feedback: 'Die innere Skala beginnt hier auf der anderen Seite mit 0; du bekämst 140°.' },
        ],
        explanation: 'Es zählt die Skala, die auf SP mit 0 beginnt.',
      },
    },
    {
      id: 'nebenwinkel',
      title: 'Nebenwinkel',
      body: [
        'Verlängert man einen Schenkel über den Scheitel hinaus, entsteht neben α ein zweiter Winkel β. Zusammen bilden sie einen gestreckten Winkel: $geo: α + β = 180°$.',
        'Lege SP auf die andere Seite: Dann misst du den Nebenwinkel.',
      ],
      widget: { kind: 'protractor', start: 50, switchable: true },
      question: {
        kind: 'term',
        prompt: 'Es ist $geo: α = 65°$. Wie groß ist der Nebenwinkel β in Grad?',
        answer: '115',
        form: { kind: 'expanded' },
        explanation: '$geo: β = 180° − α = 180° − 65° = 115°$',
      },
    },
    {
      id: 'scheitelwinkel',
      title: 'Scheitelwinkel',
      body: [
        'Zwei Geraden schneiden sich im Punkt S. Dabei entstehen vier Winkel α, β, γ und δ.',
        'Gegenüberliegende Winkel heißen Scheitelwinkel und sind gleich groß: $geo: α = γ$ und $geo: β = δ$. Nebeneinanderliegende Winkel sind Nebenwinkel und ergänzen sich zu 180°.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Zwei Geraden schneiden sich, es ist $geo: α = 30°$. Wie groß ist der Scheitelwinkel γ?',
        options: [
          { text: '$geo: γ = 30°$', correct: true },
          { text: '150°', feedback: '150° hat der Nebenwinkel β.' },
          { text: '60°', feedback: 'Scheitelwinkel sind gleich groß.' },
        ],
        explanation: 'Scheitelwinkel sind gleich groß: $geo: γ = α = 30°$.',
      },
    },
    {
      id: 'typische-fehler',
      title: 'Typische Fehler',
      body: [
        'Falsche Skala: Lies an der Skala ab, die auf dem ersten Schenkel mit 0 beginnt. Sonst erhältst du 180° minus den Winkel.',
        'Überstumpf vergessen: Bei einem überstumpfen Winkel misst du die andere Seite und rechnest 360° minus diesen Wert.',
        'Geodreieck verrutscht: Die Mitte muss genau auf dem Scheitel liegen, die Nullkante genau auf dem Schenkel.',
      ],
      question: {
        kind: 'choice',
        prompt: 'Ein Winkel sieht spitz aus, du liest aber 140° ab. Was ist passiert?',
        options: [
          { text: 'Ich habe an der falschen Skala abgelesen; der Winkel hat 40°.', correct: true },
          { text: 'Der Winkel ist überstumpf.', feedback: 'Ein überstumpfer Winkel ist größer als 180°.' },
          { text: 'Das Geodreieck misst immer 100° zu viel.', feedback: 'Nein, es zählt nur die Skala, die auf dem Schenkel mit 0 beginnt.' },
        ],
        explanation: 'An der anderen Skala steht der Nebenwinkel: $geo: 180° − 140° = 40°$.',
      },
    },
  ],
  examples: [
    { title: 'Einen spitzen Winkel messen', task: buildMeasureAngleTask(47, 20) },
    { title: 'Einen überstumpfen Winkel messen', task: buildMeasureAngleTask(250, 30) },
    { title: 'Einen Winkel zeichnen', task: buildDrawAngleTask(130, 10) },
    { title: 'Nebenwinkel', task: buildSupplementaryTask({ α: 65 }) },
  ],
  formulaIds: ['angle-supplementary', 'angle-vertical'],
}
