import 'dart:typed_data';

import 'package:file_selector/file_selector.dart';
import 'package:material_ui/material_ui.dart';

import 'local_api.dart';
import 'provider_models.dart';

class _Offer {
  _Offer(this.service, this.price, this.unit, this.modality);
  String service, price, unit, modality;
}

class _Coverage {
  _Coverage(this.code, this.fee);
  String code, fee;
}

class _Hours {
  _Hours(this.weekday, this.start, this.end);
  int weekday;
  String start, end;
}

class ProviderEditor extends StatefulWidget {
  const ProviderEditor({super.key, required this.api});
  final LocalApi api;
  @override
  State<ProviderEditor> createState() => _ProviderEditorState();
}

class _ProviderEditorState extends State<ProviderEditor> {
  final name = TextEditingController(), bio = TextEditingController();
  final offers = <_Offer>[], coverage = <_Coverage>[], hours = <_Hours>[];
  List<({String id, String label})> services = [];
  List<({String id, String label})> municipalities = [];
  List<ProviderPhoto> photos = [];
  Map<String, Future<Uint8List?>> photoBytes = {};
  String base = '0135', message = 'Cargando perfil…';
  bool loaded = false, busy = false, saved = false;

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    name.dispose();
    bio.dispose();
    super.dispose();
  }

  String money(int cents) => (cents / 100).toStringAsFixed(2);
  String time(int minute) =>
      '${(minute ~/ 60).toString().padLeft(2, '0')}:${(minute % 60).toString().padLeft(2, '0')}';
  int cents(String value) {
    if (!RegExp(r'^\d{1,6}(\.\d{1,2})?$').hasMatch(value)) {
      throw FormatException('Tarifa inválida');
    }
    final parts = value.split('.');
    return int.parse(parts[0]) * 100 +
        (parts.length == 2 ? int.parse(parts[1].padRight(2, '0')) : 0);
  }

  int minutes(String value) {
    if (!RegExp(r'^([01]\d|2[0-3]):[0-5]\d$|^24:00$').hasMatch(value)) {
      throw FormatException('Horario inválido');
    }
    final parts = value.split(':').map(int.parse).toList();
    return parts[0] * 60 + parts[1];
  }

  void replacePhotos(List<ProviderPhoto> value) {
    photos = value;
    photoBytes = {
      for (final photo in value)
        photo.id: widget.api
            .providerPhoto(photo.url)
            .then<Uint8List?>(
              (bytes) => bytes,
              onError: (Object error) => null,
            ),
    };
  }

  Future<void> load() async {
    setState(() {
      busy = true;
      message = 'Cargando perfil…';
    });
    try {
      final catalog = await widget.api.loadCatalog();
      final existing = await widget.api.providerProfile();
      if (!mounted) return;
      setState(() {
        final departments = {
          for (final item in catalog.departments) item.code: item.name,
        };
        municipalities = catalog.municipalities
            .map(
              (item) => (
                id: item.code,
                label: '${departments[item.departmentCode]} · ${item.name}',
              ),
            )
            .toList();
        services = catalog.categories
            .expand(
              (item) => item.services.map(
                (service) =>
                    (id: service.id, label: '${item.name} · ${service.name}'),
              ),
            )
            .toList();
        name.text = existing?.displayName ?? '';
        bio.text = existing?.bio ?? '';
        base = existing?.baseMunicipalityCode ?? '0135';
        offers
          ..clear()
          ..addAll(
            existing?.offers.map(
                  (row) => _Offer(
                    row.serviceId,
                    money(row.priceFromCentavos),
                    row.pricingUnit,
                    row.modality,
                  ),
                ) ??
                [],
          );
        coverage
          ..clear()
          ..addAll(
            existing?.coverage.map(
                  (row) => _Coverage(
                    row.municipalityCode,
                    money(row.travelFeeCentavos),
                  ),
                ) ??
                [],
          );
        hours
          ..clear()
          ..addAll(
            existing?.hours.map(
                  (row) => _Hours(
                    row.weekday,
                    time(row.startMinute),
                    time(row.endMinute),
                  ),
                ) ??
                [],
          );
        if (existing == null) {
          if (services.isNotEmpty) {
            offers.add(
              _Offer(services.first.id, '100.00', 'hora', 'presencial'),
            );
          }
          coverage.add(_Coverage(base, '0.00'));
          hours.add(_Hours(1, '08:00', '17:00'));
        }
        saved = existing != null;
        replacePhotos(existing?.photos ?? []);
        loaded = true;
        message = saved
            ? 'Perfil guardado como borrador.'
            : 'Completá los datos de prueba.';
      });
    } catch (_) {
      if (mounted) {
        setState(() => message = 'No se pudo cargar el perfil local.');
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> save() async {
    setState(() => busy = true);
    try {
      final draft = ProviderDraft(
        displayName: name.text.trim(),
        bio: bio.text,
        baseMunicipalityCode: base,
        offers: offers
            .map(
              (row) => (
                serviceId: row.service,
                priceFromCentavos: cents(row.price),
                pricingUnit: row.unit,
                modality: row.modality,
              ),
            )
            .toList(),
        coverage: coverage
            .map(
              (row) => (
                municipalityCode: row.code,
                travelFeeCentavos: cents(row.fee),
              ),
            )
            .toList(),
        hours: hours
            .map(
              (row) => (
                weekday: row.weekday,
                startMinute: minutes(row.start),
                endMinute: minutes(row.end),
              ),
            )
            .toList(),
      );
      final result = await widget.api.saveProvider(draft);
      if (mounted) {
        setState(() {
          saved = true;
          replacePhotos(result.photos);
          message = 'Perfil guardado como borrador.';
        });
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => message = 'No se guardó el perfil. Revisá los servicios, tarifas, municipios y horarios.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> refreshPhotos() async {
    final result = await widget.api.providerProfile();
    if (!mounted) return;
    setState(() => replacePhotos(result?.photos ?? []));
  }

  Future<void> upload() async {
    setState(() => busy = true);
    try {
      final file = await openFile(
        acceptedTypeGroups: [
          const XTypeGroup(
            label: 'Imágenes de prueba',
            extensions: ['jpg', 'jpeg', 'png', 'webp'],
            mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
            uniformTypeIdentifiers: [
              'public.jpeg',
              'public.png',
              'org.webmproject.webp',
            ],
          ),
        ],
      );
      if (file == null || !mounted) return;
      if (await file.length() > 2 * 1024 * 1024) {
        throw FormatException('Archivo demasiado grande');
      }
      final ext = file.name.split('.').last.toLowerCase();
      final mime = {
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'png': 'image/png',
        'webp': 'image/webp',
      }[ext];
      if (mime == null) throw FormatException('Formato inválido');
      await widget.api.uploadProviderPhoto(await file.readAsBytes(), mime);
      await refreshPhotos();
      if (mounted) setState(() => message = 'Imagen guardada.');
    } catch (_) {
      if (mounted) {
        setState(
          () => message = 'No se guardó la imagen. Revisá tamaño, formato y límite del portafolio.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> removePhoto(String id) async {
    setState(() => busy = true);
    try {
      await widget.api.removeProviderPhoto(id);
      await refreshPhotos();
      if (mounted) setState(() => message = 'Imagen retirada.');
    } catch (_) {
      if (mounted) setState(() => message = 'No se pudo retirar la imagen.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Widget choice(
    String label,
    String value,
    List<({String id, String label})> items,
    ValueChanged<String> change,
  ) {
    final exists = items.any((item) => item.id == value);
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: DropdownButtonFormField<String>(
        initialValue: value,
        isExpanded: true,
        decoration: InputDecoration(labelText: label),
        items: [
          if (!exists)
            DropdownMenuItem(
              value: value,
              enabled: false,
              child: const Text('No disponible, elige otro'),
            ),
          ...items.map(
            (item) => DropdownMenuItem(
              value: item.id,
              child: Text(
                item.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
        ],
        onChanged: busy
            ? null
            : (next) {
                if (next != null) change(next);
              },
      ),
    );
  }

  Widget field(
    String label,
    String value,
    ValueChanged<String> change, {
    bool numeric = false,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: TextFormField(
      initialValue: value,
      enabled: !busy,
      keyboardType: numeric
          ? const TextInputType.numberWithOptions(decimal: true)
          : TextInputType.text,
      decoration: InputDecoration(labelText: label),
      onChanged: change,
    ),
  );
  Widget group(Object row, List<Widget> widgets, VoidCallback remove) => Card(
    key: ObjectKey(row),
    child: Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ...widgets,
          TextButton(
            onPressed: busy ? null : remove,
            child: const Text('Quitar'),
          ),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Mi perfil de proveedor')),
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 740),
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              const Text('Borrador privado de prueba.'),
              Text(message),
              if (busy) const LinearProgressIndicator(),
              if (!loaded && !busy)
                FilledButton(onPressed: load, child: const Text('Reintentar')),
              if (loaded) ...[
                const SizedBox(height: 16),
                TextField(
                  controller: name,
                  enabled: !busy,
                  maxLength: 100,
                  decoration: const InputDecoration(
                    labelText: 'Nombre visible',
                  ),
                ),
                TextField(
                  controller: bio,
                  enabled: !busy,
                  maxLength: 1000,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Descripción'),
                ),
                choice(
                  'Municipio base',
                  base,
                  municipalities,
                  (value) => setState(() => base = value),
                ),
                const SizedBox(height: 16),
                const Text(
                  'Servicios y tarifas orientativas',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
                ),
                ...offers.map(
                  (row) => group(row, [
                    choice(
                      'Servicio',
                      row.service,
                      services,
                      (value) => setState(() => row.service = value),
                    ),
                    field(
                      'Desde Q',
                      row.price,
                      (value) => row.price = value,
                      numeric: true,
                    ),
                    choice('Unidad', row.unit, [
                      (id: 'hora', label: 'Por hora'),
                      (id: 'servicio', label: 'Por servicio'),
                    ], (value) => setState(() => row.unit = value)),
                    choice('Modalidad', row.modality, [
                      (id: 'presencial', label: 'Presencial'),
                      (id: 'remoto', label: 'Remoto'),
                      (id: 'ambos', label: 'Ambas'),
                    ], (value) => setState(() => row.modality = value)),
                  ], () => setState(() => offers.remove(row))),
                ),
                TextButton(
                  onPressed: busy || offers.length >= 20 || services.isEmpty
                      ? null
                      : () => setState(
                          () => offers.add(
                            _Offer(
                              services.first.id,
                              '100.00',
                              'hora',
                              'presencial',
                            ),
                          ),
                        ),
                  child: const Text('Añadir servicio'),
                ),
                const Text(
                  'Cobertura municipal',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
                ),
                ...coverage.map(
                  (row) => group(row, [
                    choice(
                      'Municipio',
                      row.code,
                      municipalities,
                      (value) => setState(() => row.code = value),
                    ),
                    field(
                      'Traslado Q',
                      row.fee,
                      (value) => row.fee = value,
                      numeric: true,
                    ),
                  ], () => setState(() => coverage.remove(row))),
                ),
                TextButton(
                  onPressed: busy || coverage.length >= 50
                      ? null
                      : () => setState(
                          () => coverage.add(_Coverage(base, '0.00')),
                        ),
                  child: const Text('Añadir municipio'),
                ),
                const Text(
                  'Horarios en Guatemala',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
                ),
                ...hours.map(
                  (row) => group(row, [
                    choice(
                      'Día',
                      row.weekday.toString(),
                      [
                            'Lunes',
                            'Martes',
                            'Miércoles',
                            'Jueves',
                            'Viernes',
                            'Sábado',
                            'Domingo',
                          ].indexed
                          .map(
                            (item) =>
                                (id: (item.$1 + 1).toString(), label: item.$2),
                          )
                          .toList(),
                      (value) => setState(() => row.weekday = int.parse(value)),
                    ),
                    field(
                      'Desde HH:mm',
                      row.start,
                      (value) => row.start = value,
                    ),
                    field('Hasta HH:mm', row.end, (value) => row.end = value),
                  ], () => setState(() => hours.remove(row))),
                ),
                TextButton(
                  onPressed: busy || hours.length >= 14
                      ? null
                      : () => setState(
                          () => hours.add(_Hours(1, '08:00', '17:00')),
                        ),
                  child: const Text('Añadir horario'),
                ),
                FilledButton(
                  onPressed: busy ? null : save,
                  child: const Text('Guardar perfil'),
                ),
                if (saved) ...[
                  const SizedBox(height: 16),
                  const Text(
                    'Portafolio privado',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
                  ),
                  const Text(
                    'Hasta seis imágenes ficticias JPEG, PNG o WebP de hasta 2 MiB.',
                  ),
                  ...photos.map(
                    (photo) => Card(
                      child: Padding(
                        padding: const EdgeInsets.all(8),
                        child: Column(
                          children: [
                            FutureBuilder<Uint8List?>(
                              future: photoBytes[photo.id],
                              builder: (context, snapshot) {
                                if (snapshot.hasData) {
                                  return Image.memory(
                                    snapshot.data!,
                                    height: 160,
                                    fit: BoxFit.contain,
                                    semanticLabel:
                                        'Imagen del portafolio privado',
                                  );
                                }
                                return Text(
                                  snapshot.connectionState ==
                                          ConnectionState.done
                                      ? 'Imagen no disponible'
                                      : 'Cargando imagen…',
                                );
                              },
                            ),
                            TextButton(
                              onPressed: busy
                                  ? null
                                  : () => removePhoto(photo.id),
                              child: const Text('Retirar imagen'),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: busy || photos.length >= 6 ? null : upload,
                    child: const Text('Seleccionar imagen'),
                  ),
                  TextButton(
                    onPressed: busy
                        ? null
                        : () async {
                            try {
                              await refreshPhotos();
                            } catch (_) {
                              if (mounted) {
                                setState(
                                  () => message = 'Portafolio no disponible.',
                                );
                              }
                            }
                          },
                    child: const Text('Actualizar imágenes'),
                  ),
                ],
              ],
            ],
          ),
        ),
      ),
    ),
  );
}
