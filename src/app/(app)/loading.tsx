export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="mb-10 space-y-4 border-b border-taupe/35 pb-8">
        <div className="skeleton h-3 w-40" />
        <div className="skeleton h-16 w-full max-w-lg" />
        <div className="skeleton h-16 w-full max-w-md" />
      </div>
      <div className="relative pl-10 sm:pl-16 md:pl-20">
        <div aria-hidden className="absolute inset-y-0 left-10 w-px bg-taupe/25 sm:left-16 md:left-20" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="relative pb-10 sm:pb-12">
            <span
              aria-hidden
              className="absolute -left-10 top-1 w-10 pr-2 text-right font-mono text-[0.6875rem] text-taupe/60 sm:-left-16 sm:w-16 sm:pr-4 md:-left-20 md:w-20"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="border border-taupe/25 bg-corridor-2 px-4 py-5 sm:px-7 sm:py-6">
              <div className="flex justify-between gap-4">
                <div className="skeleton h-3 w-32" />
                <div className="skeleton h-3 w-20" />
              </div>
              <div className="skeleton mt-5 h-7 w-2/3" />
              <div className="mt-4 space-y-2">
                <div className="skeleton h-3 w-full" />
                <div className="skeleton h-3 w-11/12" />
                <div className="skeleton h-3 w-4/5" />
              </div>
              <div className="mt-6 flex gap-3 border-t border-taupe/25 pt-4">
                <div className="skeleton h-8 w-40" />
                <div className="skeleton h-8 w-24" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
