export function takeTextSliceThatFits(
  text: string,
  maxHeight: number,
  measureHeight: (candidate: string) => number,
  minimumLineHeight: number,
): { text: string; remainder: string } {
  if (!text) return { text: '', remainder: '' };
  const safeHeight = Math.max(maxHeight, minimumLineHeight);
  let low = 1;
  let high = text.length;
  let best = 0;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (measureHeight(text.slice(0, middle)) <= safeHeight) {
      best = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  if (best === 0) best = 1;
  if (best < text.length) {
    const whitespace = Math.max(text.lastIndexOf(' ', best - 1), text.lastIndexOf('\n', best - 1));
    if (whitespace > 0) best = whitespace + 1;
  }
  return { text: text.slice(0, best), remainder: text.slice(best) };
}
