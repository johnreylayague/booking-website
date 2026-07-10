"use client";

import { useState } from "react";
import { PencilIcon, Trash2Icon, PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Court } from "@/lib/types";
import { courts as initialCourts, venues } from "@/lib/mock-data";

const sportOptions = [
  { value: "basketball", label: "Basketball" },
  { value: "tennis", label: "Tennis" },
  { value: "badminton", label: "Badminton" },
  { value: "pickleball", label: "Pickleball" },
];

function AddCourtForm({
  onAdd,
  onCancel,
}: {
  onAdd: (court: Omit<Court, "id">) => void;
  onCancel: () => void;
}) {
  const [formData, setFormData] = useState({
    name: "",
    sport: "basketball" as Court["sport"],
    venueId: "",
    description: "",
    pricePerHour: 0,
    images: [] as string[],
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const venue = venues.find((v) => v.id === formData.venueId);
    onAdd({
      ...formData,
      venue: venue?.name || "",
      location: venue?.address || "",
      amenities: [],
      rules: [],
      rating: 0,
      reviewCount: 0,
      operatingHours: [
        { dayOfWeek: 0, openTime: "08:00", closeTime: "20:00", closed: false },
        { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
        { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
        { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
        { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
        { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
        { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
      ],
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Court Name</Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) =>
            setFormData({ ...formData, name: e.target.value })
          }
          placeholder="Court 1 - Basketball"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="sport">Sport</Label>
        <Select
          value={formData.sport}
          onValueChange={(value) =>
            setFormData({ ...formData, sport: value as Court["sport"] })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Select sport" />
          </SelectTrigger>
          <SelectContent>
            {sportOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="venue">Venue</Label>
        <Select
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
              <SelectItem key={venue.id} value={venue.id}>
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
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          placeholder="Court description..."
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="price">Price per Hour ($)</Label>
        <Input
          id="price"
          type="number"
          min="0"
          step="0.01"
          value={formData.pricePerHour}
          onChange={(e) =>
            setFormData({
              ...formData,
              pricePerHour: parseFloat(e.target.value) || 0,
            })
          }
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="images">Images URL</Label>
        <Input
          id="images"
          value={formData.images.join(", ")}
          onChange={(e) =>
            setFormData({
              ...formData,
              images: e.target.value.split(",").map((s) => s.trim()),
            })
          }
          placeholder="https://example.com/image1.jpg, https://example.com/image2.jpg"
        />
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Add Court</Button>
      </div>
    </form>
  );
}

export default function AdminCourtsPage() {
  const [courtList, setCourtList] = useState<Court[]>(initialCourts);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleAddCourt = (court: Omit<Court, "id">) => {
    const newCourt: Court = {
      ...court,
      id: `c${Date.now()}`,
    };
    setCourtList([...courtList, newCourt]);
    setIsDialogOpen(false);
  };

  const handleDeleteCourt = (courtId: string) => {
    setCourtList(courtList.filter((c) => c.id !== courtId));
  };

  const getVenueName = (venueId: string) => {
    const venue = venues.find((v) => v.id === venueId);
    return venue?.name || "Unknown";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Courts</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove courts from your venues
          </p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger>
            <Button>
              <PlusIcon className="size-4 mr-2" />
              Add Court
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Court</DialogTitle>
            </DialogHeader>
            <AddCourtForm
              onAdd={handleAddCourt}
              onCancel={() => setIsDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Sport</TableHead>
            <TableHead>Venue</TableHead>
            <TableHead>Price</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {courtList.map((court) => (
            <TableRow key={court.id}>
              <TableCell className="font-medium">{court.name}</TableCell>
              <TableCell>
                <Badge variant="outline">{court.sport}</Badge>
              </TableCell>
              <TableCell>{getVenueName(court.venueId)}</TableCell>
              <TableCell>${court.pricePerHour.toFixed(2)}/hr</TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="icon-sm">
                    <PencilIcon className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDeleteCourt(court.id)}
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
