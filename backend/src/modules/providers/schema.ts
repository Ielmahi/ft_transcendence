import { z } from "zod";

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

