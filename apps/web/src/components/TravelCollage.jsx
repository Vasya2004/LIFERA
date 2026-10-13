'use client';

import UserMediaImage from '@/components/UserMediaImage';

// Displays up to 4 photos as a collage preview
export default function TravelCollage({ photos = [], title }) {
  const filled = [...photos, null, null, null, null].slice(0, 4);

  if (photos.length === 0) {
    return (
      <div className="absolute inset-0 bg-[var(--h-chip)] flex items-center justify-center">
        <span className="text-5xl font-semibold text-[var(--h-sub)] opacity-30">
          {title?.[0] || '?'}
        </span>
      </div>
    );
  }

  if (photos.length === 1) {
    return (
      <UserMediaImage src={photos[0]} alt="" className="absolute inset-0 w-full h-full object-cover" />
    );
  }

  if (photos.length === 2) {
    return (
      <div className="absolute inset-0 flex">
        {photos.map((p, i) => (
          <UserMediaImage key={i} src={p} alt="" className="w-1/2 h-full object-cover" />
        ))}
      </div>
    );
  }

  if (photos.length === 3) {
    return (
      <div className="absolute inset-0 flex">
        <UserMediaImage src={photos[0]} alt="" className="w-1/2 h-full object-cover" />
        <div className="w-1/2 flex flex-col">
          <UserMediaImage src={photos[1]} alt="" className="h-1/2 w-full object-cover" />
          <UserMediaImage src={photos[2]} alt="" className="h-1/2 w-full object-cover" />
        </div>
      </div>
    );
  }

  // 4 photos — 2x2 grid
  return (
    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5">
      {filled.map((p, i) =>
        p ? (
          <UserMediaImage key={i} src={p} alt="" className="w-full h-full object-cover" />
        ) : (
          <div key={i} className="bg-[var(--h-chip)]" />
        )
      )}
    </div>
  );
}
