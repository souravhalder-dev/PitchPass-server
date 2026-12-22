import { z } from "zod";

export const sportTypeEnum = z.enum([
  "FOOTBALL",
  "CRICKET",
  "BADMINTON",
  "TENNIS",
  "BASKETBALL",
  "PADEL",
]);

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const createTurfSchema = z.object({
  name: z.string().trim().min(3, "Turf name must be at least 3 characters").max(100),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(1500),
  sportType: sportTypeEnum,
  address: z.string().trim().min(5, "Address is required").max(200),
  city: z.string().trim().min(2, "City is required").max(80),
  pricePerHour: z.coerce
    .number()
    .int("Price must be a whole number in cents")
    .min(500, "Minimum price is $5.00/hour")
    .max(200000, "Maximum price is $2,000.00/hour"),
  openTime: z.string().regex(timeRegex, "Use HH:mm format (e.g., 06:00)").default("06:00"),
  closeTime: z.string().regex(timeRegex, "Use HH:mm format (e.g., 23:00)").default("23:00"),
  surfaceType: z.string().trim().min(2).max(80).default("Artificial Grass"),
  capacity: z.coerce.number().int().min(2).max(40).default(14),
  amenities: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  images: z
    .array(z.string().url("Each image must be a valid URL"))
    .max(8)
    .default([]),
});

export const updateTurfSchema = createTurfSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const listTurfsQuerySchema = z.object({
  search: z.string().trim().optional(),
  sportType: sportTypeEnum.optional(),
  city: z.string().trim().optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "rating_desc"])
    .optional()
    .default("newest"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(9),
});

export type CreateTurfInput = z.infer<typeof createTurfSchema>;
export type UpdateTurfInput = z.infer<typeof updateTurfSchema>;
export type ListTurfsQuery = z.infer<typeof listTurfsQuerySchema>;
