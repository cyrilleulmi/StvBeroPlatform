// @ts-expect-error: the build loads the stylesheet as text, TypeScript has no type for it
import stylesheet from '../../styles.css' with { loader: 'text' };

/**
 * VAR-04: every colour of the event variants can be read in every theme (4.5:1, WCAG 1.4.3). The colours are
 * the `--tag-*` variables of styles.css; checking the values covers all of them at once, which a page with a few
 * variants on it does not.
 */
const styles = stylesheet as string;
const COLORS = ['green', 'teal', 'blue', 'violet', 'pink', 'red', 'orange', 'yellow', 'grey'];

const THEMES = {
  light: ':root,',
  dark: "[data-theme='dark'] {",
  'dark («System»)': ':root:not([data-theme]) {',
};

/** The variables of the block that starts with the selector. The blocks of the themes hold no nested braces. */
function variables(selector: string): Map<string, string> {
  const start = styles.indexOf(selector);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const block = styles.slice(start, styles.indexOf('}', start));
  return new Map([...block.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe('colours of the event variants (VAR-04)', () => {
  for (const [theme, selector] of Object.entries(THEMES)) {
    it(`reach 4.5:1 on their soft background and on a card: ${theme}`, () => {
      const vars = variables(selector);
      const weak: string[] = [];
      for (const color of COLORS) {
        for (const background of [`--tag-${color}-soft`, '--surface']) {
          const text = vars.get(`--tag-${color}`);
          const back = vars.get(background);
          expect(text && back, `--tag-${color} and ${background}`).toBeTruthy();
          if (contrast(text!, back!) < 4.5) weak.push(`--tag-${color} on ${background}`);
        }
      }
      expect(weak).toEqual([]);
    });
  }
});
