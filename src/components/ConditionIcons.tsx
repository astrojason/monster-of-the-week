import type { ReactNode, SVGProps } from "react";

// Outline icons drawn to match Heroicons: 24px grid, 1.5 stroke, round caps and joins.
function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

/** An hourglass running out. */
export function DoomedIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M6 3h12M6 21h12" />
      <path d="M7.5 3v3.5L12 12l4.5-5.5V3M7.5 21v-3.5L12 12l4.5 5.5V21" />
      <path d="M9.75 18.75h4.5" />
    </Icon>
  );
}

/** A cracked heart. */
export function UnstableIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
      <path d="m12 6.5-2 4 4 2.5-2 4" />
    </Icon>
  );
}

/** A headstone. */
export function DeadIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M6 20.25V9.75a6 6 0 0 1 12 0v10.5" />
      <path d="M3.75 20.25h16.5" />
      <path d="M12 7.5v6M9.75 9.75h4.5" />
    </Icon>
  );
}
