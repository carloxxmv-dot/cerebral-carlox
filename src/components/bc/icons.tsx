import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 18, children, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconHome = (p: P) => <Svg {...p}><path d="M3.5 9.2 10 3.8l6.5 5.4V16a.8.8 0 0 1-.8.8h-3.4v-4.6H7.7v4.6H4.3a.8.8 0 0 1-.8-.8Z" /></Svg>;
export const IconSpark = (p: P) => <Svg {...p}><path d="M10 2.8 11.6 8.4 17.2 10l-5.6 1.6L10 17.2 8.4 11.6 2.8 10l5.6-1.6Z" /></Svg>;
export const IconGrid = (p: P) => <Svg {...p}><rect x="3.2" y="3.2" width="5.6" height="5.6" rx="1.2" /><rect x="11.2" y="3.2" width="5.6" height="5.6" rx="1.2" /><rect x="3.2" y="11.2" width="5.6" height="5.6" rx="1.2" /><rect x="11.2" y="11.2" width="5.6" height="5.6" rx="1.2" /></Svg>;
export const IconBook = (p: P) => <Svg {...p}><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H16v12.5H5.5A1.5 1.5 0 0 0 4 17Z" /><path d="M4 17a1.5 1.5 0 0 1 1.5-1.5" /><path d="M7.5 6.5h5" /></Svg>;
export const IconBulb = (p: P) => <Svg {...p}><path d="M7.5 14.5h5M8.3 17h3.4" /><path d="M10 3a5 5 0 0 0-3 9c.6.5 1 1.2 1 2.5h4c0-1.3.4-2 1-2.5A5 5 0 0 0 10 3Z" /></Svg>;
export const IconChart = (p: P) => <Svg {...p}><path d="M3.5 3.5v13h13" /><path d="m6.5 12 3-3.5 2.5 2 4-5" /></Svg>;
export const IconCoin = (p: P) => <Svg {...p}><circle cx="10" cy="10" r="6.8" /><path d="M12.2 7.6c-.4-.7-1.2-1.1-2.2-1.1-1.3 0-2.2.7-2.2 1.7 0 2.3 4.6 1.2 4.6 3.6 0 1-1 1.8-2.4 1.8-1.1 0-2-.5-2.4-1.3M10 5.2v1.3M10 13.6v1.2" /></Svg>;
export const IconGear = (p: P) => <Svg {...p}><circle cx="10" cy="10" r="2.4" /><path d="M10 2.8v1.8M10 15.4v1.8M17.2 10h-1.8M4.6 10H2.8M15.1 4.9l-1.3 1.3M6.2 13.8l-1.3 1.3M15.1 15.1l-1.3-1.3M6.2 6.2 4.9 4.9" /></Svg>;
export const IconDoc = (p: P) => <Svg {...p}><path d="M5 2.8h6.5L15 6.3V17.2H5Z" /><path d="M11.3 2.8v3.7H15M7.5 10h5M7.5 13h5" /></Svg>;
export const IconNote = (p: P) => <Svg {...p}><path d="M4 3.5h12v9l-4 4H4Z" /><path d="M12 16.5v-4h4M7 7h6M7 10h4" /></Svg>;
export const IconDownload = (p: P) => <Svg {...p}><path d="M10 3.2v9.6M6 9l4 4 4-4M3.5 16.5h13" /></Svg>;
export const IconPlay = (p: P) => <Svg {...p}><rect x="2.8" y="4" width="14.4" height="12" rx="2.2" /><path d="m8.5 7.6 4 2.4-4 2.4Z" /></Svg>;
export const IconChevronDown = (p: P) => <Svg {...p}><path d="m6 8 4 4 4-4" /></Svg>;
export const IconChevronRight = (p: P) => <Svg {...p}><path d="m8 6 4 4-4 4" /></Svg>;
export const IconChevronLeft = (p: P) => <Svg {...p}><path d="m12 6-4 4 4 4" /></Svg>;
export const IconSelector = (p: P) => <Svg {...p}><path d="m7 8 3-3 3 3M7 12l3 3 3-3" /></Svg>;
export const IconCheck = (p: P) => <Svg {...p}><path d="m4.5 10.5 3.5 3.5 7.5-8" /></Svg>;
export const IconPlus = (p: P) => <Svg {...p}><path d="M10 4v12M4 10h12" /></Svg>;
export const IconMinus = (p: P) => <Svg {...p}><path d="M5 10h10" /></Svg>;
export const IconX = (p: P) => <Svg {...p}><path d="m5 5 10 10M15 5 5 15" /></Svg>;
export const IconSearch = (p: P) => <Svg {...p}><circle cx="9" cy="9" r="5.2" /><path d="m13 13 3.5 3.5" /></Svg>;
export const IconLock = (p: P) => <Svg {...p}><rect x="4.5" y="8.5" width="11" height="8" rx="2" /><path d="M7 8.5V6.5a3 3 0 0 1 6 0v2" /></Svg>;
export const IconSun = (p: P) => <Svg {...p}><circle cx="10" cy="10" r="3.2" /><path d="M10 2.8v1.6M10 15.6v1.6M17.2 10h-1.6M4.4 10H2.8M15 5l-1.1 1.1M6.1 13.9 5 15M15 15l-1.1-1.1M6.1 6.1 5 5" /></Svg>;
export const IconMoon = (p: P) => <Svg {...p}><path d="M15.8 12.2A6.5 6.5 0 0 1 7.8 4.2a6.5 6.5 0 1 0 8 8Z" /></Svg>;
export const IconLogout = (p: P) => <Svg {...p}><path d="M8 16.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h3M12.5 13.5 16 10l-3.5-3.5M16 10H8" /></Svg>;
export const IconBell = (p: P) => <Svg {...p}><path d="M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.3 1.5H4.2Z" /><path d="M8.5 17a1.6 1.6 0 0 0 3 0" /></Svg>;
export const IconArrowUpRight = (p: P) => <Svg {...p}><path d="M6.5 13.5 13.5 6.5M7.5 6.5h6v6" /></Svg>;
export const IconArrowRight = (p: P) => <Svg {...p}><path d="M4 10h12M11.5 5.5 16 10l-4.5 4.5" /></Svg>;
export const IconServer = (p: P) => <Svg {...p}><rect x="3.2" y="3.2" width="13.6" height="5.6" rx="1.4" /><rect x="3.2" y="11.2" width="13.6" height="5.6" rx="1.4" /><path d="M6 6h.01M6 14h.01M9 6h4.5M9 14h4.5" /></Svg>;
export const IconTerminal = (p: P) => <Svg {...p}><rect x="2.8" y="3.8" width="14.4" height="12.4" rx="2.2" /><path d="m6 8 2.5 2L6 12M10.5 12.5H14" /></Svg>;
export const IconCalendar = (p: P) => <Svg {...p}><rect x="3.2" y="4.2" width="13.6" height="12.6" rx="2" /><path d="M3.2 8h13.6M7 2.8v2.6M13 2.8v2.6" /></Svg>;
export const IconLayers = (p: P) => <Svg {...p}><path d="m10 3 7 3.8-7 3.8-7-3.8Z" /><path d="m3 10.2 7 3.8 7-3.8M3 13.4l7 3.8 7-3.8" /></Svg>;
export const IconMenu = (p: P) => <Svg {...p}><path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" /></Svg>;
export const IconSidebar = (p: P) => <Svg {...p}><rect x="2.8" y="3.8" width="14.4" height="12.4" rx="2.2" /><path d="M7.5 3.8v12.4" /></Svg>;
export const IconRefresh = (p: P) => <Svg {...p}><path d="M16 10a6 6 0 0 1-10.6 3.9M4 10a6 6 0 0 1 10.6-3.9" /><path d="M14.8 3v3.4h-3.4M5.2 17v-3.4h3.4" /></Svg>;
export const IconSwatch = (p: P) => <Svg {...p}><circle cx="7" cy="7" r="3.5" /><circle cx="13" cy="7" r="3.5" /><circle cx="10" cy="12.5" r="3.5" /></Svg>;
export const IconBoard = (p: P) => <Svg {...p}><rect x="2.8" y="3.2" width="14.4" height="11" rx="2" /><path d="M6 7.2h3.2v2.6H6ZM11.5 7.2h2.5M11.5 9.8h2.5M7 17l3-2.8 3 2.8" /></Svg>;
export const IconCapture = (p: P) => <Svg {...p}><rect x="2.8" y="4.2" width="14.4" height="10.4" rx="2.2" /><circle cx="10" cy="9.4" r="2.2" /><path d="M7 17h6" /></Svg>;
export const IconSocial = (p: P) => <Svg {...p}><circle cx="5.5" cy="10" r="2.3" /><circle cx="14.5" cy="5" r="2.3" /><circle cx="14.5" cy="15" r="2.3" /><path d="m7.5 8.9 5-2.8M7.5 11.1l5 2.8" /></Svg>;
export const IconImage = (p: P) => <Svg {...p}><rect x="3" y="3.8" width="14" height="12.4" rx="2" /><circle cx="7.5" cy="8" r="1.4" /><path d="m3.5 14.5 4-4 3 3 2-2 4 4" /></Svg>;
export const IconVideo = (p: P) => <Svg {...p}><rect x="2.8" y="5" width="10.4" height="10" rx="2" /><path d="m13.2 8.6 4-2.2v7.2l-4-2.2Z" /></Svg>;
export const IconLink = (p: P) => <Svg {...p}><path d="M8.6 11.4a3 3 0 0 0 4.2 0l2.4-2.4a3 3 0 0 0-4.2-4.2l-.9.9" /><path d="M11.4 8.6a3 3 0 0 0-4.2 0L4.8 11a3 3 0 0 0 4.2 4.2l.9-.9" /></Svg>;
export const IconClock = (p: P) => <Svg {...p}><circle cx="10" cy="10" r="6.8" /><path d="M10 6.2V10l2.6 1.6" /></Svg>;
export const IconTrash = (p: P) => <Svg {...p}><path d="M3.6 5.6h12.8M8 5.6V4.2a.9.9 0 0 1 .9-.9h2.2a.9.9 0 0 1 .9.9v1.4M5.2 5.6l.7 10.1a1.4 1.4 0 0 0 1.4 1.3h5.4a1.4 1.4 0 0 0 1.4-1.3l.7-10.1M8.4 8.8v5M11.6 8.8v5" /></Svg>;
export const IconPencil = (p: P) => <Svg {...p}><path d="M12.8 4.2 15.8 7.2 7.4 15.6 3.8 16.2 4.4 12.6Z" /><path d="m11.2 5.8 3 3" /></Svg>;
export const IconUpload = (p: P) => <Svg {...p}><path d="M10 13.2V3.6M6 7.4l4-4 4 4M3.5 16.5h13" /></Svg>;
export const IconList = (p: P) => <Svg {...p}><path d="M7.5 5.5h9M7.5 10h9M7.5 14.5h9" /><circle cx="4" cy="5.5" r=".6" /><circle cx="4" cy="10" r=".6" /><circle cx="4" cy="14.5" r=".6" /></Svg>;
export const IconExternal = (p: P) => <Svg {...p}><path d="M11.5 3.5h5v5M16.5 3.5 9.5 10.5M14.5 11.5v4a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h4" /></Svg>;
export const IconFolder = (p: P) => <Svg {...p}><path d="M3.2 6V15a1 1 0 0 0 1 1h11.6a1 1 0 0 0 1-1V7.6a1 1 0 0 0-1-1H10L8.4 4.8H4.2a1 1 0 0 0-1 1.2Z" /></Svg>;
export const IconCopy = (p: P) => <Svg {...p}><rect x="6.8" y="6.8" width="9.4" height="9.4" rx="1.4" /><path d="M13.2 6.8V4.8a1 1 0 0 0-1-1H4.8a1 1 0 0 0-1 1v7.4a1 1 0 0 0 1 1h2" /></Svg>;
export const IconMeta = ({ size = 18, ...rest }: P) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" {...rest}>
    <path d="M5 19.5c0-4.6 2.3-9.4 5-9.4 1.5 0 2.7.9 4.6 3.6-1.8 2.8-2.9 4.5-2.9 4.5-2.4 3.8-3.2 4.6-4.5 4.6C5.9 22.9 5 21.7 5 19.5m15.7-1.7L19 15c-.4-.7-.9-1.4-1.3-2 1.5-2.3 2.7-3.5 4.2-3.5 3 0 5.4 4.5 5.4 10.1 0 2.1-.7 3.3-2.1 3.3s-1.9-.9-4.5-5.1M16.4 11c-2.2-2.9-4.1-4-6.3-4C5.5 7 2 13.1 2 19.5c0 4 1.9 6.5 5.1 6.5 2.3 0 3.9-1.1 6.9-6.3 0 0 1.2-2.2 2.1-3.7.3.5.6 1 .9 1.6l1.4 2.4c2.7 4.6 4.2 6.1 6.9 6.1 3.1 0 4.8-2.6 4.8-6.7C30 12.6 26.4 7 22.1 7c-2.3 0-4.1 1.8-5.7 4" />
  </svg>
);
export const IconLifeBuoy = (p: P) => <Svg {...p}><circle cx="10" cy="10" r="6.8" /><circle cx="10" cy="10" r="2.8" /><path d="m5.2 5.2 2.8 2.8M12 12l2.8 2.8M14.8 5.2 12 8M8 12l-2.8 2.8" /></Svg>;
export const IconGlobe = (p: P) => <Svg {...p}><circle cx="10" cy="10" r="6.8" /><path d="M3.2 10h13.6M10 3.2c1.9 1.9 2.8 4.2 2.8 6.8s-.9 4.9-2.8 6.8c-1.9-1.9-2.8-4.2-2.8-6.8s.9-4.9 2.8-6.8Z" /></Svg>;
