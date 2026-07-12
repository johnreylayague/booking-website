"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateCourt } from "@/lib/actions/court-actions";
import { SubmitButton } from "./submit-button";
import type { Court } from "@/lib/types";
import type { VenueOption, SportTypeOption } from "@/lib/queries/court";

interface EditCourtDialogProps {
  court: Court;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditCourtDialog({
  court,
  venues,
  sportTypes,
  open,
  onOpenChange,
}: EditCourtDialogProps) {
  const [formData, setFormData] = useState({
    name: court.name,
    sportTypeId: court.sportTypeDbId?.toString() || "",
    venueId: court.venueDbId?.toString() || "",
    description: court.description,
    pricePerHour: court.pricePerHour.toString(),
    images: court.images.join(", "),
    amenities: court.amenities.join(", "),
    rules: court.rules.join(", "),
    location: court.location,
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    // Set location from selected venue if changed
    const selectedVenue = venues.find(
      (v) => v.dbId.toString() === formData.get("venueId")
    );
    if (selectedVenue) {
      formData.set("location", selectedVenue.address);
    }

    await updateCourt(court.id, formData);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Court</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-name">Court Name</Label>
            <Input
              id="edit-name"
              name="name"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-sportTypeId">Sport</Label>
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
            <Label htmlFor="edit-venueId">Venue</Label>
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
            <Label htmlFor="edit-description">Description</Label>
            <Textarea
              id="edit-description"
              name="description"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-pricePerHour">Price per Hour ($)</Label>
            <Input
              id="edit-pricePerHour"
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
            <Label htmlFor="edit-images">Images URL</Label>
            <Input
              id="edit-images"
              name="images"
              value={formData.images}
              onChange={(e) =>
                setFormData({ ...formData, images: e.target.value })
              }
              placeholder="https://example.com/image1.jpg, https://example.com/image2.jpg"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-amenities">Amenities</Label>
            <Input
              id="edit-amenities"
              name="amenities"
              value={formData.amenities}
              onChange={(e) =>
                setFormData({ ...formData, amenities: e.target.value })
              }
              placeholder="Parking, Restroom, Lighting (comma-separated)"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-rules">Rules</Label>
            <Input
              id="edit-rules"
              name="rules"
              value={formData.rules}
              onChange={(e) =>
                setFormData({ ...formData, rules: e.target.value })
              }
              placeholder="No food, No smoking (comma-separated)"
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <SubmitButton label="Save Changes" />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
