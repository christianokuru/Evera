export function ListingSkeleton() {
  return (
    <div>
      <div className="h-40 animate-pulse rounded-[20px] bg-mist/60" />
      <div className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-7">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-[4/5] animate-pulse rounded-[24px] bg-mist" />
        ))}
      </div>
    </div>
  );
}
