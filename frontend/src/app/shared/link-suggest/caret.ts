/** the copied styles that decide where a letter lands in a textarea */
const PROPS = [
  'boxSizing', 'width', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  'fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'letterSpacing', 'lineHeight',
  'textIndent', 'textTransform', 'wordSpacing', 'tabSize',
] as const;

/**
 * Where the caret of a textarea is on screen (the bottom of its line). A textarea does not say,
 * so a hidden copy with the same text and styles is measured instead.
 */
export function caretPoint(field: HTMLTextAreaElement): { x: number; y: number } {
  const css = getComputedStyle(field);
  const copy = document.createElement('div');
  for (const p of PROPS) {
    copy.style[p] = css[p];
  }
  Object.assign(copy.style, {
    position: 'absolute', visibility: 'hidden', top: '0', left: '-9999px',
    whiteSpace: 'pre-wrap', overflowWrap: 'break-word', height: 'auto',
  });
  copy.textContent = field.value.slice(0, field.selectionStart);
  const mark = document.createElement('span');
  mark.textContent = '\u200b';
  copy.appendChild(mark);
  document.body.appendChild(copy);
  const box = field.getBoundingClientRect();
  const x = box.left + mark.offsetLeft - field.scrollLeft;
  const y = box.top + mark.offsetTop + mark.offsetHeight - field.scrollTop;
  copy.remove();
  return { x, y };
}
