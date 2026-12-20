import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:siryaxis/discovery.dart';
import 'package:siryaxis/main.dart';

void main() {
  test('cobertura, elegibilidad y búsqueda', () {
    expect(findProviders('Amatitlán', 'Todos', '').map((p) => p.id), [
      'volta',
      'agua',
      'roble',
    ]);
    expect(findProviders('Villa Nueva', 'Todos', '').map((p) => p.id), [
      'volta',
      'roble',
      'clara',
    ]);
    expect(
      findProviders('Amatitlán', 'Plomería', 'PLOMERIA').map((p) => p.id),
      ['agua'],
    );
    expect(findProviders('Amatitlán', 'Limpieza', ''), isEmpty);
  });

  testWidgets('recorrido móvil de búsqueda, perfil, borrador y proveedor', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(const SiryaxisApp());
    await tester.pumpAndSettle();
    expect(find.text('Siryaxis'), findsOneWidget);
    final status = find.byType(DropdownButtonFormField<DemoState>);
    await tester.ensureVisible(status);
    await tester.tap(status);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Error').last);
    await tester.pumpAndSettle();
    expect(find.text('No pudimos cargar los servicios'), findsOneWidget);
    final retry = find.text('Reintentar');
    await tester.ensureVisible(retry);
    await tester.tap(retry);
    await tester.pumpAndSettle();
    final category = find.widgetWithText(ChoiceChip, 'Limpieza');
    await tester.ensureVisible(category);
    await tester.tap(category);
    await tester.pumpAndSettle();
    expect(
      find.text('No encontramos servicios para esta búsqueda'),
      findsOneWidget,
    );
    final clear = find.text('Limpiar búsqueda');
    await tester.ensureVisible(clear);
    await tester.tap(clear);
    await tester.pumpAndSettle();
    final profile = find.text('Ver perfil de Equipo Volta');
    await tester.ensureVisible(profile);
    await tester.tap(profile);
    await tester.pumpAndSettle();
    expect(find.text('Verificación aprobada (demo)'), findsOneWidget);
    await tester.tap(find.text('Crear borrador de prueba'));
    await tester.pumpAndSettle();
    expect(find.text('Mis solicitudes'), findsOneWidget);
    expect(find.text('Equipo Volta · Amatitlán'), findsOneWidget);
    await tester.tap(find.text('Quitar borrador'));
    await tester.pumpAndSettle();
    expect(find.text('Aún no tenés solicitudes'), findsOneWidget);
    await tester.tap(find.text('Proveedor'));
    await tester.pumpAndSettle();
    expect(find.text('Q50 / mes'), findsOneWidget);
    expect(find.text('Pendiente'), findsOneWidget);
  });
}
