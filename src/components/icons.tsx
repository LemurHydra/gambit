interface IconProps {
  size?: number;
}

export function PawnMark({ size = 26 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="16" cy="9.5" r="4.6" fill="currentColor" />
      <path
        d="M12.6 15.5h6.8c0 3.1-1.1 4.3-1.7 6.8h-3.4c-.6-2.5-1.7-3.7-1.7-6.8Z"
        fill="currentColor"
      />
      <rect x="9" y="23" width="14" height="4.2" rx="2.1" fill="currentColor" />
    </svg>
  );
}

export function CheckIcon({ size = 14 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m3.2 8.4 3.1 3.1 6.5-7"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function UndoIcon({ size = 14 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 7.2h6.1a3.4 3.4 0 0 1 0 6.8H6.4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M5.4 4.3 2.6 7.2l2.8 2.8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
