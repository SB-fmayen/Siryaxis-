import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:siryaxis/discovery.dart';
import 'package:siryaxis/main.dart';
import 'package:siryaxis/quotes.dart';
import 'package:siryaxis/local_api.dart';
import 'package:siryaxis/provider_editor.dart';
import 'package:siryaxis/provider_models.dart';
import 'package:siryaxis/verification_screen.dart';
import 'package:siryaxis/membership_screen.dart';

class QuoteTestApi extends LocalApi {
  Map<String, dynamic>? submitted;
  @override
  Future<void> sendQuote(String id, Map<String, dynamic> body) async {
    submitted = body;
  }
}

class FakeLocalApi extends LocalApi {
  FakeLocalApi({this.currentRole = LocalRole.client});
  final LocalRole currentRole;
  bool failSearch = false;
  @override
  Future<DirectoryPage> directory(
    String code,
    String category,
    String query,
    int page,
  ) async {
    if (failSearch) {
      failSearch = false;
      throw StateError('Sin conexión');
    }
    const sample = ProviderProfile('agua', 'Agua en Orden', 'Plomería', [
      'Amatitlán',
    ], 'Reparación desde Q150.00 por hora');
    return (
      items: code == '0135' && category != 'limpieza' && page == 1
          ? [sample]
          : <ProviderProfile>[],
      more: false,
    );
  }

  @override
  Future<List<Map<String, dynamic>>> requests({bool offers = false}) async =>
      [];
  ProviderDraft? capturedProfile;
  Verification? currentVerification;
  String state = 'pendiente';
  @override
  Future<Map<String, dynamic>> membership({
    String? action,
    String? version,
  }) async {
    if (action != null) {
      state = switch (action) {
        'mes' => 'activa',
        'reembolsar' => 'vencida',
        _ => 'cancelada',
      };
    }
    return {
      'status': state,
      'notice': '',
      'eligible': false,
      'version': '1',
      'payments': {
        'lastReceipt': state == 'pendiente'
            ? null
            : {
                'receiptId': 'prueba',
                'refundOf': state == 'vencida' ? 'original' : null,
              },
        'refundable': ['activa', 'cancelada'].contains(state),
        'discrepancies': 0,
      },
    };
  }

  @override
  Future<AppealPage> appeals({String? after}) async =>
      (items: appealRows, next: null);
  List<Appeal> appealRows = [];
  @override
  Future<void> openAppeal(String id) async {
    final row = appealRows.single;
    expect(id, row.id);
    appealRows = [
      (
        id: id,
        caseId: row.caseId,
        state: 'abierta',
        adverse: row.adverse,
        reason: row.reason,
        resolutionReason: null,
        deadline: row.deadline,
      ),
    ];
  }

  @override
  Future<Verification?> verification() async => currentVerification;
  @override
  Future<void> submitVerification(String requestId) async {
    currentVerification = (status: 'pendiente', reason: null, expiresAt: null);
  }

  @override
  Future<ProviderDraft?> providerProfile() async => capturedProfile;
  @override
  Future<ProviderDraft> saveProvider(ProviderDraft draft) async {
    capturedProfile = draft;
    return draft;
  }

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
  test("centavos de GTQ sin redondear ni truncar", () {
    expect(parsePrice("0.01"), 1);
    expect(parsePrice("24,5"), 2450);
    expect(quetzales(15001), "Q150.01");
    expect(parsePrice("0.001"), isNull);
    expect(parsePrice("100000.01"), isNull);
    expect(parsePrice("-10"), isNull);
  });
  testWidgets("cotización en GTQ suma centavos y envía solo el desglose", (
    tester,
  ) async {
    final api = QuoteTestApi();
    final deadline = DateTime.utc(
      DateTime.now().year + 1,
      3,
      1,
      15,
    ).toIso8601String();
    await tester.pumpWidget(
      MaterialApp(
        home: QuoteEditor(
          api: api,
          job: {
            'id': 'prueba',
            'municipality': 'Villa Nueva',
            'service': 'Grifo',
            'scheduledAt': deadline,
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).at(0), '55,05');
    await tester.enterText(find.byType(TextField).at(1), '20.10');
    await tester.enterText(find.byType(TextField).at(2), '2');
    await tester.pump();
    expect(find.text('Total estimado: Q77.15 GTQ'), findsOneWidget);
    final terms = find.byType(TextField).last;
    await tester.ensureVisible(terms);
    await tester.enterText(terms, 'Materiales de prueba incluidos');
    final send = find.text('Enviar cotización de prueba');
    await tester.ensureVisible(send);
    await tester.pumpAndSettle();
    await tester.tap(send);
    await tester.pumpAndSettle();
    expect(api.submitted?['labor'], 5505);
    expect(api.submitted?['expiresAt'], deadline);
    expect(api.submitted?.containsKey("total"), false);
    expect(api.submitted?['currency'], 'GTQ');
  });

  testWidgets('membresía de prueba con cancelación al vencimiento', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(home: MembershipScreen(api: FakeLocalApi())),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Simular un mes por Q50'));
    await tester.pumpAndSettle();
    expect(find.text('Membresía activa'), findsOneWidget);
    await tester.tap(find.text('Cancelar al finalizar el período'));
    await tester.pumpAndSettle();
    expect(find.text('Membresía cancelada'), findsOneWidget);
    await tester.tap(find.text('Simular devolución del último mes (Q50)'));
    await tester.pumpAndSettle();
    expect(find.text('Membresía vencida'), findsOneWidget);
    expect(find.textContaining('Devolución de Q50'), findsOneWidget);
  });
  testWidgets(
    'apela el rechazo propio y muestra el resultado de la solicitud',
    (tester) async {
      final api = FakeLocalApi()
        ..appealRows = [
          (
            id: 'demo',
            caseId: 'caso',
            state: 'disponible',
            adverse: 'rechazado',
            reason: 'evidencia_demo_incompleta',
            resolutionReason: null,
            deadline: DateTime(2030, 1, 1),
          ),
        ];
      await tester.pumpWidget(MaterialApp(home: VerificationScreen(api: api)));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Solicitar segunda revisión'));
      await tester.pumpAndSettle();
      expect(find.text('Apelación presentada'), findsOneWidget);
      expect(find.text('Solicitar segunda revisión'), findsNothing);
    },
  );
  testWidgets('el editor guarda un perfil con cobertura y tarifa en centavos', (
    tester,
  ) async {
    final api = FakeLocalApi();
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MaterialApp(home: ProviderEditor(api: api)));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.widgetWithText(TextField, 'Nombre visible'),
      'Perfil sintético',
    );
    final save = find.text('Guardar perfil');
    await tester.scrollUntilVisible(
      save,
      350,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(save);
    await tester.pumpAndSettle();
    await tester.tap(save);
    await tester.pumpAndSettle();
    expect(api.capturedProfile?.displayName, 'Perfil sintético');
    expect(api.capturedProfile?.offers.single.priceFromCentavos, 10000);
    expect(api.capturedProfile?.coverage.single.municipalityCode, '0135');
    expect(api.capturedProfile?.hours.single.startMinute, 480);
    final portfolio = find.text('Portafolio privado');
    await tester.scrollUntilVisible(
      portfolio,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(portfolio, findsOneWidget);
  });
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
  testWidgets('recorrido móvil de búsqueda, perfil, borrador y proveedor', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final api = FakeLocalApi()..failSearch = true;
    await tester.pumpWidget(SiryaxisApp(api: api));
    await tester.pumpAndSettle();
    expect(find.text('Siryaxis'), findsOneWidget);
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
    expect(find.text('Verificación aprobada'), findsOneWidget);
    await tester.tap(find.text('Preparar solicitud'));
    await tester.pumpAndSettle();
    expect(find.text('Mis solicitudes'), findsOneWidget);
    expect(find.text('Nueva solicitud'), findsOneWidget);
    await tester.tap(find.text('Nueva solicitud'));
    await tester.pumpAndSettle();

    expect(find.text('Dirección privada de prueba'), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Proveedor'));
    await tester.pumpAndSettle();
    expect(find.text('Q50 / mes'), findsOneWidget);
    final openVerification = find.text('Consultar o enviar mi ficha');
    await tester.ensureVisible(openVerification);
    await tester.tap(openVerification);
    await tester.pumpAndSettle();
    expect(find.text('Aún no has enviado una ficha.'), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(
            find.widgetWithText(FilledButton, 'Enviar ficha sintética'),
          )
          .onPressed,
      isNull,
    );
    await tester.tap(find.byType(Checkbox));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Enviar ficha sintética'));
    await tester.pumpAndSettle();
    expect(find.text('Pendiente'), findsOneWidget);
  });
}
