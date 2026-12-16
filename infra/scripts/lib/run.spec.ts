import { runCommand } from './run';

describe('runCommand', () => {
  it('returns stdout without using a shell', () => {
    expect(runCommand(['node', '-p', "'a b'"])).toBe('a b\n');
  });

  it('passes the given env', () => {
    expect(
      runCommand(['node', '-p', 'process.env.X_TEST'], { env: { ...process.env, X_TEST: 'ok' } }),
    ).toBe('ok\n');
  });
});
