/** Stroke icons of the wireframe. Decorative: the text next to them says it all. */
import type { ReactNode } from 'react';

function Svg({
  size = 22,
  width = 2.4,
  children,
}: {
  readonly size?: number;
  readonly width?: number;
  readonly children: ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const CheckIcon = ({ size }: { readonly size?: number }) => (
  <Svg size={size} width={2.8}>
    <path d="M20 6 9 17l-5-5" />
  </Svg>
);

export const SpeakerIcon = ({ size = 18 }: { readonly size?: number }) => (
  <Svg size={size} width={2.2}>
    <path d="M11 5 6 9H2v6h4l5 4z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
  </Svg>
);

export const ShieldIcon = ({ size = 26 }: { readonly size?: number }) => (
  <Svg size={size} width={2.2}>
    <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
    <path d="m9 12 2 2 4-4" />
  </Svg>
);

/** The menu's services. */
export const ClockIcon = ({ size = 34 }: { readonly size?: number }) => (
  <Svg size={size} width={2}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </Svg>
);

export const PickupIcon = ({ size = 34 }: { readonly size?: number }) => (
  <Svg size={size} width={2}>
    <path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
    <path d="M9 6V5a3 3 0 0 1 6 0v1" />
    <path d="M8 21v-6a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6" />
    <path d="M9 10h6" />
  </Svg>
);

export const BadgeIcon = ({ size = 34 }: { readonly size?: number }) => (
  <Svg size={size} width={2}>
    <rect x="3" y="5" width="18" height="15" rx="2" />
    <circle cx="9" cy="11" r="2.2" />
    <path d="M5.8 17a3.4 3.4 0 0 1 6.4 0" />
    <path d="M15 10h3" />
    <path d="M15 14h3" />
  </Svg>
);

export const FamilyIcon = ({ size = 34 }: { readonly size?: number }) => (
  <Svg size={size} width={2}>
    <circle cx="8.5" cy="7" r="3.2" />
    <path d="M2.5 20v-1.5a6 6 0 0 1 9.5-4.9" />
    <circle cx="17" cy="12.5" r="2.3" />
    <path d="M12.8 20a4.2 4.2 0 0 1 8.4 0" />
  </Svg>
);
