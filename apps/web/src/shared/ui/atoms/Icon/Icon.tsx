export type IconName = 'close' | 'check' | 'error' | 'clock' | 'truck' | 'lock' | 'alert';

export interface IconProps {
  name: IconName;
  /** `md` is 20 px, `lg` is 32 px. */
  size?: 'md' | 'lg';
}

const sizeClasses = { md: 'size-5', lg: 'size-8' } as const;

function Glyph({ name }: { name: IconName }) {
  switch (name) {
    case 'close':
      return <path d="M6 6l12 12M18 6L6 18" />;
    case 'check':
      return <path d="M5 12l5 5L20 7" />;
    case 'error':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9 9l6 6M15 9l-6 6" />
        </>
      );
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      );
    case 'truck':
      return (
        <>
          <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
          <circle cx="7" cy="17" r="2" />
          <circle cx="17" cy="17" r="2" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
      );
    case 'alert':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5M12 16h.01" />
        </>
      );
  }
}

export function Icon({ name, size = 'md' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      data-icon={name}
      viewBox="0 0 24 24"
      className={`${sizeClasses[size]} flex-none fill-none stroke-current stroke-2`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Glyph name={name} />
    </svg>
  );
}
