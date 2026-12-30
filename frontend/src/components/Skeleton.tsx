/** Shimmer placeholders shown while a screen's data loads. */
function Bar({ className = "" }: { className?: string }) {
  return <span className={`block animate-pulse rounded-md bg-raised ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="flex h-full flex-col" aria-hidden>
      <div className="border-b border-line px-5 py-4 md:px-8"><Bar className="h-10 w-72" /></div>
      <div className="grid grid-cols-2 gap-3 border-b border-line px-5 py-5 md:grid-cols-4 md:px-8">
        {Array.from({ length: 4 }).map((_, i) => <Bar key={i} className="h-16 rounded-2xl" />)}
      </div>
      <div className="grid flex-1 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4 px-5 py-5 md:px-8 lg:border-r lg:border-line">
          <Bar className="h-7 w-72" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Bar key={i} className="h-28 rounded-2xl" />)}</div>
          <Bar className="mt-2 h-6 w-40" />
          {Array.from({ length: 4 }).map((_, i) => <Bar key={i} className="h-10" />)}
        </div>
        <div className="flex flex-col items-center gap-4 px-5 py-5 md:px-8">
          <Bar className="size-40 rounded-full" />
          <Bar className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}

export function ContactsSkeleton() {
  return (
    <ul className="px-4 py-3 md:px-8" aria-hidden>
      {Array.from({ length: 8 }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 border-b border-line py-4">
          <Bar className="size-10 shrink-0 rounded-full" />
          <span className="min-w-0 flex-1 space-y-2"><Bar className="h-4 w-40" /><Bar className="h-3 w-72 max-w-full" /></span>
          <Bar className="h-8 w-16" />
        </li>
      ))}
    </ul>
  );
}
