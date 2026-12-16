/**
 * Issue numbers in `fromStatus` whose merge commit is already part of the deployed commit.
 * `isAncestor(mergeSha)` tells whether that merge is included in what was deployed.
 */
export function selectDeployedIssues(items, { fromStatus, isAncestor }) {
  return items
    .filter((item) => item.status === fromStatus && isAncestor(item.mergeSha))
    .map((item) => item.issue);
}
