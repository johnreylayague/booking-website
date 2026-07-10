"use client";

import Link from "next/link";
import Image from "next/image";
import { Court } from "@/lib/types";
import { sportLabels } from "@/lib/mock-data";
import { Badge } from "@/components/ui/badge";
import { MapPinIcon, StarIcon } from "lucide-react";

interface CourtCardProps {
  court: Court;
}

export function CourtCard({ court }: CourtCardProps) {
  return (
    <Link href={`/courts/${court.id}`}>
      <div className="overflow-hidden rounded-lg border bg-card transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
        <div className="relative aspect-[4/3]">
          <Image
            src={court.images[0]}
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
            <span className="text-sm font-medium">{court.rating.toFixed(1)}</span>
            <span className="text-sm text-muted-foreground">
              ({court.reviewCount} reviews)
            </span>
          </div>
          <div className="mt-2">
            <span className="font-heading text-lg font-bold">
              ₱{court.pricePerHour.toLocaleString()}
            </span>
            <span className="text-sm text-muted-foreground">/hour</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
