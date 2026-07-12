"use client";

import { useState } from "react";
import { CourtFilters, SportType } from "@/lib/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { sportLabels } from "@/lib/mock-data";

interface FilterBarProps {
  onFilterChange: (filters: CourtFilters) => void;
  venues: { id: string; name: string }[];
}

export function FilterBar({ onFilterChange, venues }: FilterBarProps) {
  const [sport, setSport] = useState<SportType | "">("");
  const [venueUuid, setVenueUuid] = useState<string>("");
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 3000]);

  const hasFilters = sport || venueUuid || priceRange[0] > 0 || priceRange[1] < 3000;

  const handleFilterChange = () => {
    onFilterChange({
      sport: sport || undefined,
      venueUuid: venueUuid || undefined,
      priceRange: priceRange[0] > 0 || priceRange[1] < 3000 ? priceRange : undefined,
    });
  };

  const handleSportChange = (value: string | null) => {
    setSport((value || "") as SportType | "");
    setTimeout(handleFilterChange, 0);
  };

  const handleVenueChange = (value: string | null) => {
    setVenueUuid(value || "");
    setTimeout(handleFilterChange, 0);
  };

  const handlePriceChange = (value: number | readonly number[]) => {
    const arr = Array.isArray(value) ? value : [value];
    setPriceRange([arr[0], arr[1]] as [number, number]);
    setTimeout(handleFilterChange, 0);
  };

  const handleClearFilters = () => {
    setSport("");
    setVenueUuid("");
    setPriceRange([0, 3000]);
    onFilterChange({});
  };

  return (
    <div className="rounded-lg border bg-card p-4 flex flex-wrap gap-4 items-center">
      <Select value={sport} onValueChange={handleSportChange}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="Sport" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="tennis">{sportLabels.tennis}</SelectItem>
          <SelectItem value="basketball">{sportLabels.basketball}</SelectItem>
          <SelectItem value="badminton">{sportLabels.badminton}</SelectItem>
          <SelectItem value="pickleball">{sportLabels.pickleball}</SelectItem>
        </SelectContent>
      </Select>

      <Select value={venueUuid} onValueChange={handleVenueChange}>
        <SelectTrigger className="w-[200px]">
          <SelectValue placeholder="Venue" />
        </SelectTrigger>
        <SelectContent>
          {venues.map((venue) => (
            <SelectItem key={venue.id} value={venue.id}>
              {venue.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex-1 min-w-[200px] max-w-[300px]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted-foreground">Price Range</span>
          <span className="text-sm font-medium">
            ₱{priceRange[0]} - ₱{priceRange[1]}
          </span>
        </div>
        <Slider
          value={priceRange}
          min={0}
          max={3000}
          step={50}
          onValueChange={handlePriceChange}
        />
      </div>

      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={handleClearFilters}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
