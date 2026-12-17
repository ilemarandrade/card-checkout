export const MARKER = /<!--\s*(\/?)gen:([a-z][a-z0-9-]*)\s*-->/g;

export function normalizeEol(text) {
  return text.replace(/\r\n/g, '\n');
}

/** Returns every block as { name, start, end } where start/end delimit the body. */
function scan(text) {
  const blocks = [];
  let open = null;
  for (const match of text.matchAll(MARKER)) {
    const [marker, closing, name] = match;
    if (closing) {
      if (!open || open.name !== name) throw new Error(`gen:${name}: cierre sin apertura`);
      blocks.push({ name, start: open.bodyStart, end: match.index });
      open = null;
    } else {
      if (open) throw new Error(`gen:${name}: marcador anidado dentro de gen:${open.name}`);
      open = { name, bodyStart: match.index + marker.length };
    }
  }
  if (open) throw new Error(`gen:${open.name}: falta el marcador de cierre`);
  return blocks;
}

export function listBlocks(text) {
  return scan(text).map((block) => block.name);
}

export function replaceBlock(text, name, body) {
  const block = scan(text).find((candidate) => candidate.name === name);
  if (!block) throw new Error(`gen:${name}: el bloque no existe`);
  return `${text.slice(0, block.start)}\n\n${body.trim()}\n\n${text.slice(block.end)}`;
}
