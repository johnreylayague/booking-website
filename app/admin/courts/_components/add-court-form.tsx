"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addCourt } from "@/lib/actions/court-actions";
import { SubmitButton } from "./submit-button";
import type { VenueOption, SportTypeOption } from "@/lib/queries/court";

interface AddCourtFormProps {
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  onSuccess?: () => void;
}

export function AddCourtForm({
  venues,
  sportTypes,
  onSuccess,
}: AddCourtFormProps) {
  const [formData, setFormData] = useState({
    name: "",
    sportTypeId: sportTypes[0]?.id.toString() || "",
    venueId: venues[0]?.dbId.toString() || "",
    description: "",
    pricePerHour: "",
    images: "",
    amenities: "",
    rules: "",
    location: "",
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    // Set location from selected venue
    const selectedVenue = venues.find(
      (v) => v.dbId.toString() === formData.get("venueId")
    );
    if (selectedVenue) {
      formData.set("location", selectedVenue.address);
    }

    await addCourt(formData);
    onSuccess?.();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Court Name</Label>
        <Input
          id="name"
          name="name"
          value={formData.name}
          onChange={(e) =>
            setFormData({ ...formData, name: e.target.value })
          }
          placeholder="Court 1 - Basketball"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="sportTypeId">Sport</Label>
        <Select
          name="sportTypeId"
          value={formData.sportTypeId}
          onValueChange={(value) =>
            setFormData({ ...formData, sportTypeId: value || "" })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Select sport" />
          </SelectTrigger>
          <SelectContent>
            {sportTypes.map((sport) => (
              <SelectItem key={sport.id} value={sport.id.toString()}>
                {sport.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="venueId">Venue</Label>
        <Select
          name="venueId"
          value={formData.venueId}
          onValueChange={(value) =>
            setFormData({ ...formData, venueId: value || "" })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Select venue" />
          </SelectTrigger>
          <SelectContent>
            {venues.map((venue) => (
              <SelectItem key={venue.id} value={venue.dbId.toString()}>
                {venue.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          placeholder="Court description..."
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="pricePerHour">Price per Hour ($)</Label>
        <Input
          id="pricePerHour"
          name="pricePerHour"
          type="number"
          min="0"
          step="0.01"
          value={formData.pricePerHour}
          onChange={(e) =>
            setFormData({ ...formData, pricePerHour: e.target.value })
          }
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="images">Images URL</Label>
        <Input
          id="images"
          name="images"
          value={formData.images}
          onChange={(e) =>
            setFormData({ ...formData, images: e.target.value })
          }
          placeholder="https://example.com/image1.jpg, https://example.com/image2.jpg"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="amenities">Amenities</Label>
        <Input
          id="amenities"
          name="amenities"
          value={formData.amenities}
          onChange={(e) =>
            setFormData({ ...formData, amenities: e.target.value })
          }
          placeholder="Parking, Restroom, Lighting (comma-separated)"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="rules">Rules</Label>
        <Input
          id="rules"
          name="rules"
          value={formData.rules}
          onChange={(e) =>
            setFormData({ ...formData, rules: e.target.value })
          }
          placeholder="No food, No smoking (comma-separated)"
        />
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <SubmitButton label="Add Court" />
      </div>
    </form>
  );
}
