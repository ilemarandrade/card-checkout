const KEYWORDS = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)/gi;

/** Issue numbers a PR body closes (`Closes #3`, `fixes #12`...), without duplicates, in order. */
export function parseLinkedIssues(body) {
  const found = [];
  for (const match of String(body ?? '').matchAll(KEYWORDS)) {
    const issue = Number(match[1]);
    if (!found.includes(issue)) found.push(issue);
  }
  return found;
}
