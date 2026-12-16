import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);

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

export async function fetchIssues(exec = run) {
  const { stdout } = await exec('gh', [
    'issue',
    'list',
    '--state',
    'all',
    '--limit',
    '200',
    '--json',
    'number,title,state,milestone,labels',
  ]);
  return JSON.parse(stdout);
}
