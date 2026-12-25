/** Width available to text inside `el`: its box minus horizontal padding and borders. */
export function getContentWidth(el: HTMLElement, style: CSSStyleDeclaration): number {
  const inset = [
    style.paddingLeft,
    style.paddingRight,
    style.borderLeftWidth,
    style.borderRightWidth,
  ].reduce((sum, value) => sum + (parseFloat(value) || 0), 0)

  return Math.floor(el.getBoundingClientRect().width - inset)
}
