import { z } from "zod";

export const commuteModeSchema = z.enum(["DRIVING", "WALKING", "CYCLING"]);

export const createDestinationSchema = z.object({
  label: z.string().trim().min(2, "Label must be at least 2 characters").max(80),
  address: z.string().trim().min(3, "Address is required").max(300),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  mode: commuteModeSchema.default("DRIVING"),
});

export type CreateDestinationInput = z.infer<typeof createDestinationSchema>;