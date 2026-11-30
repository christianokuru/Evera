export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-64 animate-pulse rounded-full bg-mist" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-[24px] bg-mist" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-[24px] bg-mist" />
    </div>
  );
}
