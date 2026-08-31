'use client';

import Image from 'next/image';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { COURT_FALLBACK_IMAGE } from '@/constants/courts';
import { GalleryImage } from './gallery-image';

interface ImageGalleryProps {
  images: string[];
  courtName: string;
}

export function ImageGallery({ images, courtName }: ImageGalleryProps) {
  if (images.length === 0) {
    return (
      <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg">
        <Image
          src={COURT_FALLBACK_IMAGE}
          alt={courtName}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
        />
      </div>
    );
  }

  if (images.length === 1) {
    return (
      <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg">
        <GalleryImage src={images[0]} alt={courtName} priority />
      </div>
    );
  }

  return (
    <div className="aspect-4/3 relative w-full">
      <Carousel>
        <CarouselContent>
          {images.map((image, index) => {
            return (
              <CarouselItem key={index}>
                <div className="relative aspect-4/3">
                  <GalleryImage
                    src={image}
                    alt={`${courtName} - Image ${index + 1}`}
                    priority={index === 0}
                  />
                </div>
              </CarouselItem>
            );
          })}
        </CarouselContent>
        <CarouselPrevious className="left-2" />
        <CarouselNext className="right-2" />
      </Carousel>
    </div>
  );
}
