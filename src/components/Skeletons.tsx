/** Placeholder screens shown by loading.tsx while server data loads. */

export function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="flex items-center justify-between">
        <div>
          <div className="skeleton h-4 w-12" />
          <div className="skeleton mt-2 h-7 w-44" />
        </div>
        <div className="skeleton h-8 w-20 rounded-full" />
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-[70px] rounded-[1.25rem]" />
        ))}
      </div>
      <div className="mt-5 grid gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-[84px] rounded-[1.25rem]" />
        ))}
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton h-7 w-32" />
      <div className="skeleton mt-2 h-4 w-56" />
      <div className="mt-5 grid gap-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="skeleton h-[84px] rounded-[1.25rem]" />
        ))}
      </div>
    </div>
  );
}

export function DrillSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="flex items-center gap-3">
        <div className="skeleton h-6 w-6" />
        <div className="skeleton h-3 flex-1 rounded-full" />
        <div className="skeleton h-4 w-8" />
      </div>
      <div className="skeleton mt-3 h-6 w-40" />
      <div className="skeleton mt-4 h-48 rounded-[1.25rem]" />
      <div className="mt-6 flex justify-center">
        <div className="skeleton h-24 w-24 rounded-full" />
      </div>
    </div>
  );
}
