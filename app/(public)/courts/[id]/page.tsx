import { notFound } from 'next/navigation';
import { getCourtDetailPageData } from '@/services/court-detail-service';
import { ActionResult } from '@/lib/utils/action-result';
import { ImageGallery } from './_components/image-gallery';
import { ReviewCard } from './_components/review-card';
import { ReviewSection } from './_components/review-section';
import { BookingPanelClient } from './_components/booking-panel-client';
import { Badge } from '@/components/ui/badge';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { StarIcon, MapPinIcon, CheckIcon } from 'lucide-react';
import { DAYS } from '@/constants/booking';

export default async function CourtDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getCourtDetailPageData(id);

  if (result.type === ActionResult.NOT_FOUND) {
    notFound();
  }

  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }

  if (result.type !== ActionResult.SUCCESS) {
    throw new Error('Unexpected error');
  }

  const { court, isEligible, reviews } = result.data;

  return (
    <div className="container py-6">
      <Breadcrumb className="mb-6">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Courts</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{court.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <ImageGallery images={court.images} courtName={court.name} />

          <div className="flex items-start justify-between">
            <div>
              <Badge variant="secondary" className="mb-2">
                {court.sportTypeName}
              </Badge>
              <h1 className="font-heading text-3xl font-bold">{court.name}</h1>
              <div className="mt-2 flex items-center gap-4 text-muted-foreground">
                <div className="flex items-center gap-1">
                  <MapPinIcon className="size-4" />
                  <span>{court.venue}</span>
                </div>
                <div className="flex items-center gap-1 text-amber-500">
                  <StarIcon className="size-4 fill-current" />
                  <span className="font-medium">{court.rating.toFixed(1)}</span>
                  <span className="text-muted-foreground">
                    ({court.reviewCount})
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold">
              About This Court
            </h2>
            <p className="mt-2 text-muted-foreground">{court.description}</p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold">
              What&apos;s Included
            </h2>
            <ul className="mt-3 space-y-2">
              {court.amenities.map((amenity) => {
                return (
                  <li key={amenity} className="flex items-center gap-2">
                    <CheckIcon className="size-4 text-primary" />
                    <span>{amenity}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <Accordion className="w-full">
            <AccordionItem value="rules">
              <AccordionTrigger>Facility Rules</AccordionTrigger>
              <AccordionContent>
                <ul className="list-inside space-y-1 text-muted-foreground">
                  {court.rules.map((rule) => {
                    return <li key={rule}>{rule}</li>;
                  })}
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <div>
            <h2 className="font-heading text-xl font-semibold">
              Operating Hours
            </h2>
            <div className="mt-3 overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">Day</th>
                    <th className="px-4 py-2 text-left font-medium">Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {court.operatingHours.map((hours) => {
                    return (
                      <tr key={hours.dayOfWeek} className="border-t">
                        <td className="px-4 py-2">{DAYS[hours.dayOfWeek]}</td>
                        <td className="px-4 py-2">
                          {hours.closed
                            ? 'Closed'
                            : `${hours.openTime} - ${hours.closeTime}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold">Location</h2>
            <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg border">
              <iframe
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                src={
                  court.coordinates
                    ? `https://www.google.com/maps?q=${court.coordinates.lat},${court.coordinates.lng}&z=15&output=embed`
                    : `https://www.google.com/maps?q=${encodeURIComponent(court.location)}&z=15&output=embed`
                }
              />
            </div>
          </div>

          {isEligible && (
            <ReviewSection courtDbId={court.courtDbId} courtName={court.name} />
          )}

          {reviews.length > 0 && (
            <div>
              <h2 className="font-heading text-xl font-semibold">Reviews</h2>
              <div className="mt-4 space-y-4">
                {reviews.map((review) => {
                  return <ReviewCard key={review.id} review={review} />;
                })}
              </div>
            </div>
          )}
        </div>

        <div>
          <BookingPanelClient court={court} />
        </div>
      </div>
    </div>
  );
}
