/**
 * lib/report.js - build and render a review in the shape SKILL.md specifies.
 *
 * The point of building the report as data is that the DSH plugin can render it as a
 * tool result and the CLI can render it as Markdown without either one re-implementing
 * the format. Format drift between a chat answer and a saved file is a real failure mode.
 */

export const SEVERITIES = ['critical', 'high', 'medium', 'low'];

const SEVERITY_LABEL = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };

export const PROVENANCE = ['apple-hig', 'wcag', 'platform', 'community', 'judgment'];

/**
 * Grade a summary from its findings, per SKILL.md:
 *   Critical issues - any Critical
 *   Needs work      - several High
 *   Good            - no Critical, at most a couple of High
 *   Excellent       - nothing above Medium, and the craft lens found a point of view
 */
export function ratingOf(findings, { hasPointOfView = false } = {}) {
  const critical = findings.filter((f) => f.severity === 'critical').length;
  const high = findings.filter((f) => f.severity === 'high').length;
  const aboveMedium = findings.filter((f) => f.severity === 'critical' || f.severity === 'high').length;
  if (critical > 0) return 'Critical issues';
  if (high >= 3) return 'Needs work';
  if (high > 0 || aboveMedium > 0) return 'Good';
  return hasPointOfView ? 'Excellent' : 'Good';
}

/** Create a review accumulator. */
export function createReview({ name, spec, loaded = [], measured = {}, notChecked = null }) {
  return {
    name: name || 'Untitled screen',
    spec: spec || 'not determined',
    loaded,
    measured,
    notChecked,
    findings: [],
    craftNotes: [],
    whatWorks: [],
    platformNotes: [],
  };
}

/**
 * Add one finding. `what`, `why`, `fix` are required; `severity` and `provenance` are
 * normalized so a caller cannot invent a third grade or an untagged claim.
 */
export function addFinding(review, finding) {
  const severity = SEVERITIES.includes(finding.severity) ? finding.severity : 'medium';
  const provenance = PROVENANCE.includes(finding.provenance) ? finding.provenance : 'judgment';
  // A community or judgment note can never outrank Medium: it is not a requirement.
  const capped = (provenance === 'community' || provenance === 'judgment') && severity === 'critical'
    ? 'high'
    : severity;
  review.findings.push({
    what: finding.what,
    why: finding.why,
    fix: finding.fix,
    severity: capped,
    provenance,
    cite: finding.cite || null,
    where: finding.where || null,
  });
  return review;
}

/** A finding built from a measured contrast failure. */
export function findingFromContrast(result, { where = null } = {}) {
  const need = result.required;
  return {
    what: `${result.foreground} on ${result.background} measures ${result.ratio}:1, below the ${need}:1 minimum`,
    why: `${result.reason} (${result.provenance}). Short by ${Math.abs(result.margin)}.`,
    fix: `Move one end of the pair until the ratio clears ${need}:1. ${
      result.pass ? '' : 'Darken the text or lighten the surface, then re-measure.'
    }`,
    severity: need >= 4.5 ? 'critical' : 'high',
    provenance: result.provenance.startsWith('wcag') ? 'wcag' : 'apple-hig',
    cite: result.cite || 'hig/accessibility.md › Color and effects',
    where,
  };
}

/** A finding built from a confirmed slop hit. */
export function findingFromSlop(hit, { confirmed = true, where = null } = {}) {
  const severity = !confirmed ? 'low' : hit.weight === 3 ? 'high' : hit.weight === 2 ? 'high' : 'low';
  return {
    what: `${hit.title}${hit.snippet ? ` — \`${hit.snippet}\`` : ''}`,
    why: `Undecided design of the "${hit.family}" family (references/slop-patterns.md › ${hit.ruleId}).`,
    fix: hit.fix || 'Decide the value, write it down, and apply it everywhere.',
    severity,
    provenance: 'judgment',
    cite: `references/slop-patterns.md › ${hit.ruleId}`,
    where: where || (hit.file ? `${hit.file}:${hit.line}` : null),
  };
}

function line(f) {
  const bits = [`- **${SEVERITY_LABEL[f.severity]}** ${f.what}`];
  if (f.where) bits.push(`  - Where: \`${f.where}\``);
  bits.push(`  - Why: ${f.why}`);
  if (f.cite) bits.push(`  - Cite: \`${f.cite}\` [${f.provenance}]`);
  else bits.push(`  - Provenance: [${f.provenance}]`);
  bits.push(`  - Fix: ${f.fix}`);
  return bits.join('\n');
}

/** Render as the Markdown the skill's report format specifies. */
export function toMarkdown(review, { hasPointOfView = false } = {}) {
  const rating = ratingOf(review.findings, { hasPointOfView });
  const out = [];
  out.push(`## Design review: ${review.name}`);
  out.push('');
  out.push(`**Spec**: ${review.spec}`);
  out.push(`**Loaded**: ${review.loaded.length ? review.loaded.join(', ') : 'not recorded'}`);
  const m = Object.entries(review.measured || {});
  if (m.length) out.push(`**Measured**: ${m.map(([k, v]) => `${k} ${v}`).join(', ')}`);
  if (review.notChecked) out.push(`**Not checked**: ${review.notChecked}`);
  out.push('');
  out.push('### Summary');
  out.push(`${rating}. ${review.findings.length} finding(s): ` +
    SEVERITIES.map((s) => `${review.findings.filter((f) => f.severity === s).length} ${s}`).join(', ') + '.');

  const critical = review.findings.filter((f) => f.severity === 'critical');
  if (critical.length) {
    out.push('');
    out.push('### Critical');
    out.push('Must fix: accessibility failures, convention breaks that confuse people.');
    out.push(critical.map(line).join('\n'));
  }

  const rest = review.findings.filter((f) => f.severity !== 'critical');
  if (rest.length) {
    out.push('');
    out.push('### Improvements');
    out.push(rest.map(line).join('\n'));
  }

  if (review.craftNotes.length) {
    out.push('');
    out.push('### Craft notes');
    out.push(review.craftNotes.join('\n'));
  }
  if (review.whatWorks.length) {
    out.push('');
    out.push('### What works');
    out.push(review.whatWorks.map((w) => `- ${w}`).join('\n'));
  }
  if (review.platformNotes.length) {
    out.push('');
    out.push('### Platform notes');
    out.push(review.platformNotes.map((w) => `- ${w}`).join('\n'));
  }
  return out.join('\n');
}

/** Render as a compact plain-text summary for a tool result. */
export function toText(review, { hasPointOfView = false, maxFindings = 12 } = {}) {
  const rating = ratingOf(review.findings, { hasPointOfView });
  const lines = [`${review.name}  —  ${rating}  —  spec: ${review.spec}`];
  if (review.notChecked) lines.push(`not checked: ${review.notChecked}`);
  lines.push('');
  const ordered = [...review.findings].sort(
    (a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity),
  );
  for (const f of ordered.slice(0, maxFindings)) {
    lines.push(`[${SEVERITY_LABEL[f.severity]}] ${f.what}`);
    if (f.where) lines.push(`  where: ${f.where}`);
    lines.push(`  why:   ${f.why}`);
    if (f.cite) lines.push(`  cite:  ${f.cite} [${f.provenance}]`);
    lines.push(`  fix:   ${f.fix}`);
  }
  if (ordered.length > maxFindings) lines.push(`... ${ordered.length - maxFindings} more`);
  for (const note of review.platformNotes) lines.push(`note: ${note}`);
  return lines.join('\n');
}

/** Machine-readable form, for a host that wants to render its own card. */
export function toJson(review, { hasPointOfView = false } = {}) {
  return {
    name: review.name,
    spec: review.spec,
    rating: ratingOf(review.findings, { hasPointOfView }),
    loaded: review.loaded,
    measured: review.measured,
    notChecked: review.notChecked,
    findings: review.findings,
    craftNotes: review.craftNotes,
    whatWorks: review.whatWorks,
    platformNotes: review.platformNotes,
  };
}
