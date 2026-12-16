const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Returns one finding per (term, line) match; termIndex and line are 1-based. */
export function scanText(text, terms) {
  const lowered = terms.map((term) => term.toLowerCase());
  const findings = [];
  text.split(/\r?\n/).forEach((content, lineIndex) => {
    const line = content.toLowerCase();
    lowered.forEach((term, termIndex) => {
      if (line.includes(term)) findings.push({ termIndex: termIndex + 1, line: lineIndex + 1 });
    });
  });
  return findings;
}

/** Hides every protected term inside a location (e.g. a file path) before it is printed. */
export function redact(location, terms) {
  return terms.reduce(
    (result, term) => result.replace(new RegExp(escapeRegExp(term), 'gi'), '***'),
    location,
  );
}

/** Human-readable finding that never contains the protected term itself. */
export function formatFinding({ termIndex, line }, location, terms) {
  return `content-guard: protected term #${termIndex} found in ${redact(location, terms)}:${line}`;
}
