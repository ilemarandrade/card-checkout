import { execFileSync } from 'node:child_process';

/** Runs a command without a shell and returns stdout. Injected so scripts are testable. */
export type CommandRunner = (
  args: readonly string[],
  options?: { env?: NodeJS.ProcessEnv },
) => string;

export const runCommand: CommandRunner = (args, options) => {
  const [file, ...rest] = args;
  return execFileSync(file as string, rest, {
    encoding: 'utf8',
    env: options?.env ?? process.env,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
};
