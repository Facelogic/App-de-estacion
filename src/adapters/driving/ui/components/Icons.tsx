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
