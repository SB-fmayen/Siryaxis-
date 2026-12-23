export type Department = { code: string; name: string };
export type Municipality = Department & { departmentCode: string };
export type Service = {
  id: string;
  name: string;
  slug: string;
  risk: string;
  active: boolean;
};
export type ServiceCategory = Service & { services: Service[] };
export type Catalog = {
  departments: Department[];
  municipalities: Municipality[];
  categories: ServiceCategory[];
};

async function get<T>(kind: string): Promise<T> {
  const result = await fetch("/local-data/" + kind, { cache: "no-store" });
  if (!result.ok) throw new Error("Datos locales no disponibles");
  return result.json() as Promise<T>;
}

export async function loadCatalog(): Promise<Catalog> {
  const [departments, municipalities, categories] = await Promise.all([
    get<Department[]>("departments"),
    get<Municipality[]>("municipalities"),
    get<ServiceCategory[]>("categories"),
  ]);
  return { departments, municipalities, categories };
}

export async function loadSession(): Promise<"guest" | "client" | "operator"> {
  const me = await fetch("/local-data/me", { cache: "no-store" });
  if (me.status === 401 || me.status === 403) return "guest";
  if (!me.ok) throw new Error("Sesión no disponible");
  const permission = await fetch("/local-data/permission", {
    cache: "no-store",
  });
  if (permission.status === 204) return "operator";
  if (permission.status === 403 || permission.status === 401) return "client";
  throw new Error("Permisos no disponibles");
}
export const loadAdminCatalog = () => get<ServiceCategory[]>("admin");
