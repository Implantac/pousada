export default function Loading() {
  return (
    <div aria-busy="true" role="status" aria-label="Carregando conteúdo">
      <div className="mb-6 flex items-end justify-between gap-3">
        <div>
          <div className="shimmer h-8 w-48 rounded-xl" />
          <div className="shimmer mt-2 h-4 w-64 rounded-lg" />
        </div>
        <div className="shimmer h-10 w-36 rounded-xl" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6 lg:gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card p-5">
            <div className="shimmer h-3 w-16 rounded" />
            <div className="shimmer mt-3 h-8 w-20 rounded-lg" />
            <div className="shimmer mt-2 h-3 w-24 rounded" />
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <div className="card p-5 xl:col-span-3">
          <div className="shimmer h-6 w-56 rounded-lg" />
          <div className="shimmer mt-4 h-44 w-full rounded-xl" />
        </div>
        <div className="card p-5 xl:col-span-2">
          <div className="shimmer h-6 w-40 rounded-lg" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="mt-4 flex items-center justify-between gap-3">
              <div className="shimmer h-4 w-40 rounded" />
              <div className="shimmer h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
