/** Conventional Commits with the scopes used across the monorepo. */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [2, 'always', ['api', 'web', 'infra', 'repo', 'ci', 'docs', 'deps']],
  },
};
