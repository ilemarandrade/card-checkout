import type { LabelHTMLAttributes } from 'react';

export interface LabelProps extends Omit<LabelHTMLAttributes<HTMLLabelElement>, 'htmlFor'> {
  htmlFor: string;
  /** Adds a decorative asterisk; the field itself carries `required`. */
  required?: boolean;
}

export function Label({ htmlFor, required = false, className, children, ...rest }: LabelProps) {
  return (
    <label
      {...rest}
      htmlFor={htmlFor}
      className={`block text-sm font-medium text-neutral-900 ${className ?? ''}`.trim()}
    >
      {children}
      {required ? (
        <span aria-hidden="true" className="text-danger-500">
          {' '}
          *
        </span>
      ) : null}
    </label>
  );
}
