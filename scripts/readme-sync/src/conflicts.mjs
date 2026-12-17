import { MARKER, normalizeEol } from './blocks.mjs';

const START = /^<<<<<<<( |$)/;
const BASE = /^\|\|\|\|\|\|\|( |$)/;
const SEPARATOR = /^=======$/;
const END = /^>>>>>>>( |$)/;

/** Lines of the incoming side of a conflict hunk (base section of diff3 dropped). */
function incomingSide(hunk) {
  const separator = hunk.findIndex((line) => SEPARATOR.test(line));
  return separator < 0 ? null : hunk.slice(separator + 1, -1);
}

/**
 * Replaces each conflict that sits entirely inside one `gen:*` block (and touches no marker)
 * with its incoming side; any other conflict is left as it is. The blocks are regenerated
 * afterwards, so which side wins only matters for the text between the markers.
 */
export function resolveGeneratedConflicts(text) {
  const lines = normalizeEol(text).split('\n');
  const out = [];
  const resolved = [];
  let unresolved = 0;
  let open = null;

  for (let i = 0; i < lines.length; i += 1) {
    if (!START.test(lines[i])) {
      for (const [, closing, name] of lines[i].matchAll(MARKER)) open = closing ? null : name;
      out.push(lines[i]);
      continue;
    }
    const end = lines.findIndex((line, at) => at > i && END.test(line));
    const hunk = end < 0 ? null : lines.slice(i, end + 1);
    const incoming = hunk && incomingSide(hunk);
    const touchesMarker = hunk?.some((line) => [...line.matchAll(MARKER)].length > 0);
    if (!incoming || touchesMarker || open === null) {
      unresolved += 1;
      out.push(...(hunk ?? lines.slice(i)));
    } else {
      if (!resolved.includes(open)) resolved.push(open);
      out.push(...incoming);
    }
    if (!hunk) break;
    i = end;
  }
  return { text: out.join('\n'), resolved, unresolved };
}
