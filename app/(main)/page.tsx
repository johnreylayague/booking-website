"use client";

import { useState, useMemo } from "react";
import { CourtFilters } from "@/lib/types";
import { courts, venues, filterCourts } from "@/lib/mock-data";
import { CourtCard } from "@/components/shared/court-card";
import { FilterBar } from "@/components/shared/filter-bar";
import { Empty, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { CircleDotIcon, MapPinIcon, StarIcon, TrophyIcon } from "lucide-react";

export default function HomePage() {
  const [filters, setFilters] = useState<CourtFilters>({});

  const filteredCourts = useMemo(() => {
    return filterCourts(filters);
  }, [filters]);

  const stats = [
    { icon: CircleDotIcon, label: "Courts", value: courts.length },
    { icon: MapPinIcon, label: "Venues", value: venues.length },
    { icon: TrophyIcon, label: "Sports", value: 4 },
    { icon: StarIcon, label: "Avg Rating", value: "4.7" },
  ];

  return (
    <div className="container py-8">
      <div className="mb-8 text-center">
        <h1 className="font-heading text-4xl font-extrabold tracking-tight">
          Find Your Court
        </h1>
        <p className="mt-2 text-muted-foreground">
          Book sports courts online across Metro Manila
        </p>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border bg-card p-4 text-center"
          >
            <stat.icon className="mx-auto size-6 text-primary" />
            <p className="mt-2 text-2xl font-bold">{stat.value}</p>
            <p className="text-sm text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="mb-6">
        <FilterBar
          onFilterChange={setFilters}
          venues={venues.map((v) => ({ id: v.id, name: v.name }))}
        />
      </div>

      {filteredCourts.length === 0 ? (
        <Empty>
          <EmptyTitle>No courts found</EmptyTitle>
          <EmptyDescription>Try adjusting your filters to find more courts.</EmptyDescription>
        </Empty>
      ) : (
        <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourts.map((court, index) => (
            <div
              key={court.id}
              style={{
                animation: `fadeInUp 0.4s ease-out ${index * 0.1}s both`,
              }}
            >
              <CourtCard court={court} />
            </div>
          ))}
        </div>
      )}

      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
