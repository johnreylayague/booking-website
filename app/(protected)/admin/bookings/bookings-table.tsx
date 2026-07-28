"use client";

import { useState } from "react";
import { format } from "date-fns";
import { CopyIcon, CheckIcon, EyeIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AdminBookingDetailDTO, BookingStatusDTO } from "@/lib/dto/booking";

function getStatusBadgeVariant(
  status: BookingStatusDTO
) {
  switch (status) {
    case "upcoming":
      return "default";
    case "pending":
      return "secondary";
    case "completed":
      return "outline";
    case "cancelled":
    case "refunded":
      return "destructive";
    default:
      return "secondary";
  }
}

function BookingDetailsDialog({ booking }: { booking: AdminBookingDetailDTO }) {
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Booking Details - {booking.referenceNumber}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Reference</p>
            <p className="font-medium">{booking.referenceNumber}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <Badge variant={getStatusBadgeVariant(booking.status)}>
              {booking.status}
            </Badge>
          </div>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Court</p>
          <p className="font-medium">{booking.courtName}</p>
          <p className="text-sm text-muted-foreground">{booking.courtVenue}</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Date</p>
            <p className="font-medium">{format(new Date(booking.date), "MMMM d, yyyy")}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Time</p>
            <p className="font-medium">
              {booking.startTime} - {booking.endTime}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Player Name</p>
            <p className="font-medium">{booking.userName}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Phone</p>
            <p className="font-medium">{booking.userPhone || "N/A"}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Subtotal</p>
            <p className="font-medium">${booking.subtotal.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Convenience Fee</p>
            <p className="font-medium">${booking.convenienceFee.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="font-bold">${booking.total.toFixed(2)}</p>
          </div>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Booked On</p>
          <p className="font-medium">
            {format(new Date(booking.createdAt), "MMMM d, yyyy 'at' h:mm a")}
          </p>
        </div>
      </div>
    </DialogContent>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleCopy}
          className="text-muted-foreground"
        >
          {copied ? (
            <CheckIcon className="size-3" />
          ) : (
            <CopyIcon className="size-3" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {copied ? "Copied!" : "Copy"}
      </TooltipContent>
    </Tooltip>
  );
}

export function BookingsTable({ bookings }: { bookings: AdminBookingDetailDTO[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<AdminBookingDetailDTO | null>(null);

  const filteredBookings = bookings.filter((booking) => {
    const query = searchQuery.toLowerCase();
    return (
      booking.referenceNumber.toLowerCase().includes(query) ||
      booking.userName.toLowerCase().includes(query) ||
      (booking.userPhone && booking.userPhone.includes(query))
    );
  });

  return (
    <>
      <div className="flex items-center gap-4">
        <Input
          placeholder="Search by reference, name, or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-sm"
        />
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Reference</TableHead>
            <TableHead>Player Name</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Court</TableHead>
            <TableHead>Date/Time</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredBookings.map((booking) => (
            <TableRow key={booking.id}>
              <TableCell className="font-medium">{booking.referenceNumber}</TableCell>
              <TableCell>{booking.userName}</TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  <span>{booking.userPhone || "N/A"}</span>
                  {booking.userPhone && <CopyButton value={booking.userPhone} />}
                </div>
              </TableCell>
              <TableCell>{booking.courtName}</TableCell>
              <TableCell>
                <div>
                  <div>{format(new Date(booking.date), "MMM d, yyyy")}</div>
                  <div className="text-xs text-muted-foreground">
                    {booking.startTime} - {booking.endTime}
                  </div>
                </div>
              </TableCell>
              <TableCell>${booking.total.toFixed(2)}</TableCell>
              <TableCell>
                <Badge variant={getStatusBadgeVariant(booking.status)}>
                  {booking.status}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setSelectedBooking(booking)}
                    >
                      <EyeIcon className="size-4" />
                    </Button>
                  </DialogTrigger>
                  {selectedBooking?.id === booking.id && (
                    <BookingDetailsDialog booking={selectedBooking} />
                  )}
                </Dialog>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {filteredBookings.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No bookings found matching your search.
        </div>
      )}
    </>
  );
}
