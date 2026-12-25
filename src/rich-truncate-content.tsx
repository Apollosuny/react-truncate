import React, { useCallback, useMemo, useRef, useState } from 'react'
import { getContentWidth } from './content-width'
import { useTruncateContext } from './context'
import { useIsomorphicLayoutEffect } from './hooks/use-isomorphic-layout-effect'
import { preMeasureClamp } from './pre-measure-clamp'
import {
  flattenGraphemes,
  richNodeSignature,
  sliceRichNode,
  trimTrailingWhitespace,
} from './rich-text'
import { cx, resolveInlineToggles } from './toggle-helpers'
import type { TruncateContentProps } from './truncate-content'

// Sub-pixel rounding differs between the probe and the line reference.
const HEIGHT_TOLERANCE_PX = 1

interface Probe {
  /** Number of graphemes rendered in the measurer. */
  offset: number
  /** `false` for the initial "does everything fit?" probe. */
  withEllipsis: boolean
}

interface SearchState {
  lo: number
  hi: number
  /** Largest offset known to fit, `-1` until one is found. */
  best: number
}

interface CutResult {
  offset: number
  truncated: boolean
}

const measurerStyle: React.CSSProperties = {
  position: 'absolute',
  top: 0,
  left: '-9999px',
  visibility: 'hidden',
  pointerEvents: 'none',
  display: 'block',
}

/**
 * Rich-content engine: truncates arbitrary inline JSX (links, `<strong>`,
 * mentions, …). Canvas cannot measure markup, so this engine measures real
 * layout instead: it renders candidate cuts into a hidden, same-width measurer
 * and binary-searches the largest grapheme offset whose clipped tree +
 * ellipsis + `more` fits in `lines` line boxes.
 *
 * Each probe is a synchronous re-render triggered from a layout effect, so
 * the whole search completes before the browser paints (no flicker). The
 * measurer is only mounted while a search runs, so steady state renders the
 * content exactly once.
 */
export function RichTruncateContent({
  children,
  ellipsis = '... ',
  more,
  less,
  moreLabel,
  lessLabel,
  className,
  style = { display: 'block' },
  ...props
}: TruncateContentProps) {
  const { expanded, isTruncated, lines, toggle, setIsTruncated, contentId } =
    useTruncateContext()

  const { more: resolvedMore, less: resolvedLess } = resolveInlineToggles({
    more,
    less,
    moreLabel,
    lessLabel,
    contentId,
  })

  const containerRef = useRef<HTMLSpanElement>(null)
  const lineReferenceRef = useRef<HTMLSpanElement>(null)
  const probeRef = useRef<HTMLSpanElement>(null)
  const searchRef = useRef<SearchState | null>(null)
  const prevIsTruncatedRef = useRef<boolean | null>(null)

  const [targetWidth, setTargetWidth] = useState(0)
  const [fontsVersion, setFontsVersion] = useState(0)
  const [probe, setProbe] = useState<Probe | null>(null)
  const [result, setResult] = useState<CutResult | null>(null)

  // Fresh JSX objects arrive on every parent render; re-measure only when the
  // content's structure actually changes.
  const contentSignature = richNodeSignature(children)
  const ellipsisSignature = richNodeSignature(ellipsis)
  const graphemes = useMemo(() => flattenGraphemes(children), [contentSignature])

  // ── Container width + font readiness ───────────────────────────────
  const calcTargetWidth = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    const w = getContentWidth(el, window.getComputedStyle(el))
    if (w > 0) setTargetWidth(w)
  }, [])

  useIsomorphicLayoutEffect(() => {
    calcTargetWidth()
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(calcTargetWidth)
    ro.observe(el)

    let cancelled = false
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined
    fonts?.ready
      .then(() => {
        if (!cancelled) setFontsVersion((v) => v + 1)
      })
      .catch(() => {})

    return () => {
      cancelled = true
      ro.disconnect()
    }
  }, [calcTargetWidth])

  // ── Start a search whenever an input that affects layout changes ───
  useIsomorphicLayoutEffect(() => {
    if (expanded || !targetWidth) return
    searchRef.current = { lo: 0, hi: graphemes.length - 1, best: -1 }
    setProbe({ offset: graphemes.length, withEllipsis: false })
    // `more` is intentionally excluded (fresh closure each render); its width
    // is measured live because the measurer renders it on every probe.
  }, [targetWidth, contentSignature, ellipsisSignature, lines, expanded, fontsVersion])

  // ── Evaluate the current probe, then narrow or finish ──────────────
  useIsomorphicLayoutEffect(() => {
    const search = searchRef.current
    const probeEl = probeRef.current
    const lineReferenceEl = lineReferenceRef.current
    if (!probe || !search || !probeEl || !lineReferenceEl) return

    const finish = (offset: number, truncated: boolean) => {
      searchRef.current = null
      setProbe(null)
      setResult({ offset, truncated })
      if (truncated !== prevIsTruncatedRef.current) {
        prevIsTruncatedRef.current = truncated
        setIsTruncated(truncated)
      }
    }

    const maxHeight = lineReferenceEl.getBoundingClientRect().height
    const fits = probeEl.getBoundingClientRect().height <= maxHeight + HEIGHT_TOLERANCE_PX

    if (!probe.withEllipsis) {
      if (fits) {
        finish(graphemes.length, false)
        return
      }
    } else if (fits) {
      search.best = probe.offset
      search.lo = probe.offset + 1
    } else {
      search.hi = probe.offset - 1
    }

    if (search.lo > search.hi) {
      finish(trimTrailingWhitespace(graphemes, Math.max(search.best, 0)), true)
      return
    }
    setProbe({ offset: Math.floor((search.lo + search.hi) / 2), withEllipsis: true })
  }, [probe])

  // ── Render ─────────────────────────────────────────────────────────
  let collapsedContent: React.ReactNode = children
  if (result?.truncated && isTruncated) {
    // Unlike the plain-text engine there is no visually-hidden full copy: the
    // content may hold focusable elements (links), which must not be
    // duplicated or hidden from assistive tech. The visible fragment stays in
    // the a11y tree and the toggle exposes the rest.
    collapsedContent = (
      <>
        {sliceRichNode(children, result.offset)}
        <span aria-hidden="true">{ellipsis}</span>
        {resolvedMore?.(toggle)}
      </>
    )
  }

  // Clamp the container itself rather than a wrapper, so the DOM structure
  // consumers style against stays the same.
  const awaitingMeasurement = !expanded && !result

  return (
    <span
      ref={containerRef}
      id={contentId}
      className={cx('block', className)}
      style={awaitingMeasurement ? { ...style, ...preMeasureClamp(lines) } : style}
      {...props}
    >
      {expanded ? (
        <>
          {children}
          {resolvedLess && (
            <>
              {' '}
              {resolvedLess(toggle)}
            </>
          )}
        </>
      ) : (
        <>
          {collapsedContent}
          {probe && (
            <span aria-hidden="true" style={{ ...measurerStyle, width: targetWidth }}>
              <span ref={lineReferenceRef} style={{ display: 'block' }}>
                {Array.from({ length: Math.max(1, lines) }, (_, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <br />}
                    {' '}
                  </React.Fragment>
                ))}
              </span>
              <span ref={probeRef} style={{ display: 'block' }}>
                {probe.withEllipsis ? (
                  <>
                    {sliceRichNode(children, probe.offset)}
                    {ellipsis}
                    {resolvedMore?.(toggle)}
                  </>
                ) : (
                  children
                )}
              </span>
            </span>
          )}
        </>
      )}
    </span>
  )
}
