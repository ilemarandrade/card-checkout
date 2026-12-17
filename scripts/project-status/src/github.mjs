import { parseLinkedIssues } from './linked-issues.mjs';

/** GitHub REST access through an injected `rest(method, path, body)` function. */
export function createGithub({ rest, repo }) {
  return {
    async issue(number) {
      return rest('GET', `/repos/${repo}/issues/${number}`);
    },

    /** The issue, or `null` when it does not exist. */
    async findIssue(number) {
      try {
        return await rest('GET', `/repos/${repo}/issues/${number}`);
      } catch (error) {
        if (error instanceof Error && / 404 /.test(error.message)) return null;
        throw error;
      }
    },

    async pull(number) {
      return rest('GET', `/repos/${repo}/pulls/${number}`);
    },

    async prsForCommit(sha) {
      return rest('GET', `/repos/${repo}/commits/${sha}/pulls`);
    },

    /**
     * The merged PR that closes `issue`, with its merge commit, whatever its base: a stacked PR
     * may merge into its parent's branch. Callers check the merge reached the deployed commit.
     */
    async mergedPrFor(issue) {
      const pulls = await rest('GET', `/repos/${repo}/pulls?state=closed&per_page=100`);
      const pull = pulls.find(
        (candidate) => candidate.merged_at && parseLinkedIssues(candidate.body).includes(issue),
      );
      return pull ? { number: pull.number, mergeSha: pull.merge_commit_sha } : null;
    },

    /** Comments and closes once; returns false when the issue was already closed. */
    async closeIssue(number, comment) {
      const current = await rest('GET', `/repos/${repo}/issues/${number}`);
      if (current.state === 'closed') return false;
      await rest('POST', `/repos/${repo}/issues/${number}/comments`, { body: comment });
      await rest('PATCH', `/repos/${repo}/issues/${number}`, {
        state: 'closed',
        state_reason: 'completed',
      });
      return true;
    },
  };
}
