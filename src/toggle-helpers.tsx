import React from 'react'

export type InlineToggleRenderer = (toggle: () => void) => React.ReactNode

export function cx(...args: (string | undefined | null | false)[]) {
  return args.filter(Boolean).join(' ')
}

// Minimal reset for the default `moreLabel` / `lessLabel` button so it reads as
// inline text, not a chrome button. The label sits in its own unstyled span,
// `[data-truncate="toggle-label"]`: inline styles here would beat the consumer's CSS.
const defaultToggleStyle: React.CSSProperties = {
  background: 'none',
  border: 0,
  padding: 0,
  font: 'inherit',
  color: 'inherit',
  cursor: 'pointer',
}

function renderDefaultToggle(
  label: React.ReactNode,
  expanded: boolean,
  contentId: string,
  toggle: () => void
) {
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={expanded}
      aria-controls={contentId}
      data-truncate="toggle"
      style={defaultToggleStyle}
    >
      <span data-truncate="toggle-label">{label}</span>
    </button>
  )
}

/**
 * Labels are sugar over the render-prop form; an explicit `more`/`less`
 * always wins. The default button wires aria/focus correctly for you.
 */
export function resolveInlineToggles(options: {
  more?: InlineToggleRenderer
  less?: InlineToggleRenderer
  moreLabel?: React.ReactNode
  lessLabel?: React.ReactNode
  contentId: string
}): { more?: InlineToggleRenderer; less?: InlineToggleRenderer } {
  const { more, less, moreLabel, lessLabel, contentId } = options
  return {
    more:
      more ??
      (moreLabel != null
        ? (t: () => void) => renderDefaultToggle(moreLabel, false, contentId, t)
        : undefined),
    less:
      less ??
      (lessLabel != null
        ? (t: () => void) => renderDefaultToggle(lessLabel, true, contentId, t)
        : undefined),
  }
}
