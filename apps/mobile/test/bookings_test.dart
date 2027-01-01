import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:siryaxis/bookings.dart';
import 'package:siryaxis/local_api.dart';

class AgendaApi extends LocalApi {
  final visit = <String, dynamic>{
    'id': 'qa',
    'service': 'Plomería',
    'provider': 'Perfil QA',
    'role': 'cliente',
    'status': 'en_curso',
    'scheduledAt': '2026-12-22T17:00:00Z',
    'total': 10000,
    'pending': 12345,
    'originalTotal': 10000,
    'version': 3,
    'conditions': 'Prueba',
    'history': [],
  };
  Map<String, dynamic>? submitted;
  @override
  Future<List<Map<String, dynamic>>> bookings() async => [visit];
  @override
  Future<Map<String, dynamic>> booking(String id) async => Map.of(visit);
  @override
  Future<Map<String, dynamic>> bookingAction(
    String path, [
    Map<String, dynamic>? body,
  ]) async {
    submitted = body;
    visit['total'] = body!['total'];
    visit['pending'] = null;
    visit['version'] = 4;
    return {'id': 'qa'};
  }
}

void main() {
  testWidgets(
    'El titular confirma el importe mostrado y la versión de su visita',
    (tester) async {
      final api = AgendaApi();
      await tester.pumpWidget(MaterialApp(home: BookingsScreen(api: api)));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Plomería · Perfil QA'));
      await tester.pumpAndSettle();
      expect(find.text('Proponer nuevo precio'), findsNothing);
      await tester.tap(find.text('Aprobar Q123.45'));
      await tester.pumpAndSettle();
      expect(api.submitted, {
        'action': 'aprobar',
        'version': 3,
        'total': 12345,
      });
      expect(find.text('en_curso · Q123.45'), findsOneWidget);
    },
  );
}
