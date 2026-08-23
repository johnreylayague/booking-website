'use client';

import { useState } from 'react';
import Image from 'next/image';
import { COURT_FALLBACK_IMAGE } from '@/constants/courts';

interface ImageGalleryProps {
  images: string[];
  courtName: string;
}

export function ImageGallery({ images, courtName }: ImageGalleryProps) {
  const [imageUrl, setImageUrl] = useState(images[0] ?? COURT_FALLBACK_IMAGE);

  return (
    <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg">
      <Image
        src={imageUrl}
        alt={courtName}
        onError={() => setImageUrl(COURT_FALLBACK_IMAGE)}
        fill
        className="object-cover"
        priority
        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
      />
    </div>
  );
}
