import type { MetadataRoute } from "next";
import { locations, origin, pathFor } from "./directorio/data";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const places = await locations();
  return [
    { url: origin + "/" },
    { url: origin + "/directorio" },
    ...places.map((place) => ({ url: origin + pathFor(place) })),
  ];
}
