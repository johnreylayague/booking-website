'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { CourtDTO } from '@/data/court-dto';
import { Badge } from '@/components/ui/badge';
import { formatPeso } from '@/utils/date-format';
import { MapPinIcon, StarIcon } from 'lucide-react';
import { COURT_CARD_FALLBACK_IMAGE } from '@/constants/courts';

interface CourtCardProps {
  court: CourtDTO;
}

export function CourtCard({ court }: CourtCardProps) {
  const {
    uuid,
    name,
    sportTypeName,
    venue,
    rating,
    reviewCount,
    pricePerHour,
    images,
  } = court;
  const [imageUrl, setImageUrl] = useState(
    images[0] ?? COURT_CARD_FALLBACK_IMAGE
  );

  return (
    <Link href={`/courts/${uuid}`}>
      <div className="overflow-hidden rounded-lg border bg-card transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
        <div className="relative aspect-4/3">
          <Image
            src={imageUrl}
            alt={name}
            onError={() => setImageUrl(COURT_CARD_FALLBACK_IMAGE)}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
          <Badge
            variant="secondary"
            className="absolute top-3 right-3 bg-background/90 backdrop-blur"
          >
            {sportTypeName}
          </Badge>
        </div>
        <div className="p-4">
          <h3 className="font-heading text-lg font-semibold">{name}</h3>
          <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPinIcon className="size-3.5" />
            <span>{venue}</span>
          </div>
          <div className="mt-2 flex items-center gap-1">
            <StarIcon className="size-4 fill-primary text-primary" />
            <span className="text-sm font-medium">{rating.toFixed(1)}</span>
            <span className="text-sm text-muted-foreground">
              ({reviewCount} reviews)
            </span>
          </div>
          <div className="mt-2">
            <span className="font-heading text-lg font-bold">
              ₱{formatPeso(pricePerHour)}
            </span>
            <span className="text-sm text-muted-foreground">/hour</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
