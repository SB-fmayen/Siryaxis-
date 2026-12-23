typedef ProviderOffer = ({
  String serviceId,
  int priceFromCentavos,
  String pricingUnit,
  String modality,
});
typedef ProviderCoverage = ({String municipalityCode, int travelFeeCentavos});
typedef ProviderHours = ({int weekday, int startMinute, int endMinute});
typedef ProviderPhoto = ({String id, String url});

class ProviderDraft {
  const ProviderDraft({
    required this.displayName,
    required this.bio,
    required this.baseMunicipalityCode,
    required this.offers,
    required this.coverage,
    required this.hours,
    this.photos = const [],
  });
  final String displayName, bio, baseMunicipalityCode;
  final List<ProviderOffer> offers;
  final List<ProviderCoverage> coverage;
  final List<ProviderHours> hours;
  final List<ProviderPhoto> photos;

  factory ProviderDraft.fromJson(Map<String, dynamic> data) => ProviderDraft(
    displayName: data['displayName'] as String,
    bio: data['bio'] as String,
    baseMunicipalityCode: data['baseMunicipalityCode'] as String,
    offers: (data['offers'] as List)
        .map(
          (row) => (
            serviceId: row['serviceId'] as String,
            priceFromCentavos: row['priceFromCentavos'] as int,
            pricingUnit: row['pricingUnit'] as String,
            modality: row['modality'] as String,
          ),
        )
        .toList(),
    coverage: (data['coverage'] as List)
        .map(
          (row) => (
            municipalityCode: row['municipalityCode'] as String,
            travelFeeCentavos: row['travelFeeCentavos'] as int,
          ),
        )
        .toList(),
    hours: (data['hours'] as List)
        .map(
          (row) => (
            weekday: row['weekday'] as int,
            startMinute: row['startMinute'] as int,
            endMinute: row['endMinute'] as int,
          ),
        )
        .toList(),
    photos: (data['photos'] as List)
        .map((row) => (id: row['id'] as String, url: row['url'] as String))
        .toList(),
  );

  Map<String, dynamic> toJson() => {
    'displayName': displayName,
    'bio': bio,
    'baseMunicipalityCode': baseMunicipalityCode,
    'offers': offers
        .map(
          (row) => {
            'serviceId': row.serviceId,
            'priceFromCentavos': row.priceFromCentavos,
            'pricingUnit': row.pricingUnit,
            'modality': row.modality,
          },
        )
        .toList(),
    'coverage': coverage
        .map(
          (row) => {
            'municipalityCode': row.municipalityCode,
            'travelFeeCentavos': row.travelFeeCentavos,
          },
        )
        .toList(),
    'hours': hours
        .map(
          (row) => {
            'weekday': row.weekday,
            'startMinute': row.startMinute,
            'endMinute': row.endMinute,
          },
        )
        .toList(),
  };
}
