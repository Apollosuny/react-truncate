import type React from 'react'

/**
 * CSS-only clamp applied until the first measurement. Without it the server
 * HTML (and any paint before measurement) shows the full text, and the page
 * jumps when the exact cutoff is applied.
 */
export function preMeasureClamp(lines: number): React.CSSProperties {
  return {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: Math.max(1, lines),
    overflow: 'hidden',
  }
}
