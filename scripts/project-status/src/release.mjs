/** Issue numbers still in QA whose merge commit is already in main. */
export function selectReleasedIssues(items, isAncestor) {
  return items
    .filter((item) => item.status === 'QA' && isAncestor(item.mergeSha))
    .map((item) => item.issue);
}
