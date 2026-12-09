import React, { useEffect, useRef, useState } from 'react';
import { Utensils } from 'lucide-react';
import { getPosterUrl } from '../lib/supabase';
import { createDishPosterFailures } from '../lib/dishPosterFailures';

const recentFailures = createDishPosterFailures();

function PhotoPlaceholder() {
  return <div aria-hidden="true" data-photo-placeholder
    className="grid h-full w-full place-items-center bg-gradient-to-br from-[#F8F3E8] to-[#E7EDDF] dark:from-[#2B352B] dark:to-[#1F2C28]">
    <span className="grid h-10 w-10 place-items-center rounded-full border border-[#897348]/45 bg-white/70 text-[#536246] dark:bg-[#364238] dark:text-[#E4C887]">
      <Utensils className="h-5 w-5" strokeWidth={1.5} />
    </span>
  </div>;
}

function PosterImage({ url }: { url: string }) {
  const [delay] = useState(() => recentFailures.remaining(url));
  const reconnected = useRef(false);
  const [state, setState] = useState<'deferred' | 'image' | 'offline' | 'failed'>(delay > 0 ? 'deferred' : 'image');
  useEffect(() => {
    if (delay <= 0) return;
    // If the card stays mounted, allow one attempt after its initial cooldown.
    // Leaving during this window avoids generating another image request.
    const timer = setTimeout(() => setState('image'), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  useEffect(() => {
    if (state !== 'offline') return;
    const retry = () => {
      if (navigator.onLine === false || reconnected.current) return;
      reconnected.current = true;
      setState('image');
    };
    window.addEventListener('online', retry);
    // The browser may have reconnected between the error and this effect.
    retry();
    return () => window.removeEventListener('online', retry);
  }, [state]);
  if (state !== 'image') return <PhotoPlaceholder />;

  // The adjoining title identifies this dish. Native lazy load and async
  // decode keep large existing posters off the synchronous paint path.
  return <img src={url} alt="" loading="lazy" decoding="async"
    onLoad={() => recentFailures.clear(url)}
    onError={() => {
      const offline = navigator.onLine === false;
      recentFailures.record(url, offline);
      setState(offline && !reconnected.current ? 'offline' : 'failed');
    }}
    className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105" />;
}

export function DishCardPhoto({ posterPath }: { posterPath: string | null }) {
  const url = getPosterUrl(posterPath);
  // Key the image to the exact URL so a changed poster gets its own state,
  // rather than carrying the old poster's fallback into the new card.
  return url ? <PosterImage key={url} url={url} /> : <PhotoPlaceholder />;
}
