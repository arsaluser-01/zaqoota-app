import { useState } from 'react';
import { Utensils } from 'lucide-react';
import { getPosterUrl } from '../lib/supabase';

export function DishCardPhoto({ posterPath }: { posterPath: string | null }) {
  const url = getPosterUrl(posterPath);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  // The adjoining dish title already identifies the item for assistive technology.
  return url && failedUrl !== url
    ? <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
    : <div aria-hidden="true" data-photo-placeholder
        className="grid h-full w-full place-items-center bg-gradient-to-br from-[#F8F3E8] to-[#E7EDDF] dark:from-[#2B352B] dark:to-[#1F2C28]">
        <span className="grid h-10 w-10 place-items-center rounded-full border border-[#897348]/45 bg-white/70 text-[#536246] dark:bg-[#364238] dark:text-[#E4C887]">
          <Utensils className="h-5 w-5" strokeWidth={1.5} />
        </span>
      </div>;
}
