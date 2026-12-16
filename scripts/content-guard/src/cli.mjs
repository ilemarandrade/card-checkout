#!/usr/bin/env node
// Usage: content-guard --staged | --message <file> | --history | --github
// Exit codes: 0 clean, 1 protected term found, 2 misconfigured (fails closed).
import { pathToFileURL } from 'node:url';

import { formatFinding, scanText } from './scan.mjs';
import { githubSources, historySources, messageSource, stagedSources } from './sources.mjs';
import { GuardConfigError, loadTerms } from './terms.mjs';

const USAGE = 'Usage: content-guard --staged | --message <file> | --history | --github';

function sourcesFor(args, options) {
  if (args[0] === '--staged') return stagedSources();
  if (args[0] === '--history') return historySources(options);
  if (args[0] === '--github') return githubSources(options);
  if (args[0] === '--message' && args[1]) return messageSource(args[1]);
  return null;
}

/** Runs the guard; `run`, `env` and `repo` are injectable so the scans can be tested offline. */
export function main(args, { run, env = process.env, repo } = {}) {
  let terms;
  try {
    terms = loadTerms({ env });
  } catch (error) {
    if (error instanceof GuardConfigError) {
      console.error(`content-guard: ${error.message}`);
      return 2;
    }
    throw error;
  }

  let sources;
  try {
    sources = sourcesFor(args, { run, repo });
  } catch (error) {
    // Fails closed: a scan that could not read its source is not a clean scan.
    console.error(
      `content-guard: could not read the sources (${error instanceof Error ? error.message.split('\n')[0] : 'unknown error'})`,
    );
    return 2;
  }
  if (!sources) {
    console.error(USAGE);
    return 2;
  }

  const messages = sources.flatMap(({ location, text }) =>
    scanText(text, terms).map((finding) => formatFinding(finding, location, terms)),
  );
  messages.forEach((message) => console.error(message));
  return messages.length > 0 ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = main(process.argv.slice(2));
}
