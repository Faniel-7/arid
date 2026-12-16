import React from 'react';

/**
 * A consistent, legible outline icon set for ARID.
 * Every symbol uses the same 24px grid, rounded joins and currentColor; component defaults are sized for touch-first mobile use.
 * This keeps icons crisp and lets the active theme control their color.
 */
export type IconName =
  | 'pin' | 'settings' | 'search' | 'building' | 'building-2' | 'briefcase'
  | 'library' | 'landmark' | 'book' | 'users' | 'graduation-cap' | 'grid' | 'palette'
  | 'chevron-right' | 'chevron-left' | 'chevron-down' | 'chevron-up' | 'close' | 'bookmark' | 'bookmark-check'
  | 'bookmark-minus' | 'compass' | 'heart' | 'navigation' | 'more' | 'plus' | 'minus'
  | 'locate' | 'map' | 'arrow-left' | 'share' | 'info' | 'sun' | 'moon' | 'monitor'
  | 'check' | 'help' | 'mail' | 'trash' | 'tag' | 'megaphone' | 'refresh' | 'clock'
  | 'map-pin' | 'map-pin-plus' | 'image-plus' | 'user' | 'user-round-check'
  | 'arrow-right' | 'arrow-up-right' | 'route' | 'clipboard-list' | 'check-circle';

const paths: Record<IconName, React.ReactNode> = {
  pin: <><path d="M20 10c0 5.25-8 11-8 11S4 15.25 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  settings: <><path d="M9.6 3.1h4.8l.55 2.25c.62.2 1.2.48 1.72.84l2.18-.9 2.4 4.16-1.64 1.55c.1.66.1 1.34 0 2l1.64 1.55-2.4 4.16-2.18-.9c-.52.36-1.1.64-1.72.84l-.55 2.25H9.6l-.55-2.25a7.8 7.8 0 0 1-1.72-.84l-2.18.9-2.4-4.16 1.64-1.55a7 7 0 0 1 0-2L2.75 9.45l2.4-4.16 2.18.9c.52-.36 1.1-.64 1.72-.84L9.6 3.1Z" /><circle cx="12" cy="12" r="3.1" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.4 4.4" /></>,
  building: <><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3" /></>,
  'building-2': <><path d="M3 21h18M5 21V5.5a1.5 1.5 0 0 1 1-1.42l5-1.8a1.5 1.5 0 0 1 2 1.42V21m0-12 4.1-1.46A1.5 1.5 0 0 1 19 8.95V21" /><path d="M8 7h1m-1 4h1m-1 4h1m8-1h.01m-1 4h.01" /></>,
  briefcase: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2" /></>,
  library: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z" /><path d="M4 6v16m4-14h8m-8 4h8" /></>,
  landmark: <><path d="m3 9 9-6 9 6v2H3V9Zm2 2v8m4-8v8m6-8v8m4-8v8M3 21h18" /></>,
  book: <><path d="M12 6.5c-1.6-1.2-3.4-1.8-5.5-1.8H3.5v14.8h3c2.2 0 4 .5 5.5 1.5 1.5-1 3.3-1.5 5.5-1.5h3V4.7h-3c-2.1 0-3.9.6-5.5 1.8Z" /><path d="M12 6.5V21" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7.5a4 4 0 0 1 0 7.8M20 21v-2a4 4 0 0 0-3-3.87" /></>,
  'graduation-cap': <><path d="m2 10 10-5 10 5-10 5L2 10Z" /><path d="M6 12v5c3.6 2.7 8.4 2.7 12 0v-5m4-2v6" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.2" /><rect x="14" y="3" width="7" height="7" rx="1.2" /><rect x="3" y="14" width="7" height="7" rx="1.2" /><rect x="14" y="14" width="7" height="7" rx="1.2" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 1.45-2.87 1.25 1.25 0 0 1 1-2h.95A4.4 4.4 0 0 0 21 11.7C21 6.9 17 3 12 3Z" /><circle cx="7.5" cy="10" r=".9" /><circle cx="10" cy="6.8" r=".9" /><circle cx="15" cy="7.5" r=".9" /></>,
  'chevron-right': <path d="m9 18 6-6-6-6" />,
  'chevron-left': <path d="m15 18-6-6 6-6" />,
  'chevron-down': <path d="m6 9 6 6 6-6" /> ,
  'chevron-up': <path d="m6 15 6-6 6 6" />,
  close: <path d="m18 6-12 12M6 6l12 12" />,
  bookmark: <path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z" />,
  'bookmark-check': <><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z" /><path d="m9 11 2 2 4-4" /></>,
  'bookmark-minus': <><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z" /><path d="M9 11h6" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.8 8.2-2.3 5.3-5.3 2.3 2.3-5.3 5.3-2.3Z" /></>,
  heart: <path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.3a4.8 4.8 0 0 1 8.8 2.5Z" />,
  navigation: <path d="m21 3-7.2 18-3.1-7.7L3 10.2 21 3Z" />,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  locate: <><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8" /><path d="M12 1v3m0 16v3M1 12h3m16 0h3" /></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" /><path d="M9 3v15m6-12v15" /></>,
  'arrow-left': <><path d="m12 19-7-7 7-7M5 12h14" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.7 6.6-4.4m-6.6 7.4 6.6 4.4" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
  moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />,
  monitor: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.4 1.6c-1.2 1.1-2 1.4-2 3m0 3h.01" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></>,
  tag: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1" /></>,
  megaphone: <><path d="m3 11 18-6v14L3 13v-2Z" /><path d="M7 14.3 9 21h4l-2.3-5.3M3 11v2" /></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  'map-pin': <><path d="M20 10c0 5.25-8 11-8 11S4 15.25 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  'map-pin-plus': <><path d="M18 10c0 4.6-6 9.4-6 9.4S6 14.6 6 10a6 6 0 1 1 12 0Z" /><circle cx="12" cy="10" r="2" /><path d="M19 17v5m-2.5-2.5h5" /></>,
  'image-plus': <><rect x="3" y="4" width="15" height="15" rx="2" /><circle cx="8.5" cy="9" r="1.5" /><path d="m5 16 4-4 3 3 2-2 4 4M20 7v6m-3-3h6" /></>,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
  'user-round-check': <><circle cx="10" cy="8" r="3.5" /><path d="M3.5 20a6.5 6.5 0 0 1 13 0" /><path d="m16.5 12.5 2 2 3.5-4" /></>,
  'arrow-right': <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  'arrow-up-right': <><path d="m7 17 10-10" /><path d="M7 7h10v10" /></>,
  route: <><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M8 18h2a4 4 0 0 0 4-4v-4a4 4 0 0 1 4-4" /></>,
  'clipboard-list': <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5V3h6v1.5M9 10h6m-6 4h6m-6 4h3" /></>,
  'check-circle': <><circle cx="12" cy="12" r="9" /><path d="m7.5 12 3 3 6-6" /></>,
};

export interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function Icon({ name, size = 24, strokeWidth = 2, className }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
