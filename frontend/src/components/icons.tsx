// The mockup's icons, drawn on a 20 by 20 grid.
const PATHS = {
  dashboard: <path d="M3 3h6v8H3zM11 3h6v5h-6zM11 10h6v7h-6zM3 13h6v4H3z" />,
  organizations: <path d="M4 17V4h7v13M11 8h5v9M2.5 17h15M6.5 7.5h2M6.5 10.5h2M6.5 13.5h2" />,
  contacts: (
    <>
      <circle cx="10" cy="7" r="3.2" />
      <path d="M3.8 17c.6-3.4 3-5 6.2-5s5.6 1.6 6.2 5" />
    </>
  ),
  deals: (
    <>
      <path d="M3 3.5h6.5l7.5 7.5-6 6-8-7.5z" />
      <circle cx="6.7" cy="7" r=".8" />
    </>
  ),
  pipeline: <path d="M3 3.5h3.6v13H3zM8.2 3.5h3.6V12H8.2zM13.4 3.5H17V9h-3.6z" />,
  note: <path d="M4 3h12v9l-5 5H4zM11 17v-5h5" />,
  call: <path d="M4 3.5h3l1.5 4-2 1.5a10 10 0 0 0 4.5 4.5l1.5-2 4 1.5v3c-7 1-13.5-5.5-12.5-12.5z" />,
  email: <path d="M2.5 5h15v10.5h-15zM3 5.5l7 5.5 7-5.5" />,
  stage_change: <path d="M3 10h13M11.5 5.5 16 10l-4.5 4.5" />,
  check: <path d="m4 10.5 4 4 8-9" />,
  plus: <path d="M10 4v12M4 10h12" />,
  search: (
    <>
      <circle cx="8.8" cy="8.8" r="5.3" />
      <path d="m12.8 12.8 4 4" />
    </>
  ),
  edit: <path d="M4 16l.8-3.6L13.2 4l2.8 2.8-8.4 8.4zM11.2 6l2.8 2.8" />,
  delete: <path d="M3.5 5.5h13M8 5.5V3.5h4v2M5.2 5.5l.8 11h8l.8-11M8.5 8.5v5M11.5 8.5v5" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  down: <path d="m5.5 8 4.5 4.5L14.5 8" />,
  up: <path d="m5.5 12 4.5-4.5 4.5 4.5" />,
  back: <path d="M12 4.5 6.5 10l5.5 5.5" />,
  external: <path d="M8 4.5H4v11.5h11.5v-4M11 3.5h5.5V9M16.5 3.5 9.5 10.5" />,
}

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 18, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={`shrink-0 ${className}`}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}
