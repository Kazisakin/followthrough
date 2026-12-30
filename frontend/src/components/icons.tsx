import type { ReactNode } from "react";

/** Drawn for Followthrough: thin lines, with one small part in the accent colour. */
export type Icon = (props: { className?: string; label?: string }) => ReactNode;

const draw = (lines: string, accent = "", width = 1.8): Icon =>
  function DrawnIcon({ className = "size-5", label }) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <path d={lines} />
        {accent && <path d={accent} className="icon-accent" />}
      </svg>
    );
  };

/** A chevron, pointing down (open). */
export const ChevronIcon = draw("M5 9l7 7 7-7", "", 2);
/** An address book. */
export const ContactIcon = draw("M7 4h11a1.500 1.500 0 0 1 1.500 1.500v13A1.500 1.500 0 0 1 18 20H7zM4 7.500h3M4 12h3M4 16.500h3", "M13 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9.500 16c0-1.900 1.600-3 3.500-3s3.500 1.100 3.500 3".replaceAll("500","5").replaceAll("900","9").replaceAll("600","6").replaceAll("100","1"));
/** Three bars, one taller. */
export const HomeIcon = draw("M5 20v-7M19 20v-9M3 20h18", "M12 20V5");
/** A tray with a letter dropping in. */
export const InboxIcon = draw("M3 13v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5h-5l-1.5 2.500h-5L8 13H3l2.5-5", "M12 3v7m-3-2.700L12 10.300l3-3M18.5 8L21 13");
/** An hourglass, nearly run out. */
export const LateIcon = draw("M6 3h12M6 21h12M7 3v3.500c0 2.5 5 3.5 5 5.500s-5 3-5 5.500V21M17 3v3.500c0 2.5-5 3.5-5 5.500s5 3 5 5.500V21", "M10 18.200h4");
export const BellIcon = draw("M6 16.500V11a6 6 0 0 1 12 0v5.500l1.5 1.500h-15zM12 5V3", "M10 21h4");
/** A clipboard with a tick. */
export const TestIcon = draw("M9 4.500H6.500a1.5 1.5 0 0 0-1.5 1.500v13.500A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.500V6a1.5 1.5 0 0 0-1.5-1.500H15M9 3h6v3H9z", "M8.8 13.500l2.2 2.2 4.2-4.4");
/** Two sliders. */
export const RulesIcon = draw("M3 7.500h3.500M11.5 7.500H21M3 16.500h9.500M17.5 16.500H21M6.5 7.500a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0", "M12.5 16.500a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0");
export const DownloadIcon = draw("M4 15.500V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3.5", "M12 3v12m-4-4l4 4 4-4");
/** A window with a side panel. */
export const PanelIcon = draw("M5 4.500h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM9 4.500v15");
export const BackIcon = draw("M14.5 5.500L8 12l6.5 6.5", "", 2.2);
/** Claude is helping. */
export const SparkIcon = draw("M10 4.500c.9 4.4 2.6 6.1 7 7-4.4.9-6.1 2.6-7 7-.9-4.4-2.6-6.1-7-7 4.4-.9 6.1-2.6 7-7z", "M18.5 3v4M16.5 5h4M18.5 17v3.500M16.750 18.750h3.5");
export const PhoneIcon = draw("M5 4h3.500l1.5 4-2 1.500a11 11 0 0 0 5.5 5.500l1.5-2 4 1.500V18a2 2 0 0 1-2 2A14.5 14.5 0 0 1 3 6a2 2 0 0 1 2-2z", "M14 4.500a5.5 5.5 0 0 1 5.5 5.500M14 8a2 2 0 0 1 2 2");
export const EditIcon = draw("M4 20l1-4.500L15.5 5l3.5 3.500L8.5 19z", "M13.5 20H20");
export const TickIcon = draw("M5 12.700l4.7 4.700L19.5 7", "", 2.6);
export const CrossIcon = draw("M6.5 6.500l11 11M17.5 6.500l-11 11", "", 2.2);
/** A road warning sign. */
export const WarnIcon = draw("M10.6 3.600a2 2 0 0 1 2.8 0l7 7a2 2 0 0 1 0 2.800l-7 7a2 2 0 0 1-2.8 0l-7-7a2 2 0 0 1 0-2.800zM12 8v4.700M12 15.900v.1");
export const CalendarIcon = draw("M5.5 5h13A1.5 1.5 0 0 1 20 6.500v12a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 18.500v-12A1.5 1.5 0 0 1 5.5 5zM4 10h16M8 3v4M16 3v4", "M14.5 15.500h2");
/** A day that came and went. */
export const PromiseIcon = draw("M5.5 5h13A1.5 1.5 0 0 1 20 6.500v12a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 18.500v-12A1.5 1.5 0 0 1 5.5 5zM4 10h16M8 3v4M16 3v4M10 13l4 4M14 13l-4 4");
/** One person, and an empty place beside them. */
export const CopyToIcon = draw("M5.5 8a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M2.5 20c0-3.7 2.7-6 6.5-6s6.5 2.3 6.5 6", "M18.5 7v6M15.5 10h6");
/** A letter folded into a plane. */
export const SendIcon = draw("M21 3L3 10l7.5 3.500L14 21z", "M21 3L10.5 13.5");
export const ReplyIcon = draw("M9.5 6L4 11.5 9.5 17M4 11.500h9c4 0 7 2 7 7");
export const PagesIcon = draw("M10 8.500h8.500A1.5 1.5 0 0 1 20 10v9.500a1.5 1.5 0 0 1-1.5 1.500H10a1.5 1.5 0 0 1-1.5-1.500V10A1.5 1.5 0 0 1 10 8.500z", "M5.5 15.500A1.5 1.5 0 0 1 4 14V4.500A1.5 1.5 0 0 1 5.5 3H14a1.5 1.5 0 0 1 1.5 1.5");
export const AgainIcon = draw("M19.5 12a7.5 7.5 0 1 1-2.3-5.400L19.5 9M19.5 4v5h-5");
export const WaitIcon = draw("M3.5 12a8.5 8.5 0 1 0 17 0 8.5 8.5 0 1 0-17 0", "M12 7.500V12l3 2");
export const SkipIcon = draw("M5 6l8 6-8 6z", "M18 6v12");
/** The feather Claude writes with. */
export const WriteIcon = draw("M19.5 4.500c-7-.5-12 3-12 9.500v2.500H10c6.5 0 10-5 9.5-12zM4 20l3.5-3.5", "M8 16l6-6");
export const NoteIcon = draw("M5.5 4h13A1.5 1.5 0 0 1 20 5.500V14l-6 6H5.500A1.5 1.5 0 0 1 4 18.500v-13A1.5 1.5 0 0 1 5.5 4z", "M20 14h-4.500a1.5 1.5 0 0 0-1.5 1.500V20");
/** A brush stroke of colour. */
export const LookIcon = draw("M12 3.500a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.800h2c1.8 0 3-1.3 3-3.5 0-5-4-8.5-8.5-8.500z", "M8 11v.010M11 7.500v.010M15.5 8.500v.010", 1.8);

export function Spinner({ className = "size-5", label }: { className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 animate-spin ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
