import { MARKER, normalizeEol } from './blocks.mjs';

const START = /^<<<<<<<( |$)/;
const SEPARATOR = /^=======$/;
const END = /^>>>>>>>( |$)/;

const markersOf = (line) => [...line.matchAll(MARKER)];

/**
 * Lines of the incoming side when `lines` is exactly one well-formed conflict
 * (`<<<<<<<`, optional diff3 base, one `=======`, `>>>>>>>`); null otherwise.
 */
function incomingSide(lines) {
  const separators = lines.flatMap((line, at) => (SEPARATOR.test(line) ? [at] : []));
  const inner = lines.slice(1, -1);
  const malformed = inner.some((line) => START.test(line) || END.test(line));
  return separators.length === 1 && !malformed ? lines.slice(separators[0] + 1, -1) : null;
}

/**
 * Replaces each conflict that sits entirely inside one `gen:*` block (and touches no marker)
 * with its incoming side; any other conflict is left as it is. The blocks are regenerated
 * afterwards, so which side wins only matters for the text between the markers.
 * Malformed block markers (nested, mismatched, unclosed) switch resolution off from there on.
 */
export function resolveGeneratedConflicts(text) {
  const lines = normalizeEol(text).split('\n');
  const out = [];
  const resolved = [];
  let unresolved = 0;
  let open = null;
  let invalid = false;

  const track = (line) => {
    for (const [, closing, name] of markersOf(line)) {
      if (closing && name === open) open = null;
      else if (!closing && open === null) open = name;
      else invalid = true;
    }
  };
  const keep = (kept) => {
    for (const line of kept) {
      track(line);
      out.push(line);
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    if (!START.test(lines[i])) {
      keep([lines[i]]);
      continue;
    }
    const next = lines.findIndex((line, at) => at > i && (START.test(line) || END.test(line)));
    const hunk = next >= 0 && END.test(lines[next]) ? lines.slice(i, next + 1) : null;
    const incoming = hunk && incomingSide(hunk);
    const insideBlock = open !== null && !invalid && !hunk?.some((line) => markersOf(line).length);
    if (incoming && insideBlock) {
      if (!resolved.includes(open)) resolved.push(open);
      out.push(...incoming);
      i = next;
    } else {
      unresolved += 1;
      keep(hunk ?? [lines[i]]);
      i += (hunk?.length ?? 1) - 1;
    }
  }
  if (open !== null || invalid) {
    // the file ended with a block still open, or markers were malformed: nothing is trusted
    return unresolvedOnly(text, lines);
  }
  return { text: out.join('\n'), resolved, unresolved };
}

function unresolvedOnly(text, lines) {
  const count = lines.filter((line) => START.test(line)).length;
  return { text: normalizeEol(text), resolved: [], unresolved: count };
}
