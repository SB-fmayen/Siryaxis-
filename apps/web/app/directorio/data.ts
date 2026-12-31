import type { DirectoryPage } from "../discovery";
export const origin = "http://127.0.0.1:3000";
type Location = {
  code: string;
  municipality: string;
  department: string;
  category: string;
  slug: string;
};
async function read<T>(suffix: string): Promise<T> {
  const res = await fetch("http://127.0.0.1:3001/api/v1/directory" + suffix, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error("Directorio local no disponible");
  return res.json();
}
export const locations = () => read<Location[]>("/locations");
export const directory = (code: string, slug: string, page: number) =>
  read<DirectoryPage>(
    "?" +
      new URLSearchParams({
        municipality: code,
        category: slug,
        page: String(page),
      }),
  );
export const pathFor = (item: Location) =>
  "/directorio/" + item.code + "/" + item.slug;
export const titleFor = (item: Location) =>
  item.category + " en " + item.municipality + ", " + item.department;
