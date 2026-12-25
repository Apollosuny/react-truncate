import React from 'react'
import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Truncate } from '../truncate'

const BOX = 300
const CHAR_PX = 8
const LONG = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(8).trim()

const originalRect = Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect')!

beforeEach(() => {
  // Elements are BOX px wide unless inside a box with an explicit px width
  // (the rich measurer), or shrink-to-fit when inline-block. Height is one 20px line per <br> row or wrapped row.
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const textWidth = (this.textContent ?? '').length * CHAR_PX
    if ((this as HTMLElement).style.display === 'inline-block') {
      return { width: textWidth, height: 20 } as DOMRect
    }
    const sized = this.closest<HTMLElement>('[style*="width: "]')
    const width = sized ? parseFloat(sized.style.width) : BOX
    const rows = this.querySelectorAll('br').length
    const wrapped = Math.ceil(textWidth / width)
    return { width, height: (rows ? rows + 1 : wrapped) * 20 } as DOMRect
  }
})

afterEach(() => {
  Object.defineProperty(Element.prototype, 'getBoundingClientRect', originalRect)
})

/** Visible rows of string content, split at the rendered <br>s. */
function visibleRows(text: string, lines: number, style?: React.CSSProperties): string[] {
  const { container } = render(
    <Truncate lines={lines}>
      <Truncate.Content style={style}>{text}</Truncate.Content>
    </Truncate>
  )
  const content = container.querySelector('[id]')!.cloneNode(true) as HTMLElement
  content.querySelector('[style*="-9999px"]')!.remove()
  const visible = content.querySelector('[aria-hidden="true"]') ?? content
  visible.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
  return visible.textContent!.split('\n')
}

describe('newlines in string content', () => {
  it('starts one new line per newline', () => {
    expect(visibleRows('One\nTwo', 3)).toEqual(['One', 'Two'])
  })

  it('counts a blank line as one line', () => {
    expect(visibleRows('One\n\nTwo', 3)).toEqual(['One', '', 'Two'])
  })

  it('never renders more than `lines` lines', () => {
    const rows = visibleRows(`One\nTwo\n${LONG}`, 3)
    expect(rows).toHaveLength(3)
    expect(rows.slice(0, 2)).toEqual(['One', 'Two'])
    expect(rows[2]).toMatch(/\.\.\. $/)
  })

  it('truncates when only later paragraphs are cut off', () => {
    expect(visibleRows('One\nTwo\nThree', 2)).toEqual(['One', 'Two... '])
  })

  it('ignores trailing newlines', () => {
    expect(visibleRows('One\nTwo\n\n', 2)).toEqual(['One', 'Two'])
  })
})

describe('newlines in expanded string content', () => {
  function expandedHtml(text: string) {
    const { container } = render(
      <Truncate lines={2} defaultExpanded>
        <Truncate.Content>{text}</Truncate.Content>
      </Truncate>
    )
    return container.querySelector('[id]')!.innerHTML
  }

  it('keeps the line breaks shown while collapsed', () => {
    expect(expandedHtml('One\n\nTwo\n')).toBe('One<br><br>Two')
  })

  it('leaves text without newlines untouched', () => {
    expect(expandedHtml(LONG)).toBe(LONG)
  })
})

describe('padding on Truncate.Content', () => {
  const padding = { paddingLeft: 60, paddingRight: 40 }

  it('fits string lines inside the padding', () => {
    for (const row of visibleRows(LONG, 3, padding)) {
      expect(row.length * CHAR_PX).toBeLessThanOrEqual(BOX - 100)
    }
  })

  it('fits rich content inside the padding', () => {
    const { container } = render(
      <Truncate lines={3}>
        <Truncate.Content style={padding}>
          <strong>{LONG}</strong>
        </Truncate.Content>
      </Truncate>
    )
    const length = container.querySelector('[id]')!.textContent!.length
    expect(length * CHAR_PX).toBeLessThanOrEqual(3 * (BOX - 100))
  })
})
