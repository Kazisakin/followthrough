const SIZE = 60;
const LENGTH = 2 * Math.PI * SIZE;

/** One slice per email, filled in as each is written and then approved. */
export function EmailRing({ total, ready, approved }: { total: number; ready: number; approved: number }) {
  const slice = LENGTH / total;
  const gap = total > 1 ? 5 : 0;
  return (
    <svg viewBox="0 0 150 150" role="img" aria-label={`${approved} of ${total} emails approved`} className="mx-auto size-32">
      <g transform="rotate(-90 75 75)" fill="none" strokeWidth="14">
        {Array.from({ length: total }, (_, i) => (
          <circle key={i} cx="75" cy="75" r={SIZE} strokeDasharray={`${slice - gap} ${LENGTH}`} strokeDashoffset={-i * slice} className={i < approved ? "stroke-green" : i < ready ? "stroke-grey" : "stroke-line"} />
        ))}
      </g>
      <text x="75" y="80" textAnchor="middle" className="fill-ink text-[34px] font-bold">{approved}</text>
      <text x="75" y="99" textAnchor="middle" className="fill-soft text-[13px]">of {total}</text>
    </svg>
  );
}
