import 'package:material_ui/material_ui.dart';

import 'local_api.dart';
import 'quotes.dart';

class CommunicationScreen extends StatefulWidget {
  const CommunicationScreen({super.key, required this.api, this.bookingId});
  final LocalApi api;
  final String? bookingId;
  @override
  State<CommunicationScreen> createState() => _CommunicationState();
}

class _CommunicationState extends State<CommunicationScreen> {
  final draft = TextEditingController();
  List<Map<String, dynamic>> rows = [], reports = [];
  String? before, notice, lastText;
  String keyForSend = newRequestId(), reason = 'seguridad';
  bool busy = false, blocked = false, loaded = false;
  bool get chat => widget.bookingId != null;
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    draft.dispose();
    super.dispose();
  }

  Future<void> load({
    bool older = false,
    Future<void> Function()? action,
  }) async {
    if (busy) return;
    setState(() {
      busy = true;
      notice = null;
    });
    try {
      if (action != null) await action();
      if (!mounted) return;
      final result = await widget.api.communication(
        widget.bookingId,
        before: older ? before : null,
      );
      if (!mounted) return;
      final batch = (result[chat ? 'messages' : 'notices'] as List)
          .cast<Map<String, dynamic>>();
      setState(() {
        rows = older
            ? (chat ? [...batch, ...rows] : [...rows, ...batch])
            : batch;
        before = result['before'] as String?;
        if (chat) {
          blocked = result['blocked'] as bool;
          reports = (result['reports'] as List).cast<Map<String, dynamic>>();
        }
        loaded = true;
      });
    } catch (error) {
      if (mounted) {
        setState(() {
          rows = [];
          reports = [];
          before = null;
          loaded = false;
          notice = error is StateError
              ? error.message
              : 'Revisá la conexión y actualizá para reintentar.';
        });
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> send() async {
    final text = draft.text.trim();
    if (text.isEmpty) return;
    if (lastText != text) {
      keyForSend = newRequestId();
      lastText = text;
    }
    await widget.api.postCommunication(widget.bookingId!, 'messages', {
      'text': text,
      'operationId': keyForSend,
    });
    if (mounted) {
      draft.clear();
      lastText = null;
    }
  }

  Future<void> block() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text(
          '¿Bloquear los mensajes con esta cuenta en todas sus visitas?',
        ),
        content: const Text(
          'Ambos conservarán el historial y podrán reportar a soporte.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Volver'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Bloquear'),
          ),
        ],
      ),
    );
    if (ok == true && mounted) {
      await load(
        action: () async {
          await widget.api.postCommunication(widget.bookingId!, 'block', {});
          if (mounted) draft.clear();
        },
      );
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(chat ? 'Chat de la visita' : 'Mis avisos'),
      actions: [
        IconButton(
          tooltip: 'Actualizar',
          icon: const Icon(Icons.refresh),
          onPressed: busy ? null : () => load(),
        ),
      ],
    ),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (busy) const LinearProgressIndicator(),
          if (notice != null) Text(notice!),
          if (loaded) ...[
            if (chat && before != null)
              TextButton(
                onPressed: busy ? null : () => load(older: true),
                child: const Text('Ver anteriores'),
              ),
            if (rows.isEmpty)
              Text(
                chat ? 'Todavía no hay mensajes.' : 'Todavía no tenés avisos.',
              ),
            for (final row in rows)
              if (chat)
                ListTile(
                  title: Text(row['text'] as String),
                  subtitle: Text(
                    "${row['mine'] == true ? 'Vos' : 'Otra parte'} · ${quoteDate(row['at'] as String)}",
                  ),
                )
              else
                ListTile(
                  title: const Text('Mensaje de una visita'),
                  subtitle: Text(quoteDate(row['at'] as String)),
                  onTap: () => Navigator.push<void>(
                    context,
                    MaterialPageRoute(
                      builder: (_) => CommunicationScreen(
                        api: widget.api,
                        bookingId: row['bookingId'] as String,
                      ),
                    ),
                  ),
                ),
            if (!chat && before != null)
              TextButton(
                onPressed: busy ? null : () => load(older: true),
                child: const Text('Ver anteriores'),
              ),
            if (chat) ...[
              if (blocked)
                const Text(
                  'Mensajes bloqueados entre ambas cuentas. Podés consultar el historial y reportar a soporte.',
                )
              else ...[
                TextField(
                  controller: draft,
                  enabled: !busy,
                  maxLength: 500,
                  decoration: const InputDecoration(
                    labelText: 'Mensaje de prueba',
                    helperText: 'Omití direcciones, contacto y códigos.',
                  ),
                ),
                FilledButton(
                  onPressed: busy ? null : () => load(action: send),
                  child: const Text('Enviar mensaje'),
                ),
                TextButton(
                  onPressed: busy ? null : block,
                  child: const Text('Bloquear mensajes entre ambas cuentas'),
                ),
              ],
              DropdownButtonFormField<String>(
                initialValue: reason,
                decoration: const InputDecoration(
                  labelText: 'Motivo del reporte',
                ),
                items: [
                  for (final r in ['seguridad', 'acoso', 'fraude', 'otro'])
                    DropdownMenuItem(value: r, child: Text(r)),
                ],
                onChanged: busy
                    ? null
                    : (v) {
                        if (v != null) setState(() => reason = v);
                      },
              ),
              OutlinedButton(
                onPressed: busy
                    ? null
                    : () => load(
                        action: () => widget.api.postCommunication(
                          widget.bookingId!,
                          'reports',
                          {'reason': reason},
                        ),
                      ),
                child: const Text('Registrar reporte privado'),
              ),
              for (final r in reports)
                Text("Reporte recibido · ${r['reason']} · ${r['id']}"),
            ],
          ],
        ],
      ),
    ),
  );
}
