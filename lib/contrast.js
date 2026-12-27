/**
 * lib/contrast.js - WCAG contrast, the one implementation.
 *
 * The CLI (scripts/contrast.mjs) and the DSH plugin (dsh/index.js) both import this,
 * so a reviewer who asks for a number in a chat and a reviewer who runs the script
 * get the same answer. Duplicating this math is how two tools drift apart.
 */

const CSS_NAMED = {
  black: '#000000', white: '#ffffff', red: '#ff0000', lime: '#00ff00', blue: '#0000ff',
  yellow: '#ffff00', cyan: '#00ffff', aqua: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff',
  silver: '#c0c0c0', gray: '#808080', grey: '#808080', maroon: '#800000', olive: '#808000',
  green: '#008000', purple: '#800080', teal: '#008080', navy: '#000080',
};

export class ColorError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ColorError';
  }
}

/** Parse #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), rgba(), or a CSS named color. */
export function parseColor(input) {
  if (typeof input !== 'string' || !input.trim()) throw new ColorError('empty color');
  let value = input.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(CSS_NAMED, value)) value = CSS_NAMED[value];

  const hex = value.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) throw new ColorError(`unsupported hex length in "${input}"`);
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
      source: input,
    };
  }

  const fn = value.match(/^rgba?\(([^)]+)\)$/);
  if (fn) {
    // Accept the numeric subset of CSS Color 4's two RGB syntaxes. Do not
    // discard empty components, extra alpha values or mixed separators.
    // https://www.w3.org/TR/css-color-4/#rgb-functions
    const number = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i;
    const body = fn[1].trim();
    let fields;
    if (body.includes(',')) {
      fields = body.split(',').map(part => part.trim());
      if (fields.length !== 3 && fields.length !== 4) throw new ColorError(`bad rgb() in "${input}"`);
    } else {
      const sides = body.split('/');
      if (sides.length > 2) throw new ColorError(`bad rgb() in "${input}"`);
      fields = sides[0].trim().split(/\s+/);
      if (fields.length !== 3) throw new ColorError(`bad rgb() in "${input}"`);
      if (sides.length === 2) fields.push(sides[1].trim());
    }
    if (!fields.every(part => number.test(part) && Number.isFinite(Number(part)))) {
      throw new ColorError(`bad rgb() in "${input}"`);
    }
    const [r, g, b, a = 1] = fields.map(Number);
    if ([r, g, b].some((n) => n < 0 || n > 255)) throw new ColorError(`rgb out of range in "${input}"`);
    if (a < 0 || a > 1) throw new ColorError(`alpha out of range in "${input}"`);
    return { r, g, b, a, source: input };
  }

  throw new ColorError(`cannot parse color "${input}" (use #rgb, #rrggbb, rgb(), or a CSS name)`);
}

/** Source-over composite of a possibly translucent color onto an opaque backdrop. */
export function composite(fg, bg) {
  if (fg.a >= 1) return { r: fg.r, g: fg.g, b: fg.b };
  const mix = (f, b) => Math.round(f * fg.a + b * (1 - fg.a));
  return { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b) };
}

/** WCAG 2.x relative luminance. */
export function luminance({ r, g, b }) {
  const channel = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Convert to an 8-bit CSS hex colour (fractional channels are rounded). */
export function toHex({ r, g, b }) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

// Keep the rendered evidence exactly equal to the channels used for the
// ratio. CSS RGB numeric components can be fractional; hexadecimal notation
// represents integer byte values. Serializing fractions directly in base 16
// would create an invalid colour such as #99.899.899.8, while rounding the
// evidence could imply a different ratio at the pass/fail boundary.
// https://www.w3.org/TR/css-color-4/#rgb-functions
function renderedColor({ r, g, b }) {
  return [r, g, b].every(Number.isInteger)
    ? toHex({ r, g, b })
    : `rgb(${r} ${g} ${b})`;
}

/**
 * Minimum ratio for a text context. Thresholds come from data/tokens.json, not from
 * constants here, so changing the policy is a data edit and not a code edit.
 */
export function textThreshold({ sizePt, weight, pack }, tokens) {
  const c = tokens.contrast;
  if (pack === 'web') {
    // WCAG large-scale roman text requires an actual size, at least 18 pt
    // or 14 pt bold. Do not assume semibold equals bold or infer the size.
    const bold = /^(bold|heavy|black|700|800|900)$/i.test(String(weight || ''));
    const large = Number.isFinite(sizePt)
      && (sizePt >= c.largeFromPt || (bold && sizePt >= c.wcagBoldFromPt));
    return {
      ratio: large ? c.largeRatio : c.bodyRatio,
      why: large ? 'WCAG 2.2 SC 1.4.3: large-scale text' : 'WCAG 2.2 SC 1.4.3: large-scale size not established',
      provenance: c.wcagTextProvenance,
      cite: c.wcagTextCite,
    };
  }
  const bold = /bold|semibold|700|600|heavy|black/i.test(String(weight || ''));
  const result = (ratio, why) => ({ ratio, why: `Apple HIG contrast guidance: ${why}`, provenance: c.provenance, cite: c.cite });
  if (bold) return result(c.boldRatio, 'bold text at any size');
  if (Number.isFinite(sizePt) && sizePt >= c.largeFromPt) {
    return result(c.largeRatio, `${sizePt} pt is large text`);
  }
  if (Number.isFinite(sizePt)) {
    return result(c.bodyRatio, `${sizePt} pt is body text`);
  }
  return result(c.bodyRatio, `body text up to ${c.bodyMaxPt} pt`);
}

/**
 * Grade one pair.
 * @param {string} fgRaw
 * @param {string} bgRaw
 * @param {{sizePt?: number|null, weight?: string|null, ui?: boolean}} opts
 * @param {object} tokens  the parsed data/tokens.json
 */
export function evaluate(fgRaw, bgRaw, opts, tokens) {
  const fg = parseColor(fgRaw);
  const bgParsed = parseColor(bgRaw);
  const assumptions = [];

  // A translucent backdrop has no fixed ratio; composite over white and say so.
  let bg = bgParsed;
  if (bgParsed.a < 1) {
    bg = composite(bgParsed, { r: 255, g: 255, b: 255 });
    assumptions.push(`backdrop ${bgRaw} is translucent; composited over #ffffff`);
  }
  const effectiveFg = composite(fg, bg);
  if (fg.a < 1) assumptions.push(`foreground ${fgRaw} is translucent; composited onto the backdrop`);

  const ratio = contrastRatio(effectiveFg, bg);
  const threshold = opts.ui
    ? { ratio: tokens.contrast.nonTextRatio, why: 'non-text element or control boundary (WCAG 1.4.11)', provenance: tokens.contrast.nonTextProvenance, cite: tokens.contrast.nonTextCite }
    : textThreshold({ sizePt: opts.sizePt, weight: opts.weight, pack: opts.pack }, tokens);
  if (!opts.ui && opts.pack && opts.pack !== 'apple' && opts.pack !== 'web') {
    assumptions.push(`no text contrast policy implemented for pack "${opts.pack}"; the Apple HIG guidance is reported, not compliance with that pack`);
  }

  const rounded = Math.round(ratio * 100) / 100;
  return {
    foreground: fg.source,
    background: bgParsed.source,
    foregroundRendered: renderedColor(effectiveFg),
    backgroundRendered: renderedColor(bg),
    ratio: rounded,
    ratioExact: Math.round(ratio * 10000) / 10000,
    required: threshold.ratio,
    reason: threshold.why,
    pass: ratio + 1e-9 >= threshold.ratio,
    margin: Math.round((ratio - threshold.ratio) * 100) / 100,
    sizePt: opts.sizePt ?? null,
    weight: opts.weight ?? null,
    assumptions,
    provenance: threshold.provenance,
    cite: threshold.cite,
  };
}

// These names are understood by the existing threshold engine. A batch
// token must match exactly; the engine's substring matching is not a parser.
const PAIR_WEIGHTS = new Set(['regular', 'normal', 'medium', 'semibold', 'bold', 'heavy', 'black']);

function pairWeight(raw) {
  const weight = String(raw).toLowerCase();
  if (!PAIR_WEIGHTS.has(weight)) throw new ColorError(`unknown weight "${raw}"; use ${[...PAIR_WEIGHTS].join(', ')}`);
  return weight;
}

/**
 * Evaluate a text file of "fg bg [size] [weight] [ui]" pairs. All batch entry
 * points share this parser, including review, so a control cannot accidentally
 * become body text in one of them. Bad rows abort the batch with a line number.
 */
export function evaluatePairLines(text, opts, tokens) {
  const rows = [];
  const defaultWeight = opts.weight == null ? null : pairWeight(opts.weight);
  const defaultSize = opts.sizePt ?? null;
  if (defaultSize !== null && (!Number.isFinite(defaultSize) || defaultSize < 0)) {
    throw new ColorError('bad --size: expected a finite non-negative size');
  }
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    // A hash followed by whitespace is an unambiguous comment; a hash with
    // attached characters in a color position might instead be a malformed hex.
    if (!line || /^#(?:\s|$)/.test(line)) continue;
    try {
      const fields = line.match(/^((?:rgba?\([^)]*\)|\S+))\s+((?:rgba?\([^)]*\)|\S+))(?=\s|$)(.*)$/i);
      if (!fields) throw new ColorError('expected a foreground and a background');
      const [, fg, bg, tail] = fields;
      if (fg === '#' || bg === '#') throw new ColorError('expected a foreground and a background');
      const modifiers = tail.trim().split(/\s+/).filter(Boolean);
      let ui = Boolean(opts.ui);
      let sizePt = defaultSize === 0 ? null : defaultSize;
      let weight = defaultWeight;
      let foundUi = false;
      let foundSize = false;
      let foundWeight = false;
      for (const token of modifiers) {
        if (token.startsWith('#')) break;
        if (token.toLowerCase() === 'ui') {
          if (foundUi) throw new ColorError('duplicate ui flag');
          foundUi = true;
          ui = true;
        } else if (Number.isFinite(Number(token))) {
          if (foundSize) throw new ColorError('duplicate size');
          foundSize = true;
          const size = Number(token);
          if (size < 0) throw new ColorError('negative text size');
          sizePt = size === 0 ? null : size;
        } else {
          if (foundWeight) throw new ColorError('duplicate or unexpected weight');
          foundWeight = true;
          weight = pairWeight(token);
        }
      }
      rows.push({ line: index + 1, result: evaluate(fg, bg, { ui, sizePt, weight, pack: opts.pack }, tokens) });
    } catch (error) {
      if (error instanceof ColorError) throw new ColorError(`pair line ${index + 1}: ${error.message}`);
      throw error;
    }
  }
  if (!rows.length) throw new ColorError('pair file has no color pairs');
  return rows;
}

/** WCAG guidance for the next step, computed rather than guessed. */
export function suggest(evaluation) {
  if (evaluation.pass) return null;
  const direction = luminance(parseColor(evaluation.backgroundRendered))
    > luminance(parseColor(evaluation.foregroundRendered))
    ? 'darken the text'
    : 'lighten the text';
  return `${direction} or move the surface; short by ${Math.abs(evaluation.margin)} at ${evaluation.required}:1`;
}
