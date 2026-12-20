export const municipalities = [
  "Amatitlán",
  "Villa Nueva",
  "Ciudad de Guatemala",
] as const;
export const categories = [
  "Todos",
  "Electricidad",
  "Plomería",
  "Limpieza",
  "Carpintería",
] as const;
export type Municipality = (typeof municipalities)[number];
export type Category = (typeof categories)[number];

export type Provider = {
  id: string;
  name: string;
  category: Exclude<Category, "Todos">;
  coverage: readonly Municipality[];
  description: string;
  verified: boolean;
  active: boolean;
};

export const providers: readonly Provider[] = [
  {
    id: "volta",
    name: "Equipo Volta",
    category: "Electricidad",
    coverage: ["Amatitlán", "Villa Nueva"],
    description: "Instalaciones, iluminación y reparaciones del hogar.",
    verified: true,
    active: true,
  },
  {
    id: "agua",
    name: "Agua en Orden",
    category: "Plomería",
    coverage: ["Amatitlán", "Ciudad de Guatemala"],
    description: "Reparación de fugas, grifos y tuberías domésticas.",
    verified: true,
    active: true,
  },
  {
    id: "roble",
    name: "Manos de Roble",
    category: "Carpintería",
    coverage: ["Amatitlán", "Villa Nueva"],
    description: "Ajuste de puertas, repisas y muebles de madera.",
    verified: true,
    active: true,
  },
  {
    id: "clara",
    name: "Casa Clara",
    category: "Limpieza",
    coverage: ["Villa Nueva", "Ciudad de Guatemala"],
    description: "Limpieza de espacios y mantenimiento doméstico.",
    verified: true,
    active: true,
  },
  {
    id: "pending",
    name: "Perfil pendiente",
    category: "Electricidad",
    coverage: ["Amatitlán"],
    description: "Perfil no elegible de prueba.",
    verified: false,
    active: true,
  },
  {
    id: "expired",
    name: "Perfil vencido",
    category: "Plomería",
    coverage: ["Amatitlán"],
    description: "Perfil no elegible de prueba.",
    verified: true,
    active: false,
  },
];

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("es-GT")
    .trim();

export function findProviders(
  municipality: Municipality,
  category: Category,
  query: string,
): Provider[] {
  const term = normalize(query);
  return providers.filter(
    (provider) =>
      provider.verified &&
      provider.active &&
      provider.coverage.includes(municipality) &&
      (category === "Todos" || provider.category === category) &&
      normalize(
        `${provider.name} ${provider.category} ${provider.description}`,
      ).includes(term),
  );
}
