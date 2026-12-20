const municipalities = ['Amatitlán', 'Villa Nueva', 'Ciudad de Guatemala'];
const categories = [
  'Todos',
  'Electricidad',
  'Plomería',
  'Limpieza',
  'Carpintería',
];

class ProviderProfile {
  const ProviderProfile(
    this.id,
    this.name,
    this.category,
    this.coverage,
    this.description, {
    this.verified = true,
    this.active = true,
  });
  final String id, name, category, description;
  final List<String> coverage;
  final bool verified, active;
}

const providers = [
  ProviderProfile('volta', 'Equipo Volta', 'Electricidad', [
    'Amatitlán',
    'Villa Nueva',
  ], 'Instalaciones, iluminación y reparaciones del hogar.'),
  ProviderProfile('agua', 'Agua en Orden', 'Plomería', [
    'Amatitlán',
    'Ciudad de Guatemala',
  ], 'Reparación de fugas, grifos y tuberías domésticas.'),
  ProviderProfile('roble', 'Manos de Roble', 'Carpintería', [
    'Amatitlán',
    'Villa Nueva',
  ], 'Ajuste de puertas, repisas y muebles de madera.'),
  ProviderProfile('clara', 'Casa Clara', 'Limpieza', [
    'Villa Nueva',
    'Ciudad de Guatemala',
  ], 'Limpieza de espacios y mantenimiento doméstico.'),
  ProviderProfile(
    'pending',
    'Perfil pendiente',
    'Electricidad',
    ['Amatitlán'],
    'Perfil no elegible de prueba.',
    verified: false,
  ),
  ProviderProfile(
    'expired',
    'Perfil vencido',
    'Plomería',
    ['Amatitlán'],
    'Perfil no elegible de prueba.',
    active: false,
  ),
];

String normalize(String value) {
  const accents = {
    'á': 'a',
    'é': 'e',
    'í': 'i',
    'ó': 'o',
    'ú': 'u',
    'ü': 'u',
    'ñ': 'n',
  };
  return value
      .toLowerCase()
      .trim()
      .split('')
      .map((char) => accents[char] ?? char)
      .join();
}

List<ProviderProfile> findProviders(
  String municipality,
  String category,
  String query,
) => providers
    .where(
      (provider) =>
          provider.verified &&
          provider.active &&
          provider.coverage.contains(municipality) &&
          (category == 'Todos' || category == provider.category) &&
          normalize(
            '${provider.name} ${provider.category} ${provider.description}',
          ).contains(normalize(query)),
    )
    .toList();
