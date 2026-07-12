"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

interface AddCourtData {
  name: string;
  sportTypeId: number;
  venueId: number;
  description: string;
  pricePerHour: number;
  images: string[];
  amenities: string[];
  rules: string[];
  location: string;
  operatingHours: {
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    closed: boolean;
  }[];
}

interface UpdateCourtData {
  name: string;
  sportTypeId: number;
  venueId: number;
  description: string;
  pricePerHour: number;
  images: string[];
  amenities: string[];
  rules: string[];
  location: string;
}

export async function addCourt(formData: FormData) {
  const name = formData.get("name") as string;
  const sportTypeId = parseInt(formData.get("sportTypeId") as string, 10);
  const venueId = parseInt(formData.get("venueId") as string, 10);
  const description = formData.get("description") as string;
  const pricePerHour = parseFloat(formData.get("pricePerHour") as string);
  const imagesRaw = formData.get("images") as string;
  const amenitiesRaw = formData.get("amenities") as string;
  const rulesRaw = formData.get("rules") as string;
  const location = formData.get("location") as string;

  const images = imagesRaw ? imagesRaw.split(",").map((s) => s.trim()) : [];
  const amenities = amenitiesRaw
    ? amenitiesRaw.split(",").map((s) => s.trim())
    : [];
  const rules = rulesRaw ? rulesRaw.split(",").map((s) => s.trim()) : [];

  // Default operating hours
  const operatingHours = [
    { dayOfWeek: 0, openTime: "08:00", closeTime: "20:00", closed: true },
    { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
  ];

  const courtData: AddCourtData = {
    name,
    sportTypeId,
    venueId,
    description,
    pricePerHour,
    images,
    amenities,
    rules,
    location,
    operatingHours,
  };

  await prisma.court.create({
    data: {
      ...courtData,
      operatingHours: {
        create: courtData.operatingHours.map((oh) => ({
          dayOfWeek: oh.dayOfWeek,
          openTime: new Date(`1970-01-01T${oh.openTime}:00`),
          closeTime: new Date(`1970-01-01T${oh.closeTime}:00`),
          closed: oh.closed,
        })),
      },
    },
  });

  revalidatePath("/admin/courts");
  revalidatePath("/");
}

export async function updateCourt(courtUuid: string, formData: FormData) {
  const name = formData.get("name") as string;
  const sportTypeId = parseInt(formData.get("sportTypeId") as string, 10);
  const venueId = parseInt(formData.get("venueId") as string, 10);
  const description = formData.get("description") as string;
  const pricePerHour = parseFloat(formData.get("pricePerHour") as string);
  const imagesRaw = formData.get("images") as string;
  const amenitiesRaw = formData.get("amenities") as string;
  const rulesRaw = formData.get("rules") as string;
  const location = formData.get("location") as string;

  const images = imagesRaw ? imagesRaw.split(",").map((s) => s.trim()) : [];
  const amenities = amenitiesRaw
    ? amenitiesRaw.split(",").map((s) => s.trim())
    : [];
  const rules = rulesRaw ? rulesRaw.split(",").map((s) => s.trim()) : [];

  const updateData: UpdateCourtData = {
    name,
    sportTypeId,
    venueId,
    description,
    pricePerHour,
    images,
    amenities,
    rules,
    location,
  };

  await prisma.court.update({
    where: { uuid: courtUuid },
    data: updateData,
  });

  revalidatePath("/admin/courts");
  revalidatePath("/");
}

export async function deleteCourt(courtUuid: string) {
  await prisma.court.delete({
    where: { uuid: courtUuid },
  });

  revalidatePath("/admin/courts");
  revalidatePath("/");
}
