import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { allSubtopics, subtopicPath } from './catalog'
import { demoDeck } from './pages/dev/demoDeck'
import { routes } from './routes'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

const subtopics = allSubtopics()

describe('Routing and layout', () => {
  it('shows all subtopics on the home page', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1, name: /Willkommen bei Lemmio/ })).toBeInTheDocument()
    expect(subtopics).toHaveLength(18)
    const main = within(screen.getByRole('main'))
    const links = main.getAllByRole('link')
    for (const { id, subtopic } of subtopics) {
      // Found by its target: one title can start another (Dreieck, Dreiecke konstruieren).
      // The link name starts with the title and goes on with the summary.
      const link = links.find((l) => l.getAttribute('href') === subtopicPath(id))
      expect(link).toBeDefined()
      expect(link).toHaveAccessibleName(new RegExp(`^${subtopic.title}`))
    }
  })

  it.each(subtopics.map((s) => [s.id, s] as const))('shows the sections of "%s"', (id, { subtopic }) => {
    expect(subtopicPath(id)).toBe(`/${id}`)
    renderAt(`/${id}`)
    expect(screen.getByRole('heading', { level: 1, name: subtopic.title })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Erklärung' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Übung' })).toBeInTheDocument()
  })

  it('serves the subtopics under area/topic/subtopic', () => {
    expect(subtopics.map((s) => subtopicPath(s.id))).toEqual([
      '/algebra/terme/ausmultiplizieren',
      '/algebra/terme/binomische-formeln',
      '/algebra/terme/faktorisieren',
      '/algebra/lineare-gleichungen/umformen',
      '/algebra/lineare-gleichungen/klammern',
      '/algebra/lineare-gleichungen/sonderfaelle',
      '/funktionen/lineare-funktionen/steigung-und-graph',
      '/funktionen/lineare-funktionen/gleichung-aufstellen',
      '/funktionen/lineare-funktionen/punktprobe-nullstelle',
      '/funktionen/lineare-funktionen/schnittpunkt',
      '/geometrie/winkel-und-dreiecke/winkel-messen',
      '/geometrie/winkel-und-dreiecke/winkelsumme',
      '/geometrie/winkel-und-dreiecke/konstruktion',
      '/geometrie/winkel-und-dreiecke/besondere-konstruktionen',
      '/geometrie/vierecke-und-flaechen/parallelogramm',
      '/geometrie/vierecke-und-flaechen/dreieck',
      '/geometrie/vierecke-und-flaechen/raute',
      '/geometrie/vierecke-und-flaechen/trapez',
    ])
  })

  it('navigates from the home page to a subtopic on click', async () => {
    const router = renderAt('/')
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: /Faktorisieren/ }))
    expect(router.state.location.pathname).toBe('/algebra/terme/faktorisieren')
  })

  it('shows the navigation with all subtopics in the layout', () => {
    renderAt('/')
    const nav = within(screen.getByRole('navigation', { name: 'Teilthemen' }))
    expect(nav.getAllByRole('link')).toHaveLength(subtopics.length)
  })

  it('shows the path from the catalog above a subtopic', () => {
    renderAt('/algebra/terme/binomische-formeln')
    const crumbs = screen.getByRole('navigation', { name: 'Pfad' })
    expect(crumbs).toHaveTextContent('start/algebra/terme/binomische_formeln')
    expect(within(crumbs).getByRole('link', { name: 'start' })).toHaveAttribute('href', '/')
    expect(within(crumbs).getByText('binomische_formeln')).toHaveAttribute('aria-current', 'page')
  })

  it('names the areas of the catalog in the footer', () => {
    renderAt('/')
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Lemmio · Algebra · Funktionen · Geometrie · Dein Fortschritt bleibt in deinem Browser.')
  })

  it.each([
    '/',
    '/formelsatz',
    '/algebra/terme/ausmultiplizieren',
    '/algebra/lineare-gleichungen/umformen',
    '/funktionen/lineare-funktionen/schnittpunkt',
    '/geometrie/vierecke-und-flaechen/trapez',
    '/geometrie/winkel-und-dreiecke/winkel-messen',
    '/geometrie/winkel-und-dreiecke/konstruktion',
  ])('does not mention "Einheit" on %s', (path) => {
    renderAt(path)
    expect(document.body).not.toHaveTextContent(/einheit/i)
  })

  it('shows "not found" for an unknown subtopic', () => {
    renderAt('/algebra/terme/gibt-es-nicht')
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument()
  })

  it.each(['/algebra/gibt-es-nicht/faktorisieren', '/gibt-es-nicht/terme/faktorisieren'])(
    'shows "not found" for the wrong area or topic in %s',
    (path) => {
      renderAt(path)
      expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument()
    },
  )

  it('has no redirects for the former flat routes', () => {
    renderAt('/faktorisieren')
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument()
  })

  it('serves the card demo in the dev server (the route is not part of the build)', async () => {
    renderAt('/dev/karten')
    expect(await screen.findByRole('heading', { level: 1, name: 'Karten-Demo' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Worum geht es?' })).toBeInTheDocument()
    // The demo deck grows with every new widget, so the count is taken from the deck.
    expect(screen.getByText(`Karte 1 von ${demoDeck.cards.length}`)).toBeInTheDocument()
  })

  it('serves the coordinate plane demo in the dev server', async () => {
    renderAt('/dev/koordinaten')
    expect(await screen.findByRole('heading', { level: 1, name: 'Koordinatensystem-Demo' })).toBeInTheDocument()
    expect(screen.getAllByRole('group', { name: /Koordinatensystem, x von/ })).toHaveLength(4)
    expect(screen.getAllByRole('slider', { name: /^Punkt / })).toHaveLength(6)
  })

  it('serves the figure demo in the dev server', async () => {
    renderAt('/dev/figuren')
    // The lazy route builds 21 figures, 16 angle figures and two grids; under a full parallel test run it takes longer than 1 s.
    expect(await screen.findByRole('heading', { level: 1, name: 'Figuren-Demo' }, { timeout: 10_000 })).toBeInTheDocument()
    expect(screen.getAllByRole('img', { name: /^(Parallelogramm|Dreieck|Raute|Trapez) [A-D]+:/ })).toHaveLength(21)
    expect(screen.getAllByRole('group', { name: /Gitter, 12 mal 10 Kästchen/ })).toHaveLength(2)
    expect(document.querySelectorAll('svg.angle-figure')).toHaveLength(16)
    expect(screen.getByRole('slider', { name: 'Punkt F' })).toBeInTheDocument()
  }, 20_000)

  it('serves the construction board demo in the dev server', async () => {
    renderAt('/dev/konstruktion')
    // Lazy route with eleven boards; under a full parallel test run it takes longer than 1 s.
    expect(await screen.findByRole('heading', { level: 1, name: 'Konstruktions-Demo' }, { timeout: 10_000 })).toBeInTheDocument()
    expect(screen.getAllByRole('application', { name: /Konstruktionsblatt, 12 mal 10 cm/ })).toHaveLength(11)
    // The two measuring boards offer only the set square.
    expect(screen.getAllByRole('radio', { name: 'Zirkel' })).toHaveLength(9)
    expect(screen.getAllByRole('radio', { name: 'Geodreieck' })).toHaveLength(11)
    expect(screen.getAllByText('Prüfung: Noch ohne Namen: B, C.')).toHaveLength(3)
    expect(screen.getByText('Prüfung: Noch ohne Namen: A, B.')).toBeInTheDocument()
    expect(screen.getAllByText('Prüfung: Noch kein Strahl von S gezeichnet.')).toHaveLength(2)
  }, 20_000)

  it('shows "not found" for nested unknown paths', () => {
    renderAt('/a/b/c/d')
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument()
  })
})
