import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:siryaxis/discovery.dart';
import 'package:siryaxis/main.dart';
import 'package:siryaxis/local_api.dart';

class FakeLocalApi extends LocalApi {
  FakeLocalApi({this.currentRole = LocalRole.client});
  final LocalRole currentRole;
  @override
  Future<LocalRole> role() async => currentRole;
  @override
  Future<List<Category>> adminCatalog() async =>
      (await loadCatalog()).categories;
  @override
  Future<Catalog> loadCatalog() async => (
    departments: [(code: '01', name: 'Guatemala')],
    municipalities: [
      (code: '0135', name: 'Amatitlán', departmentCode: '01'),
      (code: '0136', name: 'Villa Nueva', departmentCode: '01'),
      (code: '0101', name: 'Guatemala', departmentCode: '01'),
    ],
    categories: [
      (
        id: '1',
        name: 'Plomería',
        slug: 'plomeria',
        risk: 'medio',
        active: true,
        services: [(id: '1a', name: 'Fugas', active: true)],
      ),
      (
        id: '2',
        name: 'Limpieza',
        slug: 'limpieza',
        risk: 'bajo',
        active: true,
        services: <Service>[],
      ),
    ],
  );
}

void main() {
  testWidgets('la navegación administrativa depende del permiso consultado', (
    tester,
  ) async {
    await tester.pumpWidget(
      SiryaxisApp(api: FakeLocalApi(currentRole: LocalRole.guest)),
    );
    await tester.pumpAndSettle();
    expect(find.text('Ingresar'), findsOneWidget);
    expect(find.text('Admin'), findsNothing);
    await tester.pumpWidget(
      SiryaxisApp(
        key: const ValueKey('operator'),
        api: FakeLocalApi(currentRole: LocalRole.operator),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Admin'));
    await tester.pumpAndSettle();
    expect(find.text('Administración del catálogo'), findsOneWidget);
    expect(find.text('Plomería'), findsOneWidget);
  });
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
    await tester.pumpWidget(SiryaxisApp(api: FakeLocalApi()));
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
    expect(find.text('Ver perfil de Equipo Volta'), findsNothing);
    final profile = find.text('Ver perfil de Agua en Orden');
    await tester.ensureVisible(profile);
    await tester.tap(profile);
    await tester.pumpAndSettle();
    expect(find.text('Verificación aprobada (demo)'), findsOneWidget);
    await tester.tap(find.text('Crear borrador de prueba'));
    await tester.pumpAndSettle();
    expect(find.text('Mis solicitudes'), findsOneWidget);
    expect(find.text('Agua en Orden · Amatitlán'), findsOneWidget);
    await tester.tap(find.text('Quitar borrador'));
    await tester.pumpAndSettle();
    expect(find.text('Aún no tenés solicitudes'), findsOneWidget);
    await tester.tap(find.text('Proveedor'));
    await tester.pumpAndSettle();
    expect(find.text('Q50 / mes'), findsOneWidget);
    expect(find.text('Pendiente'), findsOneWidget);
  });
}
