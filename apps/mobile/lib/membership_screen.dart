import 'package:material_ui/material_ui.dart';

import 'local_api.dart';

class MembershipScreen extends StatefulWidget {
  const MembershipScreen({super.key, required this.api});
  final LocalApi api;
  @override
  State<MembershipScreen> createState() => _MembershipScreenState();
}

class _MembershipScreenState extends State<MembershipScreen> {
  Map<String, dynamic>? data;
  String? error;
  bool busy = false;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load([String? action]) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final result = await widget.api.membership(
        action: action,
        version: data?['version'] as String?,
      );
      if (mounted) {
        setState(() => data = result);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          data = null;
          error = e is StateError
              ? e.message
              : 'Revisá tu conexión y actualizá.';
        });
      }
    } finally {
      if (mounted) {
        setState(() => busy = false);
      }
    }
  }

  String localDate(String utc) =>
      DateTime.parse(utc)
          .toUtc()
          .subtract(const Duration(hours: 6))
          .toIso8601String()
          .substring(0, 19)
          .replaceFirst('T', ' ');
  @override
  Widget build(BuildContext context) {
    final row = data;
    return Scaffold(
      appBar: AppBar(title: const Text('Mi membresía')),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          const Text(
            'Simulador local · Q50 por mes. Sin cobros reales ni renovación automática.',
          ),
          if (busy) const LinearProgressIndicator(),
          if (error != null) Text(error!),
          if (row != null) ...[
            Text('Membresía ${row['status']}'),
            if (row['endsAt'] != null)
              Text(
                'Guatemala · ${localDate(row['startsAt'] as String)} — ${localDate(row['endsAt'] as String)}',
              ),
            Text(row['notice'] as String),
            Text(
              row['eligible'] == true
                  ? 'Cumplís los requisitos para recibir nuevas solicitudes.'
                  : 'Revisá la vigencia, la verificación y los servicios habilitados con cobertura.',
            ),
            FilledButton(
              onPressed: busy ? null : () => load('mes'),
              child: Text(
                ['activa', 'cancelada'].contains(row['status'])
                    ? 'Simular renovación por Q50'
                    : 'Simular un mes por Q50',
              ),
            ),
            if (row['status'] == 'activa')
              OutlinedButton(
                onPressed: busy ? null : () => load('cancelar'),
                child: const Text('Cancelar al finalizar el período'),
              ),
          ],
          TextButton(
            onPressed: busy ? null : () => load(),
            child: const Text('Actualizar'),
          ),
        ],
      ),
    );
  }
}
