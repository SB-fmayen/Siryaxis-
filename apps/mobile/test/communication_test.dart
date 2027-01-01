import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:siryaxis/communication.dart';
import 'package:siryaxis/local_api.dart';

class ChatApi extends LocalApi {
  final keys = <String>[];
  bool blocked = false, reported = false;
  @override
  Future<Map<String, dynamic>> communication(
    String? bookingId, {
    String? before,
  }) async => {
    'messages': [
      if (keys.isNotEmpty)
        {'text': 'Visita ficticia', 'mine': true, 'at': '2030-01-01T15:00:00Z'},
    ],
    'blocked': blocked,
    'before': null,
    'reports': [
      if (reported) {'id': 'QA', 'reason': 'seguridad'},
    ],
  };
  @override
  Future<void> postCommunication(
    String id,
    String action,
    Map<String, dynamic> body,
  ) async {
    if (action == 'messages') {
      keys.add(body['operationId'] as String);
      if (keys.length == 1) throw StateError('Conexión interrumpida');
    }
    if (action == 'reports') reported = true;
  }
}

void main() {
  testWidgets(
    'Reintenta el envío con la misma clave y conserva reportes con bloqueo',
    (tester) async {
      final api = ChatApi();
      await tester.pumpWidget(
        MaterialApp(
          home: CommunicationScreen(api: api, bookingId: 'visita'),
        ),
      );
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'Visita ficticia');
      await tester.tap(find.text('Enviar mensaje'));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Actualizar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enviar mensaje'));
      await tester.pumpAndSettle();
      expect(api.keys.length, 2);
      expect(api.keys.first, api.keys.last);
      api.blocked = true;
      await tester.tap(find.byTooltip('Actualizar'));
      await tester.pumpAndSettle();
      expect(find.text('Enviar mensaje'), findsNothing);
      expect(find.text('Visita ficticia'), findsOneWidget);
      await tester.tap(find.text('Registrar reporte privado'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Reporte recibido'), findsOneWidget);
    },
  );
}
