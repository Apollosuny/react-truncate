import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, afterEach } from 'vitest'
import { Truncate } from '../truncate'
import {
  flattenGraphemes,
  richNodeSignature,
  sliceRichNode,
  trimTrailingWhitespace,
} from '../rich-text'

const WIDTH = 300
const CHAR_PX = 8
const LINE_PX = 20
const LONG = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(6)

function Mention({ id }: { id: number }) {
  return <span data-testid={`mention-${id}`}>@user{id}</span>
}

// jsdom has no layout engine. Approximate inline flow: every element is
// WIDTH px wide; height is one LINE_PX per wrapped line of CHAR_PX glyphs, or
// one line per <br>-separated row for the measurer's line reference.
function mockLayout() {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect')
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: function (this: HTMLElement) {
      const brCount = this.querySelectorAll('br').length
      const textLength = Array.from(this.textContent ?? '').length
      const lineCount =
        brCount > 0 ? brCount + 1 : Math.max(1, Math.ceil((textLength * CHAR_PX) / WIDTH))
      const height = lineCount * LINE_PX
      return { width: WIDTH, height, top: 0, left: 0, right: WIDTH, bottom: height, x: 0, y: 0, toJSON: () => ({}) }
    },
  })
  return () => {
    if (original) Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', original)
  }
}

let restoreLayout: (() => void) | undefined
afterEach(() => {
  restoreLayout?.()
  restoreLayout = undefined
})

function renderRich(content: React.ReactNode, lines = 2) {
  restoreLayout = mockLayout()
  return render(
    <Truncate lines={lines}>
      <Truncate.Content
        ellipsis="… "
        more={(toggle) => (
          <button data-testid="more" onClick={toggle}>
            more
          </button>
        )}
        less={(toggle) => (
          <button data-testid="less" onClick={toggle}>
            less
          </button>
        )}
      >
        {content}
      </Truncate.Content>
      <Truncate.Toggle data-testid="toggle">
        {({ expanded }) => (expanded ? 'Show less' : 'Show more')}
      </Truncate.Toggle>
    </Truncate>
  )
}

function visibleContent(container: HTMLElement): HTMLElement {
  return container.querySelector('[id]') as HTMLElement
}

// ─── Tree helpers ─────────────────────────────────────────────────────────────

describe('rich-text helpers', () => {
  const tree = (
    <>
      Hi <a href="/x">there</a> <Mention id={1} />!
    </>
  )

  it('flattens text across nested elements and counts atoms as one slot', () => {
    // "Hi " + "there" + " " + atom + "!"
    expect(flattenGraphemes(tree)).toHaveLength(3 + 5 + 1 + 1 + 1)
    expect(flattenGraphemes(<img alt="" />)).toEqual(['￼'])
  })

  it('cuts inside a wrapper element and keeps the wrapper', () => {
    const { container } = render(<p>{sliceRichNode(tree, 5)}</p>)
    expect(container.textContent).toBe('Hi th')
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/x')
    expect(container.querySelector('a')?.textContent).toBe('th')
  })

  it('keeps or drops atoms whole and omits wrappers with nothing kept', () => {
    const before = render(<p>{sliceRichNode(tree, 9)}</p>).container
    expect(before.querySelector('[data-testid="mention-1"]')).toBeNull()

    const after = render(<p>{sliceRichNode(tree, 10)}</p>).container
    expect(after.querySelector('[data-testid="mention-1"]')).not.toBeNull()

    const none = render(<p>{sliceRichNode(tree, 3)}</p>).container
    expect(none.querySelector('a')).toBeNull()
  })

  it('never splits a grapheme cluster', () => {
    const { container } = render(<p>{sliceRichNode(<b>a👍🏽b</b>, 2)}</p>)
    expect(container.textContent).toBe('a👍🏽')
  })

  it('trims trailing whitespace from a cut offset', () => {
    expect(trimTrailingWhitespace(['a', ' ', ' ', 'b'], 3)).toBe(1)
    expect(trimTrailingWhitespace(['a', 'b'], 5)).toBe(2)
  })

  it('changes the signature only when structure or text changes', () => {
    expect(richNodeSignature(<b className="x">hi</b>)).toBe(richNodeSignature(<b className="x">hi</b>))
    expect(richNodeSignature(<b>hi</b>)).not.toBe(richNodeSignature(<i>hi</i>))
    expect(richNodeSignature(<b>hi</b>)).not.toBe(richNodeSignature(<b>ho</b>))
  })
})

// ─── Rich engine ──────────────────────────────────────────────────────────────

describe('rich content (JSX children)', () => {
  const richLong = (
    <>
      Read the <a href="/docs">documentation</a> first. <strong>{LONG}</strong>
    </>
  )

  it('truncates JSX content and keeps the link element intact', () => {
    const { container } = renderRich(richLong)
    const content = visibleContent(container)

    expect(content.querySelector('a')?.getAttribute('href')).toBe('/docs')
    expect(content.textContent).toContain('… ')
    expect(content.textContent!.length).toBeLessThan(LONG.length)
    expect(screen.getByTestId('more')).toBeInTheDocument()
    expect(screen.getByTestId('toggle')).toBeInTheDocument()
  })

  it('fits the clipped fragment + ellipsis + more within the line budget', () => {
    const { container } = renderRich(richLong, 2)
    const textLength = Array.from(visibleContent(container).textContent ?? '').length
    expect(textLength * CHAR_PX).toBeLessThanOrEqual(2 * WIDTH)
    // Binary search should fill the budget, not stop early.
    expect((textLength + 1) * CHAR_PX).toBeGreaterThan(2 * WIDTH - CHAR_PX * 8)
  })

  it('does not end the clipped fragment on whitespace before the ellipsis', () => {
    const { container } = renderRich(richLong)
    const text = visibleContent(container).textContent ?? ''
    expect(text).not.toMatch(/\s… /)
  })

  it('leaves short JSX untouched with no toggle', () => {
    const { container } = renderRich(
      <>
        Short <em>note</em>
      </>
    )
    expect(visibleContent(container).textContent).toBe('Short note')
    expect(screen.queryByTestId('more')).toBeNull()
    expect(screen.queryByTestId('toggle')).toBeNull()
  })

  it('unmounts the hidden measurer once the search completes', () => {
    const { container } = renderRich(richLong)
    expect(container.querySelector('[style*="-9999px"]')).toBeNull()
  })

  it('keeps links in the a11y tree (not inside aria-hidden)', () => {
    const { container } = renderRich(richLong)
    const link = visibleContent(container).querySelector('a')!
    expect(link.closest('[aria-hidden="true"]')).toBeNull()
  })

  it('renders the full JSX plus `less` when expanded, and collapses again', () => {
    const { container } = renderRich(richLong)
    fireEvent.click(screen.getByTestId('more'))

    const content = visibleContent(container)
    expect(content.textContent).toContain(LONG.trim())
    expect(content.querySelector('strong')).not.toBeNull()
    fireEvent.click(screen.getByTestId('less'))
    expect(screen.getByTestId('more')).toBeInTheDocument()
  })

  it('renders an atomic component whole or not at all', () => {
    const { container } = renderRich(
      <>
        {'x'.repeat(60)} <Mention id={7} /> {LONG}
      </>
    )
    const mention = visibleContent(container).querySelector('[data-testid="mention-7"]')
    expect(mention?.textContent).toBe('@user7')
  })
})
