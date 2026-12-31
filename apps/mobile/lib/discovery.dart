class ProviderProfile {
  const ProviderProfile(
    this.id,
    this.name,
    this.category,
    this.coverage,
    this.description,
  );
  final String id, name, category, description;
  final List<String> coverage;
}

typedef DirectoryPage = ({List<ProviderProfile> items, bool more});
