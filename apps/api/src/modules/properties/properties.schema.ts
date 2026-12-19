import { z } from "zod";

export const propertyStatusSchema = z.enum([
  "SHORTLISTED",
  "VISITED",
  "APPLIED",
  "REJECTED",
  "SIGNED",
]);

export const createPropertySchema = z.object({
  title: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(300),
  rent: z.number().int().positive("Rent must be greater than 0"),
  status: propertyStatusSchema.default("SHORTLISTED"),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  deposit: z.number().int().nonnegative().optional(),
  bedrooms: z.number().int().nonnegative().max(20).optional(),
  bathrooms: z.number().positive().max(20).optional(),
  areaSqft: z.number().int().positive().optional(),
  listingUrl: z.string().trim().url("Listing URL must be valid").optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const updatePropertySchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    address: z.string().trim().min(5).max(300).optional(),
    rent: z.number().int().positive().optional(),
    status: propertyStatusSchema.optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    deposit: z.number().int().nonnegative().nullable().optional(),
    bedrooms: z.number().int().nonnegative().max(20).nullable().optional(),
    bathrooms: z.number().positive().max(20).nullable().optional(),
    areaSqft: z.number().int().positive().nullable().optional(),
    listingUrl: z.string().trim().url().nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

export const listPropertiesQuerySchema = z
  .object({
    search: z.string().trim().min(1).max(100).optional(),
    status: propertyStatusSchema.optional(),
    minRent: z.coerce.number().int().nonnegative().optional(),
    maxRent: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    sortBy: z.enum(["createdAt", "rent", "areaSqft"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .refine(
    (q) =>
      q.minRent === undefined ||
      q.maxRent === undefined ||
      q.minRent <= q.maxRent,
    { message: "minRent cannot be greater than maxRent" }
  );

export type CreatePropertyInput = z.infer<typeof createPropertySchema>;
export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;
export type ListPropertiesQuery = z.infer<typeof listPropertiesQuerySchema>;