const MASK = '**';

/** `ana@mail.com` -> `a**@mail.com`. The local part length is not revealed. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  return `${email[0]}${MASK}${email.slice(at)}`;
}
