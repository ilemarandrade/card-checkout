import { readFile } from 'node:fs/promises';

async function readOrNull(path, parse) {
  try {
    return parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export const readJsonOrNull = (path) => readOrNull(path, JSON.parse);
export const readTextOrNull = (path) => readOrNull(path, (text) => text);
