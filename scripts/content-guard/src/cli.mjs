#!/usr/bin/env node
// Usage: content-guard --staged | --message <file>
// Exit codes: 0 clean, 1 protected term found, 2 misconfigured (fails closed).
import { formatFinding, scanText } from './scan.mjs';
import { messageSource, stagedSources } from './sources.mjs';
import { GuardConfigError, loadTerms } from './terms.mjs';

const USAGE = 'Usage: content-guard --staged | --message <file>';

function sourcesFor(args) {
  if (args[0] === '--staged') return stagedSources();
  if (args[0] === '--message' && args[1]) return messageSource(args[1]);
  return null;
}

function main(args) {
  let terms;
  try {
    terms = loadTerms();
  } catch (error) {
    if (error instanceof GuardConfigError) {
      console.error(`content-guard: ${error.message}`);
      return 2;
    }
    throw error;
  }

  const sources = sourcesFor(args);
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

process.exitCode = main(process.argv.slice(2));
