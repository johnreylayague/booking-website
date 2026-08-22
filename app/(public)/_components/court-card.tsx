'use client';

import Link from 'next/link';
import Image from 'next/image';
import type { CourtDTO, SportType } from '@/data/court-dto';
import { Badge } from '@/components/ui/badge';
import { formatPeso } from '@/utils/date-format';
import { MapPinIcon, StarIcon } from 'lucide-react';

interface CourtCardProps {
  court: CourtDTO;
}

const sportLabels: Record<SportType, string> = {
  tennis: 'Tennis',
  basketball: 'Basketball',
  badminton: 'Badminton',
  pickleball: 'Pickleball',
};

const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800';

function normalizeImages(images: unknown): string[] {
  if (Array.isArray(images)) {
    return images.filter(
      (u): u is string => typeof u === 'string' && u.length > 0
    );
  }
  if (typeof images === 'string') {
    try {
      const parsed = JSON.parse(images);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (u): u is string => typeof u === 'string' && u.length > 0
        );
      }
    } catch {
      // fall through to empty array
    }
  }
  return [];
}

export function CourtCard({ court }: CourtCardProps) {
  const imageUrl = normalizeImages(court.images)[0] || DEFAULT_IMAGE;

  return (
    <Link href={`/courts/${court.uuid}`}>
      <div className="overflow-hidden rounded-lg border bg-card transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
        <div className="relative aspect-4/3">
          <Image
            src={imageUrl}
            alt={court.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
          <Badge
            variant="secondary"
            className="absolute top-3 right-3 bg-background/90 backdrop-blur"
          >
            {sportLabels[court.sport]}
          </Badge>
        </div>
        <div className="p-4">
          <h3 className="font-heading text-lg font-semibold">{court.name}</h3>
          <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPinIcon className="size-3.5" />
            <span>{court.venue}</span>
          </div>
          <div className="mt-2 flex items-center gap-1">
            <StarIcon className="size-4 fill-primary text-primary" />
            <span className="text-sm font-medium">
              {court.rating.toFixed(1)}
            </span>
            <span className="text-sm text-muted-foreground">
              ({court.reviewCount} reviews)
            </span>
          </div>
          <div className="mt-2">
            <span className="font-heading text-lg font-bold">
              ₱{formatPeso(court.pricePerHour)}
            </span>
            <span className="text-sm text-muted-foreground">/hour</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
