import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const workflow = readFileSync(
  join(__dirname, '..', '..', '.github', 'workflows', 'deploy.yml'),
  'utf8',
);

describe('deploy workflow', () => {
  it('runs after ci completes on main', () => {
    expect(workflow).toMatch(
      /workflow_run:\s+workflows: \[ci\]\s+types: \[completed\]\s+branches: \[main\]/,
    );
  });

  it('only deploys when ci succeeded and checks out the tested commit', () => {
    expect(workflow).toContain("if: github.event.workflow_run.conclusion == 'success'");
    expect(workflow).toContain('ref: ${{ github.event.workflow_run.head_sha }}');
  });

  it('uses the production environment, OIDC and a non-cancelling concurrency group', () => {
    expect(workflow).toContain('environment: production');
    expect(workflow).toContain('id-token: write');
    expect(workflow).toMatch(/group: production\s+cancel-in-progress: false/);
  });
});
