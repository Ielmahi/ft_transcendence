import { db } from "../../lib/db.ts";

export class CityService {
  async getAllCities() {
    return db.city.findMany({
      select: {
        id: true,
        slug: true,
        nameFr: true,
        nameAr: true,
        nameEn: true,
      },
      orderBy: {
        nameFr: "asc",
      },
    });
  }
}

export const cityService = new CityService();