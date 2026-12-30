import 'dart:math';

import 'package:material_ui/material_ui.dart';

import 'local_api.dart';

class VerificationScreen extends StatefulWidget {
  const VerificationScreen({super.key, required this.api});
  final LocalApi api;
  @override
  State<VerificationScreen> createState() => _VerificationScreenState();
}

class _VerificationScreenState extends State<VerificationScreen> {
  Verification? current;
  List<Appeal> appeals = [];
  String? next;
  bool consent = false, busy = false, loaded = false;
  String? error;
  String? requestId;
  static const labels = {
    'pendiente': 'Pendiente',
    'en_revision': 'En revisión',
    'aprobado': 'Aprobado',
    'rechazado': 'Rechazado',
    'revocado': 'Revocado',
    'expirado': 'Expirado',
    'inicio_revision': 'Revisión iniciada',
    'evidencia_demo_conforme': 'Ficha conforme',
    'evidencia_demo_incompleta': 'Ficha incompleta',
    'evidencia_demo_inconsistente': 'Ficha inconsistente',
    'revision_posterior_inconsistente': 'Inconsistencia en revisión posterior',
  };
  String newRequestId() {
    final random = Random.secure();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replaceAllMapped(
      RegExp('[xy]'),
      (m) => (m[0] == 'x' ? random.nextInt(16) : 8 + random.nextInt(4))
          .toRadixString(16),
    );
  }

  @override
  void initState() {
    super.initState();
    refresh();
  }

  Future<void> refresh({
    bool submit = false,
    String? appeal,
    bool more = false,
  }) async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      if (appeal != null) await widget.api.openAppeal(appeal);
      if (submit) {
        await widget.api.submitVerification(requestId ??= newRequestId());
        requestId = null;
        consent = false;
      }
      final result = await widget.api.verification();
      final page = await widget.api.appeals(after: more ? next : null);
      if (mounted) {
        setState(() {
          current = result;
          appeals = more ? [...appeals, ...page.items] : page.items;
          next = page.next;
          loaded = true;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(
          () => error = e is StateError
              ? e.message
              : 'Revisá la conexión con el piloto.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final item = current;
    final canSubmit =
        loaded &&
        (item == null ||
            ['rechazado', 'revocado', 'expirado'].contains(item.status));
    return Scaffold(
      appBar: AppBar(title: const Text('Mi verificación')),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          if (busy) const LinearProgressIndicator(),
          if (error != null) Semantics(liveRegion: true, child: Text(error!)),
          if (loaded)
            Text(
              item == null
                  ? 'Aún no has enviado una ficha.'
                  : labels[item.status] ?? item.status,
            ),
          if (item?.reason != null) Text(labels[item!.reason] ?? item.reason!),
          if (item?.expiresAt != null) Text('Vence el ${item!.expiresAt}'),
          if (appeals.isNotEmpty) const Text('Mis apelaciones'),
          for (final appeal in appeals) ...[
            Text('Expediente ${appeal.caseId}'),
            Text(
              '${labels[appeal.adverse]} · ${labels[appeal.reason] ?? appeal.reason}',
            ),
            Text(switch (appeal.state) {
              'disponible' => 'Podés apelar hasta ${appeal.deadline}',
              'plazo_cerrado' => 'Plazo cerrado',
              'abierta' => 'Apelación presentada',
              'en_revision' => 'Apelación en revisión',
              'confirmada' => 'Decisión confirmada',
              'rectificada' => 'Decisión rectificada',
              _ => appeal.state,
            }),
            if (appeal.resolutionReason != null)
              Text(labels[appeal.resolutionReason] ?? appeal.resolutionReason!),
            if (appeal.state == 'disponible')
              OutlinedButton(
                onPressed: busy ? null : () => refresh(appeal: appeal.id),
                child: const Text('Solicitar segunda revisión'),
              ),
          ],
          if (next != null)
            TextButton(
              onPressed: busy ? null : () => refresh(more: true),
              child: const Text('Ver más apelaciones'),
            ),
          if (canSubmit) ...[
            const Text(
              'El piloto adjunta una ficha sintética. Se requieren un perfil guardado y contactos verificados de prueba.',
            ),
            CheckboxListTile(
              title: const Text(
                'Autorizo la revisión de mi ficha sintética (verificacion-demo-v1).',
              ),
              value: consent,
              onChanged: busy
                  ? null
                  : (v) => setState(() => consent = v ?? false),
            ),
            FilledButton(
              onPressed: consent && !busy ? () => refresh(submit: true) : null,
              child: const Text('Enviar ficha sintética'),
            ),
          ],
          TextButton(
            onPressed: busy ? null : () => refresh(),
            child: const Text('Actualizar'),
          ),
        ],
      ),
    );
  }
}
