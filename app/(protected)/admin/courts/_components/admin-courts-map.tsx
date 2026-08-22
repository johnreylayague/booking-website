'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { MapPinIcon } from 'lucide-react';
import type { CourtDTO } from '@/data/court-dto';

interface VenueForMap {
  uuid: string;
  name: string;
  address: string;
  coordinates?: { lat: number; lng: number };
}

interface AdminCourtsMapProps {
  courts: CourtDTO[];
  venues: VenueForMap[];
}

type DisplayableEntry = {
  court: CourtDTO;
  lat: number;
  lng: number;
  venue?: VenueForMap;
};

function buildEmbedSrc(entry: DisplayableEntry): string | null {
  if (entry.lat !== null && entry.lng !== null) {
    return `https://www.google.com/maps?q=${entry.lat},${entry.lng}&z=15&output=embed`;
  }
  const query = entry.venue?.address?.trim() || entry.court.location?.trim();
  if (!query) return null;
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
}

export function AdminCourtsMap({ courts, venues }: AdminCourtsMapProps) {
  const searchParams = useSearchParams();
  const selectedId = searchParams.get('selected');

  const venueByUuid = useMemo(
    () => new Map(venues.map((v) => [v.uuid, v])),
    [venues]
  );

  const displayable = useMemo((): DisplayableEntry[] => {
    const results: DisplayableEntry[] = [];
    for (const court of courts) {
      const venue = venueByUuid.get(court.venueUuid);
      const lat = court.coordinates?.lat ?? venue?.coordinates?.lat ?? null;
      const lng = court.coordinates?.lng ?? venue?.coordinates?.lng ?? null;
      if (lat !== null && lng !== null) {
        results.push({ court, lat, lng, venue });
      }
    }
    return results;
  }, [courts, venueByUuid]);

  const selected = selectedId
    ? (displayable.find((m) => m.court.uuid === selectedId) ?? null)
    : null;

  const iframeTarget = selected ?? displayable[0] ?? null;
  const iframeSrc = iframeTarget ? buildEmbedSrc(iframeTarget) : null;

  const closeUrl = useMemo(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('selected');
    const str = params.toString();
    return `/admin/courts${str ? '?' + str : ''}`;
  }, [searchParams]);

  return (
    <div
      className="relative h-105 overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10"
      data-testid="admin-courts-map-card"
    >
      {iframeSrc ? (
        <iframe
          data-testid="admin-courts-map-iframe"
          data-court-id={iframeTarget?.court.uuid}
          src={iframeSrc}
          className="absolute inset-0 h-full w-full"
          style={{ border: 0 }}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          title="Court location map"
        />
      ) : (
        <div
          data-testid="admin-courts-map-empty"
          className="absolute inset-0 grid place-items-center text-sm text-muted-foreground"
        >
          No courts with location data to display.
        </div>
      )}

      {/* Sidebar marker list */}
      <div
        data-testid="admin-courts-markers-list"
        className="pointer-events-none absolute right-3 top-3 flex max-h-[calc(100%-1.5rem)] flex-col gap-2 overflow-y-auto"
      >
        {displayable.map(({ court, lat, lng }) => {
          const params = new URLSearchParams(searchParams.toString());
          params.set('selected', court.uuid);
          return (
            <a
              key={court.uuid}
              href={`/admin/courts?${params.toString()}`}
              data-testid="admin-courts-marker"
              data-court-id={court.uuid}
              aria-label={`Marker for ${court.name}`}
              aria-current={selectedId === court.uuid ? 'true' : undefined}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium shadow transition hover:bg-accent"
            >
              <MapPinIcon className="size-3 text-primary" />
              <span>{court.name}</span>
              <span className="text-muted-foreground">
                {lat.toFixed(2)}, {lng.toFixed(2)}
              </span>
            </a>
          );
        })}
      </div>

      {/* Info window */}
      {selected && (
        <div
          data-testid="admin-courts-info-window"
          data-court-id={selected.court.uuid}
          className="absolute bottom-3 left-3 z-10 w-[min(360px,calc(100%-1.5rem))] rounded-md border bg-background p-4 shadow-lg"
        >
          <a
            href={closeUrl}
            aria-label="Close info window"
            className="absolute top-2 right-2 rounded p-1 hover:bg-muted"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </a>
          <h3 className="pr-6 text-sm font-semibold">{selected.court.name}</h3>
          {selected.venue && (
            <p className="mt-1 text-xs text-muted-foreground">
              {selected.venue.name}
            </p>
          )}
          <p className="mt-1 text-xs">{selected.court.location}</p>
          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
            {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}
          </p>
          <a
            href={`/admin/courts?edit=${selected.court.uuid}`}
            data-testid="admin-courts-marker-edit"
            className="mt-3 inline-flex h-7 items-center justify-center gap-1 rounded-[min(var(--radius-md),12px)] bg-primary px-2.5 text-[0.8rem] font-medium text-primary-foreground transition-all hover:bg-primary/80"
          >
            Edit
          </a>
        </div>
      )}
    </div>
  );
}
