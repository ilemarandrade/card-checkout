/** Board status for an event, or null when the event moves nothing. */
export function statusFor({ type, baseRef }) {
  switch (type) {
    case 'issue_opened':
      return 'Todo';
    case 'pr_opened':
      return baseRef === 'qa' ? 'In Progress' : null;
    case 'qa_deployed':
      return 'QA';
    case 'release':
      return 'Done';
    default:
      return null;
  }
}
