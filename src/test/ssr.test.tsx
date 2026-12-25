import React from 'react'
import { render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Truncate } from '../truncate'

const LONG = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(8)

const contents: [string, React.ReactNode][] = [
  ['string', LONG],
  ['rich', <><strong>Ana</strong> {LONG}</>],
]

function tree(content: React.ReactNode, defaultExpanded = false) {
  return (
    <Truncate lines={2} defaultExpanded={defaultExpanded}>
      <Truncate.Content moreLabel="See more" style={{ color: 'red' }}>
        {content}
      </Truncate.Content>
    </Truncate>
  )
}

describe.each(contents)('server rendering (%s content)', (_name, content) => {
  const originalRect = Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect')!

  beforeEach(() => {
    // 300px wide; one 20px line per <br>-separated row, or per 300px of 8px glyphs.
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const rows = this.querySelectorAll('br').length
      const wrapped = Math.ceil(((this.textContent ?? '').length * 8) / 300)
      return { width: 300, height: (rows ? rows + 1 : wrapped) * 20 } as DOMRect
    }
  })

  afterEach(() => {
    Object.defineProperty(Element.prototype, 'getBoundingClientRect', originalRect)
  })

  it('clamps collapsed HTML while keeping the full text in it', () => {
    const html = renderToString(tree(content))
    expect(html).toContain('-webkit-line-clamp:2')
    expect(html).toContain(LONG)
    expect(html).toContain('color:red')
  })

  it('does not clamp expanded HTML', () => {
    expect(renderToString(tree(content, true))).not.toContain('line-clamp')
  })

  it('hydrates without mismatch and drops the clamp once measured', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = renderToString(tree(content))
    expect(container.innerHTML).toContain('line-clamp')

    const { getByRole } = render(tree(content), { container, hydrate: true })

    expect(getByRole('button', { name: 'See more' })).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('line-clamp')
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })
})
