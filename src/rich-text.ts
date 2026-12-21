import React from 'react'
import { toGraphemes } from './graphemes'

/**
 * Pure helpers that treat a React node tree as a flat run of graphemes so the
 * rich-content engine can cut it at an arbitrary offset while keeping every
 * wrapping element (links, `<strong>`, custom components) intact.
 *
 * Traversal rules:
 * - strings / numbers contribute their grapheme clusters;
 * - an element whose `children` is a renderable node is descended into and
 *   re-cloned around the kept part (works for host elements, fragments and
 *   components that render their children, e.g. `<Link>`);
 * - any other element (`<img>`, `<br>`, `<Mention id={1} />`, render-prop
 *   children) is an atom: it occupies one slot and is kept or dropped whole.
 *
 * The cut position is found by measuring real layout, so a component that
 * renders extra text of its own only affects cut granularity, never accuracy.
 */

/** Placeholder grapheme for an atomic element (U+FFFC OBJECT REPLACEMENT). */
const ATOM = '￼'

type ElementWithChildren = React.ReactElement<{ children?: React.ReactNode }>

function isRenderableChildren(children: unknown): children is React.ReactNode {
  return children != null && typeof children !== 'function' && typeof children !== 'boolean'
}

function getTraversableChildren(element: React.ReactElement): React.ReactNode | undefined {
  const children = (element as ElementWithChildren).props?.children
  return isRenderableChildren(children) ? children : undefined
}

export function flattenGraphemes(node: React.ReactNode, out: string[] = []): string[] {
  if (node == null || typeof node === 'boolean') return out
  if (typeof node === 'string' || typeof node === 'number') {
    for (const g of toGraphemes(String(node))) out.push(g)
    return out
  }
  if (Array.isArray(node)) {
    for (const child of node) flattenGraphemes(child, out)
    return out
  }
  if (React.isValidElement(node)) {
    const children = getTraversableChildren(node)
    if (children === undefined) out.push(ATOM)
    else flattenGraphemes(children, out)
  }
  return out
}

/**
 * Largest cut `<= offset` that does not end on whitespace, so the ellipsis
 * hugs the last visible word (mirrors the plain-text engine's trailing trim).
 */
export function trimTrailingWhitespace(graphemes: string[], offset: number): number {
  let k = Math.min(offset, graphemes.length)
  while (k > 0 && /^\s+$/.test(graphemes[k - 1])) k--
  return k
}

interface SliceResult {
  node: React.ReactNode
  used: number
}

function sliceNode(node: React.ReactNode, budget: number): SliceResult {
  if (node == null || typeof node === 'boolean') return { node, used: 0 }

  if (typeof node === 'string' || typeof node === 'number') {
    const graphemes = toGraphemes(String(node))
    if (graphemes.length <= budget) return { node, used: graphemes.length }
    return { node: graphemes.slice(0, budget).join(''), used: budget }
  }

  if (Array.isArray(node)) {
    const kept: React.ReactNode[] = []
    let used = 0
    for (const child of node) {
      if (used >= budget) break
      const result = sliceNode(child, budget - used)
      if (result.used > 0) kept.push(result.node)
      used += result.used
    }
    return { node: kept, used }
  }

  if (React.isValidElement(node)) {
    const children = getTraversableChildren(node)
    if (children === undefined) {
      return budget >= 1 ? { node, used: 1 } : { node: null, used: 0 }
    }
    const total = flattenGraphemes(children).length
    if (total <= budget) return { node, used: total }

    const result = sliceNode(children, budget)
    if (result.used === 0) return { node: null, used: 0 }
    // Children are passed as varargs so React treats them as static (no
    // missing-key warnings for the unkeyed siblings inside a JSX element).
    const nextChildren = Array.isArray(result.node) ? result.node : [result.node]
    return {
      node: React.cloneElement(node, undefined, ...nextChildren),
      used: result.used,
    }
  }

  // Portals, promises and other exotic nodes cannot be split; keep as an atom.
  return budget >= 1 ? { node, used: 1 } : { node: null, used: 0 }
}

/** Keep the first `offset` graphemes of `node`, preserving element wrappers. */
export function sliceRichNode(node: React.ReactNode, offset: number): React.ReactNode {
  return sliceNode(node, Math.max(0, offset)).node
}

/**
 * Cheap structural fingerprint used to decide when the cut must be
 * re-measured. Captures text, element types and the layout-relevant
 * `className` / `style` props; consumers re-render with fresh JSX objects on
 * every parent render, so identity alone would re-measure constantly.
 */
export function richNodeSignature(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return JSON.stringify(String(node))
  if (Array.isArray(node)) return `[${node.map(richNodeSignature).join(',')}]`
  if (React.isValidElement(node)) {
    const { type } = node
    const typeName =
      typeof type === 'string'
        ? type
        : typeof type === 'function'
          ? type.name || 'Anonymous'
          : String((type as { displayName?: string })?.displayName ?? 'Exotic')
    const props = (node.props ?? {}) as { className?: unknown; style?: unknown; children?: unknown }
    const children = getTraversableChildren(node)
    return (
      `<${typeName}` +
      (props.className ? ` c=${JSON.stringify(props.className)}` : '') +
      (props.style ? ` s=${JSON.stringify(props.style)}` : '') +
      `>${children === undefined ? '' : richNodeSignature(children)}`
    )
  }
  return '?'
}
