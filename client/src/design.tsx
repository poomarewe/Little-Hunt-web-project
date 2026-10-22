import { useId, type ReactNode } from 'react';
import { phosphorIcons } from './phosphor-icons';

export type IconName =
  | 'home'
  | 'bag'
  | 'orders'
  | 'search'
  | 'user'
  | 'plus'
  | 'arrow'
  | 'leaf'
  | 'store'
  | 'logout'
  | 'chevron'
  | 'check'
  | 'mail'
  | 'lock'
  | 'eye'
  | 'eyeOff'
  | 'arrowLeft';
export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    home: (
      <>
        <path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
        <path d="M9 21v-8h6v8" />
      </>
    ),
    bag: (
      <>
        <path d="M5 7h14l1 13H4L5 7Z" />
        <path d="M8 8V6a4 4 0 0 1 8 0v2" />
      </>
    ),
    orders: (
      <>
        <rect x="5" y="3" width="14" height="18" rx="3" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    leaf: (
      <>
        <path d="M20 3C7 2 2 7 5 14c4 8 16 4 15-11Z" />
        <path d="M4 21 15 9" />
      </>
    ),
    store: (
      <>
        <path d="M3 10h18l-2-6H5l-2 6Z" />
        <path d="M4 10v10h16V10M9 20v-7h6v7M8 4l-1 6m9-6 1 6" />
      </>
    ),
    logout: (
      <>
        <path d="M9 4H4v16h5m5-12 4 4-4 4m-6-4h10" />
      </>
    ),
    chevron: <path d="m9 5 7 7-7 7" />,
    check: <path d="m5 12 4 4 10-10" />,
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="m4 7 8 6 8-6" />
      </>
    ),
    lock: (
      <>
        <rect x="5" y="10" width="14" height="11" rx="3" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    eyeOff: (
      <>
        <path d="m3 3 18 18M10 5.2c6-1.3 12 6.8 12 6.8s-1.2 2.1-3.3 4M6.2 6.2C3.5 8.5 2 12 2 12s4 7 10 7c1.7 0 3.2-.6 4.5-1.4M10 10a3 3 0 0 0 4 4" />
      </>
    ),
    arrowLeft: <path d="M19 12H5m5-5-5 5 5 5" />,
  };
  return (
    <svg
      className={`ui-icon ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g className="icon-original">{paths[name]}</g>
      <g
        className="icon-phosphor"
        transform="scale(0.09375)"
        dangerouslySetInnerHTML={{ __html: phosphorIcons[name] }}
      />
    </svg>
  );
}

export function Card({
  children,
  className = '',
  primary = false,
}: {
  children: ReactNode;
  className?: string;
  primary?: boolean;
}) {
  return <div className={`${primary ? 'primary-card' : 'panel'} ${className}`}>{children}</div>;
}

// A decorative, locally rendered placeholder that can be replaced with a future mascot asset.
export function ShoppingIllustration({ className = '' }: { className?: string }) {
  const id = useId().replaceAll(':', '');
  return (
    <svg className={`shopping-illustration ${className}`} viewBox="0 0 280 260" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bag`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#ffffff" />
          <stop offset=".55" stopColor="#f6f6f6" />
          <stop offset="1" stopColor="#e8e8e8" />
        </linearGradient>
        <linearGradient id={`${id}-side`} x1="0" x2="1">
          <stop stopColor="#e8e8e8" />
          <stop offset="1" stopColor="#990100" />
        </linearGradient>
        <linearGradient id={`${id}-orb`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#e8e8e8" />
          <stop offset="1" stopColor="#b90504" />
        </linearGradient>
        <radialGradient id={`${id}-shadow`}>
          <stop stopColor="#990100" stopOpacity=".3" />
          <stop offset="1" stopColor="#990100" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="145" cy="226" rx="107" ry="20" fill={`url(#${id}-shadow)`} />
      <circle cx="219" cy="69" r="27" fill={`url(#${id}-orb)`} />
      <g transform="rotate(-12 140 140)">
        <path d="m64 86 127-8 21 134c-34 16-99 23-148 7Z" fill={`url(#${id}-bag)`} />
        <path d="m191 78 25 15 17 111-21 8Z" fill={`url(#${id}-side)`} />
        <path
          d="M98 104V72c0-45 67-46 67-2v29"
          fill="none"
          stroke="#ffffff"
          strokeWidth="13"
          strokeLinecap="round"
        />
        <path
          d="M98 104V72c0-45 67-46 67-2v29"
          fill="none"
          stroke="#990100"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <ellipse cx="113" cy="151" rx="4" ry="6" fill="#990100" />
        <ellipse cx="156" cy="148" rx="4" ry="6" fill="#990100" />
        <path
          d="M123 169q14 13 27-2"
          fill="none"
          stroke="#990100"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <ellipse cx="102" cy="166" rx="9" ry="4" fill="#b90504" />
        <ellipse cx="169" cy="160" rx="9" ry="4" fill="#b90504" />
      </g>
      <g fill="#e8e8e8">
        <path d="m40 55 5 11 12 4-12 4-5 11-4-11-12-4 12-4Z" />
        <circle cx="236" cy="174" r="6" />
        <circle cx="62" cy="154" r="4" />
      </g>
      <path d="M193 28q9-19 23-17-1 17-23 17Z" fill="#e8e8e8" />
    </svg>
  );
}
