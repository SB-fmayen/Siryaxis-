export type Provider = {
  id: string;
  name: string;
  category: string;
  coverage: string[];
  description: string;
};
export type DirectoryPage = { items: Provider[]; more: boolean };
export function directoryQuery(
  code: string,
  category: string,
  query: string,
  page: number,
) {
  const params = new URLSearchParams({
    municipality: code,
    page: String(page),
  });
  if (category !== "Todos") params.set("category", category);
  if (query.trim()) params.set("q", query.trim());
  return params.toString();
}
