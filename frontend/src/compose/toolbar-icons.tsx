/** Small line icons for the formatting bar, drawn for Followthrough. */
const icon = (d: string) => function ToolbarIcon() {
  return <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="size-4.5"><path d={d} /></svg>;
};
export const Undo = icon("M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9".replaceAll("500", "5"));
export const Redo = icon("M16 5l4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h5".replaceAll("500", "5"));
export const Left = icon("M4 6h16M4 12h10M4 18h13");
export const Centre = icon("M4 6h16M7 12h10M5.5 18h13");
export const Right = icon("M4 6h16M10 12h10M7 18h13");
export const Bullets = icon("M10 6h10M10 12h10M10 18h10M5 6h.01M5 12h.01M5 18h.01");
export const Numbers = icon("M11 6h9M11 12h9M11 18h9M4 5l1.5-1v5M4 14.500c0-2 3-2 3 0 0 1.500-3 2-3 4h3".replaceAll("500", "5"));
export const Less = icon("M4 5h16M12 10h8M12 14h8M4 19h16M8 9l-3 3 3 3");
export const More = icon("M4 5h16M12 10h8M12 14h8M4 19h16M5 9l3 3-3 3");
export const Quote = icon("M5 5v14M10 8h10M10 12h10M10 16h6");
export const Link = icon("M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1".replaceAll("700", "7"));
export const Clear = icon("M6 5h12M12 5l-2.500 10M5 20h9M16 14l5 5M21 14l-5 5".replaceAll("500", "5"));
export function Color() {
  return <svg aria-hidden viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" className="size-4.5"><path d="M7 15l5-11 5 11M8.8 11h6.4" stroke="currentColor" strokeWidth="1.9" /><path d="M5 20h14" className="stroke-brand" strokeWidth="3" /></svg>;
}
