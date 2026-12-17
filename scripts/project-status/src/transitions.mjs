/** Board status for an event, or null when the event moves nothing. */
export function statusFor({ type, baseRef }) {
  switch (type) {
    case 'issue_opened':
      return 'Todo';
    case 'pr_opened':
      // Stacked PRs target their parent's branch; only a release PR targets main.
      return baseRef === 'main' ? null : 'In Progress';
    case 'qa_deployed':
      return 'QA';
    case 'release':
      return 'Done';
    default:
      return null;
  }
}
