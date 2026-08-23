'use client';

import { useState } from 'react';
import Image from 'next/image';
import { COURT_FALLBACK_IMAGE } from '@/constants/courts';

interface GalleryImageProps {
  src: string;
  alt: string;
  priority?: boolean;
}

export function GalleryImage({ src, alt, priority }: GalleryImageProps) {
  const [imageUrl, setImageUrl] = useState(src);
  return (
    <Image
      src={imageUrl}
      alt={alt}
      onError={() => setImageUrl(COURT_FALLBACK_IMAGE)}
      fill
      className="object-cover"
      priority={priority}
      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
    />
  );
}
