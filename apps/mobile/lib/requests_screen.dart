import 'package:file_selector/file_selector.dart';
import 'package:material_ui/material_ui.dart';

import 'local_api.dart';
import 'quotes.dart';
import 'bookings.dart';

class RequestsScreen extends StatefulWidget {
  const RequestsScreen({
    super.key,
    required this.api,
    required this.catalog,
    required this.code,
    required this.category,
    required this.offers,
  });
  final LocalApi api;
  final Catalog catalog;
  final String code, category;
  final bool offers;
  @override
  State<RequestsScreen> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends State<RequestsScreen> {
  final description = TextEditingController();
  final address = TextEditingController();
  final number = TextEditingController();
  final code = TextEditingController();
  late String place = widget.code;
  late final services = [
    for (final c in widget.catalog.categories.where((c) => c.active))
      for (final s in c.services.where((s) => s.active))
        (id: s.id, label: '${c.name} · ${s.name}', slug: c.slug),
  ];
  late String? service =
      services.where((s) => s.slug == widget.category).firstOrNull?.id ??
      services.firstOrNull?.id;
  DateTime? schedule;
  String? challenge, notice;
  var busy = false;
  List<Map<String, dynamic>> rows = [];
  List<Map<String, dynamic>> submitted = [];
  String requestId = newRequestId();
  final apiOffset = const Duration(hours: 6);

  @override
  void initState() {
    super.initState();
    refresh();
  }

  @override
  void dispose() {
    for (final field in [description, address, number, code]) {
      field.dispose();
    }
    super.dispose();
  }

  Future<void> refresh([Future<void> Function()? action]) async {
    if (busy) return;
    setState(() {
      busy = true;
      notice = null;
    });
    try {
      if (action != null) await action();
      if (!mounted) return;
      final data = await widget.api.requests(offers: widget.offers);
      final sent = widget.offers
          ? await widget.api.quotes()
          : <Map<String, dynamic>>[];
      if (mounted) {
        setState(() {
          rows = data;
          submitted = sent;
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() {
          rows = [];
          submitted = [];
          notice = error is StateError ? error.message : 'No pudimos completar la acción. Actualizá para verificar el estado.';
        });
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  String gt(DateTime date) => date
      .toUtc()
      .subtract(apiOffset)
      .toIso8601String()
      .substring(0, 16)
      .replaceFirst('T', ' ');
  Future<void> selectSchedule() async {
    final now = DateTime.now().toUtc().subtract(apiOffset);
    final day = await showDatePicker(
      context: context,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: now.add(const Duration(days: 180)),
    );
    if (day == null || !mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: const TimeOfDay(hour: 9, minute: 0),
    );
    if (time == null || !mounted) return;
    setState(
      () => schedule = DateTime.utc(
        day.year,
        day.month,
        day.day,
        time.hour,
        time.minute,
      ).add(apiOffset),
    );
  }

  Future<void> save() async {
    if (service == null ||
        schedule == null ||
        !schedule!.isAfter(DateTime.now()) ||
        description.text.trim().length < 8 ||
        address.text.trim().length < 5) {
      throw StateError(
        'Completá la descripción, la dirección de prueba y una fecha futura.',
      );
    }
    await widget.api.createRequest({
      'requestId': requestId,
      'municipalityCode': place,
      'serviceId': service,
      'scheduledAt': schedule!.toIso8601String(),
      'description': description.text.trim(),
      'address': address.text.trim(),
    });
    if (!mounted) return;
    requestId = newRequestId();
    description.clear();
    address.clear();
    schedule = null;
  }

  Future<void> upload(String id) async {
    final file = await openFile(
      acceptedTypeGroups: [
        const XTypeGroup(
          label: 'Imágenes de prueba',
          extensions: ['jpg', 'jpeg', 'png', 'webp'],
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        ),
      ],
    );
    if (file == null || !mounted) return;
    final mime = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'webp': 'image/webp',
    }[file.name.split('.').last.toLowerCase()];
    if (mime == null || await file.length() > 2097152) {
      throw StateError('Usá JPEG, PNG o WebP de hasta 2 MiB.');
    }
    await widget.api.uploadRequestPhoto(id, await file.readAsBytes(), mime);
  }

  Future<void> view(String id, String photo) async {
    final bytes = await widget.api.requestPhoto(id, photo);
    if (!mounted) return;
    final image = MemoryImage(bytes);
    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Foto privada'),
          content: Image(image: image),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cerrar'),
            ),
          ],
        ),
      );
    } finally {
      await image.evict();
    }
  }

  Future<void> compare(String id) async {
    final items = await widget.api.quotes(requestId: id);
    if (!mounted) return;
    final selected = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: FractionallySizedBox(
          heightFactor: 0.8,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text(
                'Comparar cotizaciones',
                style: Theme.of(ctx).textTheme.titleLarge,
              ),
              const Text('Vigentes primero, por total ascendente en GTQ.'),
              if (items.isEmpty) const Text('Aún no recibiste cotizaciones.'),
              for (final item in items) ...[
                QuoteCard(item: item),
                if (item['comparable'] == true)
                  OutlinedButton(
                    onPressed: () => Navigator.pop(ctx, item['id'] as String),
                    child: Text("Elegir a ${item['provider']}"),
                  ),
              ],
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Cerrar'),
              ),
            ],
          ),
        ),
      ),
    );
    if (selected == null || !mounted) return;
    final q = items.firstWhere((item) => item['id'] == selected);
    final agreed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Confirmar contratación'),
        content: Text(
          "¿Contratar a ${q['provider']} por ${quetzales(q['total'] as int)} simulados? Las demás ofertas se cerrarán.",
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Volver'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Contratar'),
          ),
        ],
      ),
    );
    if (agreed == true) {
      await widget.api.bookingAction('quotes/$selected/accept');
    }
  }

  Future<void> quote(Map<String, dynamic> row) async {
    final sent = await Navigator.push<bool>(
      context,
      MaterialPageRoute(
        builder: (_) => QuoteEditor(api: widget.api, job: row),
      ),
    );
    if (mounted && sent == true) await refresh();
  }

  Widget card(Map<String, dynamic> row) {
    final id = row['id'] as String;
    final draft = row['status'] == 'borrador';
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${row['service']} · ${row['municipality']}',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            Text(
              '${gt(DateTime.parse(row['scheduledAt'] as String))} · Guatemala',
            ),
            Text(row['description'] as String),
            if (widget.offers)
              if (submitted.any((q) => q['requestId'] == id))
                const Text('Ya enviaste una cotización.')
              else
                FilledButton(
                  onPressed: () => quote(row),
                  child: const Text('Cotizar en GTQ'),
                ),
            if (!widget.offers) ...[
              if (['publicada', 'asignada'].contains(row['status']))
                OutlinedButton(
                  onPressed: () => refresh(() => compare(id)),
                  child: const Text('Comparar cotizaciones'),
                ),
              Text('Estado: ${row['status']}'),
              Text('Dirección privada: ${row['address']}'),
              for (final photo in (row['photos'] as List).cast<String>())
                Wrap(
                  children: [
                    TextButton(
                      onPressed: () => refresh(() => view(id, photo)),
                      child: const Text('Ver foto privada'),
                    ),
                    if (draft)
                      TextButton(
                        onPressed: () => refresh(
                          () => widget.api.deleteRequestPhoto(id, photo),
                        ),
                        child: const Text('Quitar foto'),
                      ),
                  ],
                ),
              if (draft) ...[
                if ((row['photos'] as List).length < 3)
                  OutlinedButton(
                    onPressed: () => refresh(() => upload(id)),
                    child: const Text('Agregar foto privada'),
                  ),
                FilledButton(
                  onPressed: () =>
                      refresh(() => widget.api.changeRequest(id, 'publish')),
                  child: const Text('Publicar solicitud'),
                ),
              ],
              if (['publicada', 'borrador'].contains(row['status']))
                TextButton(
                  onPressed: () =>
                      refresh(() => widget.api.changeRequest(id, 'cancel')),
                  child: const Text('Cancelar solicitud'),
                ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(widget.offers ? 'Oportunidades' : 'Mis solicitudes'),
      actions: [
        IconButton(
          onPressed: busy ? null : () => refresh(),
          tooltip: 'Actualizar',
          icon: const Icon(Icons.refresh),
        ),
      ],
    ),
    body: SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(18),
        child: AbsorbPointer(
          absorbing: busy,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              OutlinedButton.icon(
                icon: const Icon(Icons.calendar_today),
                label: const Text('Mi agenda de visitas'),
                onPressed: () => Navigator.push<void>(
                  context,
                  MaterialPageRoute(
                    builder: (_) => BookingsScreen(api: widget.api),
                  ),
                ),
              ),
              if (busy) const LinearProgressIndicator(),
              if (notice != null)
                Semantics(liveRegion: true, child: Text(notice!)),
              if (widget.offers)
                const Text(
                  'Trabajos vigentes para tus servicios y municipios de cobertura.',
                )
              else ...[
                const Text(
                  'Usá datos ficticios. Al publicar compartís servicio, municipio, horario y descripción. El proveedor contratado verá la dirección durante la visita programada o en curso. Las fotos son solo tuyas. Máximo 10 solicitudes en 24 horas y hasta 180 días de anticipación.',
                ),
                ExpansionTile(
                  title: const Text('Nueva solicitud'),
                  children: [
                    DropdownButtonFormField<String>(
                      initialValue: service,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Servicio'),
                      items: services
                          .map(
                            (s) => DropdownMenuItem(
                              value: s.id,
                              child: Text(
                                s.label,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (value) => service = value,
                    ),
                    DropdownButtonFormField<String>(
                      initialValue: place,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Municipio'),
                      items: widget.catalog.municipalities
                          .map(
                            (m) => DropdownMenuItem(
                              value: m.code,
                              child: Text(
                                '${m.name} · ${m.code}',
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (value) {
                        if (value != null) place = value;
                      },
                    ),
                    OutlinedButton(
                      onPressed: selectSchedule,
                      child: Text(
                        schedule == null
                            ? 'Elegir fecha y hora de Guatemala'
                            : gt(schedule!),
                      ),
                    ),
                    TextField(
                      controller: description,
                      maxLines: 3,
                      maxLength: 600,
                      decoration: const InputDecoration(
                        labelText: 'Descripción sin dirección ni contacto',
                      ),
                    ),
                    TextField(
                      controller: address,
                      maxLength: 180,
                      autocorrect: false,
                      enableSuggestions: false,
                      decoration: const InputDecoration(
                        labelText: 'Dirección privada de prueba',
                      ),
                    ),
                    FilledButton(
                      onPressed: () => refresh(save),
                      child: const Text('Guardar borrador privado'),
                    ),
                  ],
                ),
                ExpansionTile(
                  title: const Text(
                    'Verificar teléfono de prueba para publicar',
                  ),
                  children: [
                    const Text(
                      'Usá un número ficticio +502. Consultá el código en Firebase Auth Emulator.',
                    ),
                    if (challenge == null) ...[
                      TextField(
                        controller: number,
                        keyboardType: TextInputType.phone,
                        decoration: const InputDecoration(
                          labelText: 'Teléfono de prueba +502',
                        ),
                      ),
                      TextButton(
                        onPressed: () => refresh(() async {
                          challenge = await widget.api.beginRequestPhone(
                            number.text.trim(),
                          );
                        }),
                        child: const Text('Generar código local'),
                      ),
                    ] else ...[
                      TextField(
                        controller: code,
                        obscureText: true,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Código del emulador',
                        ),
                      ),
                      TextButton(
                        onPressed: () => refresh(() async {
                          await widget.api.confirmRequestPhone(
                            challenge!,
                            code.text.trim(),
                          );
                          if (!mounted) return;
                          code.clear();
                          number.clear();
                          challenge = null;
                          ScaffoldMessenger.of(this.context).showSnackBar(
                            const SnackBar(
                              content: Text('Teléfono de prueba verificado'),
                            ),
                          );
                        }),
                        child: const Text('Confirmar código'),
                      ),
                      TextButton(
                        onPressed: () => setState(() {
                          challenge = null;
                          code.clear();
                        }),
                        child: const Text('Reiniciar verificación'),
                      ),
                    ],
                  ],
                ),
              ],
              if (!busy && notice == null && rows.isEmpty)
                Text(
                  widget.offers
                      ? 'No hay oportunidades disponibles para tu perfil.'
                      : 'Aún no tenés solicitudes',
                ),
              ...rows.map(card),
              if (widget.offers) ...[
                const SizedBox(height: 20),
                Text(
                  'Mis cotizaciones enviadas',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                if (submitted.isEmpty)
                  const Text('Todavía no enviaste cotizaciones.'),
                for (final item in submitted)
                  QuoteCard(
                    item: item,
                    withdraw: () => refresh(
                      () => widget.api.withdrawQuote(item['id'] as String),
                    ),
                  ),
              ],
            ],
          ),
        ),
      ),
    ),
  );
}
