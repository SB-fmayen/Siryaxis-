import 'package:material_ui/material_ui.dart';

import 'local_api.dart';

const quoteAmounts = {
  'labor': 'Mano de obra',
  'materials': 'Materiales',
  'travel': 'Traslado',
  'taxes': 'Impuestos',
};

int? parsePrice(String raw, {int max = 10000000}) {
  final parts = RegExp(r'^(0|[1-9][0-9]{0,5})(?:[.,]([0-9]{1,2}))?$')
      .firstMatch(raw.trim());
  if (parts == null) return null;
  final value =
      int.parse(parts[1]!) * 100 + int.parse((parts[2] ?? '').padRight(2, '0'));
  return value > max ? null : value;
}

String quetzales(int value) =>
    'Q${value ~/ 100}.${(value % 100).toString().padLeft(2, '0')}';
const offsetGt = Duration(hours: 6);
String quoteDate(String utc) =>
    DateTime.parse(utc)
        .toUtc()
        .subtract(offsetGt)
        .toIso8601String()
        .substring(0, 16)
        .replaceFirst('T', ' ');

class QuoteCard extends StatelessWidget {
  const QuoteCard({super.key, required this.item, this.withdraw});
  final Map<String, dynamic> item;
  final VoidCallback? withdraw;
  @override
  Widget build(BuildContext context) {
    final expired =
        item['status'] == 'vigente' &&
        !DateTime.parse(item['expiresAt'] as String).isAfter(DateTime.now());
    final state = expired
        ? 'vencida'
        : (item['status'] as String).replaceAll('_', ' ');
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              withdraw == null
                  ? item['provider'] as String
                  : "${item['service']} · ${item['municipality']}",
              style: Theme.of(context).textTheme.titleMedium,
            ),
            if (withdraw != null)
              Text(
                "Servicio: ${quoteDate(item['scheduledAt'] as String)} · Guatemala",
              ),
            Text(
              "${quetzales(item['total'] as int)} GTQ · $state",
              style: Theme.of(context).textTheme.titleLarge,
            ),
            for (final field in quoteAmounts.entries)
              Text('${field.value}: ${quetzales(item[field.key] as int)}'),
            Text(
              "Vence: ${quoteDate(item['expiresAt'] as String)} · Guatemala",
            ),
            Text(item['conditions'] as String),
            if (withdraw != null &&
                !['aceptada', 'cerrada', 'retirada'].contains(state))
              TextButton(
                onPressed: withdraw,
                child: const Text("Retirar cotización"),
              ),
          ],
        ),
      ),
    );
  }
}

class QuoteEditor extends StatefulWidget {
  const QuoteEditor({super.key, required this.api, required this.job});
  final LocalApi api;
  final Map<String, dynamic> job;
  @override
  State<QuoteEditor> createState() => _QuoteEditorState();
}

class _QuoteEditorState extends State<QuoteEditor> {
  final inputs = {
    for (final k in quoteAmounts.keys)
      k: TextEditingController(text: k == 'labor' ? '' : '0.00'),
  };
  final terms = TextEditingController();
  final operation = newRequestId();
  late final deadline = DateTime.parse(widget.job['scheduledAt'] as String)
      .toUtc();
  late DateTime expiry = deadline;
  bool busy = false;
  String? error;
  @override
  void dispose() {
    for (final c in inputs.values) {
      c.dispose();
    }
    terms.dispose();
    super.dispose();
  }

  Future<void> selectExpiry() async {
    final now = DateTime.now().toUtc().subtract(offsetGt);
    final end = deadline.subtract(offsetGt);
    final initial = expiry.subtract(offsetGt);
    if (!deadline.isAfter(DateTime.now())) {
      setState(() => error = 'El servicio ya venció.');
      return;
    }
    final day = await showDatePicker(
      context: context,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: DateTime(end.year, end.month, end.day),
      initialDate: initial.isBefore(now) ? now : initial,
    );
    if (!mounted || day == null) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: initial.hour, minute: initial.minute),
    );
    if (!mounted || time == null) return;
    setState(
      () => expiry = DateTime.utc(
        day.year,
        day.month,
        day.day,
        time.hour,
        time.minute,
      ).add(offsetGt),
    );
  }

  Future<void> submit() async {
    if (busy) return;
    final prices = inputs.map((key, c) => MapEntry(key, parsePrice(c.text)));
    if (prices.containsValue(null) ||
        prices['labor'] == 0 ||
        terms.text.trim().length < 5 ||
        expiry.isAfter(deadline) ||
        !expiry.isAfter(DateTime.now())) {
      setState(
        () => error = 'Revisá la mano de obra positiva, montos con dos decimales como máximo, condiciones y vigencia futura hasta el servicio.',
      );
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.api.sendQuote(widget.job['id'] as String, {
        ...prices,
        'operationId': operation,
        'currency': 'GTQ',
        'conditions': terms.text.trim(),
        'expiresAt': expiry.toIso8601String(),
      });
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) {
        setState(() {
          busy = false;
          error = e is StateError
              ? e.message
              : 'Actualizá las cotizaciones enviadas para confirmar.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final prices = inputs.values.map((c) => parsePrice(c.text));
    return Scaffold(
      appBar: AppBar(title: const Text('Cotizar en GTQ')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text("${widget.job['service']} · ${widget.job['municipality']}"),
          Text(
            'Servicio: ${quoteDate(deadline.toIso8601String())} · Guatemala',
          ),
          const Text(
            'Una cotización por solicitud. Solo datos e importes de prueba.',
          ),
          for (final field in quoteAmounts.entries)
            TextField(
              controller: inputs[field.key],
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              enabled: !busy,
              maxLength: 9,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                labelText: field.value,
                prefixText: 'Q ',
              ),
            ),
          Text(
            prices.contains(null)
                ? 'Revisá los importes'
                : 'Total estimado: ${quetzales(prices.cast<int>().fold<int>(0, (a, b) => a + b))} GTQ',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          OutlinedButton(
            onPressed: busy ? null : selectExpiry,
            child: Text(
              'Vence en Guatemala: ${quoteDate(expiry.toIso8601String())}',
            ),
          ),
          TextField(
            controller: terms,
            enabled: !busy,
            maxLength: 400,
            maxLines: 3,
            decoration: const InputDecoration(
              labelText: 'Condiciones sin contacto ni dirección',
            ),
          ),
          if (error != null) Semantics(liveRegion: true, child: Text(error!)),
          FilledButton(
            onPressed: busy ? null : submit,
            child: const Text('Enviar cotización de prueba'),
          ),
        ],
      ),
    );
  }
}
