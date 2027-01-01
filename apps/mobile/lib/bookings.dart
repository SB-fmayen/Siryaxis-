import 'package:material_ui/material_ui.dart';

import 'local_api.dart';
import 'communication.dart';
import 'quotes.dart';

class BookingsScreen extends StatefulWidget {
  const BookingsScreen({super.key, required this.api});
  final LocalApi api;
  @override
  State<BookingsScreen> createState() => _BookingsState();
}

class _BookingsState extends State<BookingsScreen> {
  List<Map<String, dynamic>> rows = [];
  Map<String, dynamic>? selected;
  String? notice;
  bool busy = false;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load({String? id, Future<void> Function()? change}) async {
    if (busy) return;
    setState(() {
      busy = true;
      notice = null;
      selected = null;
    });
    try {
      if (change != null) await change();
      if (!mounted) return;
      if (id == null) {
        rows = await widget.api.bookings();
      } else {
        selected = await widget.api.booking(id);
      }
    } catch (error) {
      rows = [];
      notice = error is StateError
          ? error.message
          : 'Revisá la conexión local.';
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<String?> input(String title, {bool pin = false}) async {
    var value = '';
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: TextField(
          autofocus: true,
          obscureText: pin,
          autocorrect: false,
          enableSuggestions: false,
          keyboardType: pin
              ? TextInputType.number
              : const TextInputType.numberWithOptions(decimal: true),
          onChanged: (text) => value = text,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Volver'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, value.trim()),
            child: const Text('Continuar'),
          ),
        ],
      ),
    );
  }

  Future<void> change(Map<String, dynamic> b, String action) async {
    final id = b['id'] as String;
    final body = <String, dynamic>{'action': action, 'version': b['version']};
    if (action == 'llegar') {
      final pin = await input('PIN de llegada', pin: true);
      if (pin == null) return;
      body['pin'] = pin;
    }
    if (action == 'proponer') {
      final amount = await input('Nuevo total en quetzales');
      if (amount == null || !mounted) return;
      final value = parsePrice(amount, max: 40000000);
      if (value == null || value == 0) {
        setState(
          () => notice = 'Ingresá un total válido con hasta dos decimales.',
        );
        return;
      }
      final reason = await showDialog<String>(
        context: context,
        builder: (ctx) => SimpleDialog(
          title: const Text('Motivo del ajuste'),
          children: [
            for (final label in ['alcance', 'materiales', 'traslado'])
              SimpleDialogOption(
                onPressed: () => Navigator.pop(ctx, label),
                child: Text(label),
              ),
          ],
        ),
      );
      if (reason == null) return;
      body.addAll({'total': value, 'reason': reason});
    }
    if (action == 'aprobar') body['total'] = b['pending'];
    if (!mounted) return;
    if (action == 'cancelar' || action == 'disputar') {
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
            action == 'cancelar'
                ? '¿Cancelar la visita?'
                : '¿Abrir una disputa?',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Volver'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Confirmar'),
            ),
          ],
        ),
      );
      if (ok != true) return;
    }
    if (!mounted) return;
    await load(
      id: id,
      change: () async {
        final result = await widget.api.bookingAction(
          'bookings/$id/transitions',
          body,
        );
        if (result['pin'] != null && mounted) {
          await showDialog<void>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('PIN de llegada'),
              content: Text(
                "Mostralo al proveedor al llegar: ${result['pin']}",
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: const Text('Cerrar'),
                ),
              ],
            ),
          );
        }
      },
    );
  }

  void openCommunication([String? id]) {
    Navigator.push<void>(
      context,
      MaterialPageRoute(
        builder: (_) => CommunicationScreen(api: widget.api, bookingId: id),
      ),
    );
  }

  List<Widget> detail(Map<String, dynamic> b) {
    final client = b['role'] == 'cliente', status = b['status'];
    final visit = ['programada', 'en_curso'].contains(status);
    Widget action(String key, String label) =>
        OutlinedButton(onPressed: () => change(b, key), child: Text(label));
    return [
      Text(
        "${b['service']} · ${b['provider']}",
        style: Theme.of(context).textTheme.titleLarge,
      ),
      Text("${quoteDate(b['scheduledAt'] as String)} · Guatemala"),
      Text("${b['status']} · ${quetzales(b['total'] as int)}"),
      Text(
        "Oferta original: ${quetzales(b['originalTotal'] as int)} · ${b['conditions']}",
      ),
      TextButton(
        onPressed: () => openCommunication(b['id'] as String),
        child: const Text('Abrir chat de la visita'),
      ),
      if (b['address'] != null) Text("Dirección de la visita: ${b['address']}"),
      if (b['pending'] != null)
        Text("Propuesta pendiente: ${quetzales(b['pending'] as int)}"),
      if (status == 'programada')
        client
            ? action('pin', 'Generar PIN de llegada')
            : action('llegar', 'Confirmar llegada con PIN'),
      if (visit && !client && b['pending'] == null)
        action('proponer', 'Proponer nuevo precio'),
      if (visit && client && b['pending'] != null) ...[
        action('aprobar', "Aprobar ${quetzales(b['pending'] as int)}"),
        action('rechazar', 'Rechazar precio propuesto'),
      ],
      if (!client && status == 'en_curso' && b['pending'] == null)
        action('terminar', 'Marcar trabajo terminado'),
      if (client && status == 'por_confirmar')
        action('confirmar', 'Confirmar finalización'),
      if (visit) action('cancelar', 'Cancelar visita'),
      if (visit || status == 'por_confirmar')
        action('disputar', 'Abrir disputa'),
      ExpansionTile(
        title: const Text('Historial de la visita'),
        children: [
          for (final e in b['history'] as List)
            ListTile(
              title: Text("${e['actor']} · ${e['action']}"),
              subtitle: Text(
                "${quoteDate(e['at'] as String)} · ${e['reason']} · ${quetzales(e['total'] as int)}",
              ),
            ),
        ],
      ),
      TextButton(
        onPressed: () => load(),
        child: const Text('Volver a la agenda'),
      ),
    ];
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('Mi agenda de visitas'),
      actions: [
        IconButton(
          tooltip: "Mis avisos",
          icon: const Icon(Icons.notifications),
          onPressed: () => openCommunication(),
        ),
        IconButton(
          tooltip: 'Actualizar',
          onPressed: busy ? null : () => load(id: selected?['id'] as String?),
          icon: const Icon(Icons.refresh),
        ),
      ],
    ),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (busy) const LinearProgressIndicator(),
          if (notice != null) Text(notice!),
          if (!busy && selected != null)
            ...detail(selected!)
          else if (!busy) ...[
            if (rows.isEmpty)
              const Text('Todavía no tenés visitas contratadas.'),
            for (final b in rows)
              ListTile(
                title: Text("${b['service']} · ${b['provider']}"),
                subtitle: Text(
                  "${quoteDate(b['scheduledAt'] as String)} · ${b['status']} · ${quetzales(b['total'] as int)}",
                ),
                onTap: () => load(id: b['id'] as String),
              ),
            TextButton(
              onPressed: () => load(
                change: () async {
                  await widget.api.requestBookingEmail();
                  notice = 'Abrí el enlace de verificación del emulador local y volvé a ingresar.';
                },
              ),
              child: const Text('Solicitar verificación de correo de prueba'),
            ),
          ],
        ],
      ),
    ),
  );
}
