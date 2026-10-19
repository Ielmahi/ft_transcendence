import { z } from "zod";
import { Locale } from "../../generated/prisma/index.js";

export const searchProvidersQuerySchema = z.object({
  cityId: z.string().uuid().optional(),
  citySlug: z.string().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxHourlyRate: z.coerce.number().positive().optional(),
  isAvailable: z
    .enum(["true", "false"])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === "true")),
  sortBy: z
    .enum(["rating", "price_asc", "price_desc", "reviews"])
    .default("rating"),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(10),
});

export type SearchProvidersQuery = z.infer<typeof searchProvidersQuerySchema>;

export const providerIdParamSchema = z.object({
  id: z.string().uuid(),
});

export type ProviderIdParam = z.infer<typeof providerIdParamSchema>;

//** IMANE's */

export const createProviderBodySchema=z.strictObject({
  cityId:z.uuid(),
  hourlyRate: z.number()
  .min(20)
  .max(500)
  .multipleOf(0.01, {
    message: "Hourly rate must have at most two decimal places.",
  }),
  bio:z.string().trim().max(500).nullable().optional(),
});
export type createProviderBody=z.infer<typeof createProviderBodySchema>;

export const updateProviderBodySchema=createProviderBodySchema
  .partial()
  .extend({
    isAvailable:z.boolean().optional(),
  });

export type UpdateProviderBody=z.infer<typeof updateProviderBodySchema>;
export const providerLocaleQuerySchema = z.strictObject({
  locale: z.enum([Locale.fr, Locale.ar, Locale.en]).default(Locale.fr),
});

