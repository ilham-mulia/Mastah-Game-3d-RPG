// Walking through menus with the arrow keys.
export const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

// Selects the nearest button of `root` in the direction of an arrow.
export function moveFocus(root, [dx, dy]) {
  const center = (r) => [r.left + r.width / 2, r.top + r.height / 2];
  const [x, y] = center(document.activeElement.getBoundingClientRect());
  let best = null, least = Infinity;
  for (const button of root.querySelectorAll('button:not(:disabled), input, summary, a')) {
    const box = button.getBoundingClientRect();
    if (!box.width || button === document.activeElement) continue;
    const [bx, by] = center(box);
    const ahead = (bx - x) * dx + (by - y) * dy, aside = Math.abs((bx - x) * dy) + Math.abs((by - y) * dx);
    if (ahead > 4 && ahead + aside * 2.5 < least) [best, least] = [button, ahead + aside * 2.5];
  }
  best?.focus();
}
