import 'package:material_ui/material_ui.dart';

import 'discovery.dart';
import 'local_api.dart';
import 'login_dialog.dart';
import 'provider_editor.dart';
import 'verification_screen.dart';
import 'membership_screen.dart';

const forest = Color(0xff153c34);
const green = Color(0xff245f4b);
const cream = Color(0xfff6f5ef);
const gold = Color(0xfff9d579);
const ink = Color(0xff20372e);

void main() => runApp(const SiryaxisApp());

class SiryaxisApp extends StatelessWidget {
  const SiryaxisApp({super.key, this.api});
  final LocalApi? api;
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Siryaxis',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(
        seedColor: green,
        primary: green,
        surface: cream,
      ),
      scaffoldBackgroundColor: cream,
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    home: MarketplaceScreen(api: api),
  );
}

enum DemoState { normal, loading, error }

typedef Draft = ({ProviderProfile provider, String municipality});

class MarketplaceScreen extends StatefulWidget {
  const MarketplaceScreen({super.key, this.api});
  final LocalApi? api;
  @override
  State<MarketplaceScreen> createState() => _MarketplaceScreenState();
}

class _MarketplaceScreenState extends State<MarketplaceScreen> {
  int tab = 0;
  String department = '01',
      municipalityCode = '0135',
      category = 'Todos',
      query = '';
  String get municipality =>
      catalog?.municipalities
          .where((item) => item.code == municipalityCode)
          .firstOrNull
          ?.name ??
      'tu municipio';
  late final api = widget.api ?? LocalApi();
  Catalog? catalog;
  DemoState catalogState = DemoState.loading;
  LocalRole role = LocalRole.guest;
  List<Category>? adminCategories;
  bool adminError = false;
  DemoState directoryState = DemoState.loading;
  int requestNumber = 0;
  int page = 1;
  bool more = false;
  List<ProviderProfile> results = [];
  Future<void> loadDirectory([int target = 1]) async {
    final request = ++requestNumber;
    setState(() {
      page = target;
      directoryState = DemoState.loading;
      results = [];
      more = false;
    });
    try {
      final response = await api.directory(
        municipalityCode,
        category,
        query,
        target,
      );
      if (!mounted || request != requestNumber) return;
      setState(() {
        results = response.items;
        more = response.more;
        directoryState = DemoState.normal;
      });
    } catch (_) {
      if (mounted && request == requestNumber) {
        setState(() => directoryState = DemoState.error);
      }
    }
  }

  final search = TextEditingController();
  final drafts = <Draft>[];

  @override
  void initState() {
    super.initState();
    loadCatalog();
    refreshRole();
  }

  Future<void> loadCatalog() async {
    setState(() => catalogState = DemoState.loading);
    try {
      final data = await api.loadCatalog();
      if (!mounted) return;
      setState(() {
        catalog = data;
        catalogState = DemoState.normal;
      });
      await loadDirectory();
    } catch (_) {
      if (mounted) {
        setState(() {
          catalog = null;
          catalogState = DemoState.error;
        });
      }
    }
  }

  Future<void> refreshRole() async {
    try {
      final value = await api.role();
      if (!mounted) return;
      setState(() {
        role = value;
        if (role != LocalRole.operator && tab == 3) tab = 0;
        if (role == LocalRole.guest) drafts.clear();
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          role = LocalRole.guest;
          tab = 0;
          drafts.clear();
        });
      }
    }
  }

  Future<void> account() async {
    if (role == LocalRole.guest) {
      await showDialog<void>(
        context: context,
        builder: (_) => LoginDialog(api: api),
      );
      await refreshRole();
    } else {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Cerrar sesión'),
          content: const Text(
            'Se cerrará tu sesión en todos tus dispositivos.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Cerrar sesión'),
            ),
          ],
        ),
      );
      if (confirmed != true || !mounted) return;
      try {
        await api.logout();
        await refreshRole();
      } catch (_) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'No se pudo confirmar el cierre global. Reintentá.',
              ),
            ),
          );
        }
      }
    }
  }

  Future<void> loadAdmin() async {
    setState(() {
      adminCategories = null;
      adminError = false;
    });
    try {
      final items = await api.adminCatalog();
      if (mounted) setState(() => adminCategories = items);
    } catch (_) {
      if (mounted) {
        setState(() => adminError = true);
        await refreshRole();
      }
    }
  }

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  void selectTab(int value) {
    setState(() => tab = value);
    if (value == 3) loadAdmin();
  }

  Future<void> openProfile(ProviderProfile provider) async {
    final place = municipality;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(provider.name),
        content: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'Perfil de prueba · ${provider.category}',
                style: const TextStyle(
                  color: green,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),
              Text(provider.description),
              const SizedBox(height: 12),
              Text('Cobertura: ${provider.coverage.join(', ')}'),
              const SizedBox(height: 12),
              const StatusLabel('Verificación aprobada'),
              const SizedBox(height: 6),
              const StatusLabel('Membresía activa'),
              const SizedBox(height: 12),
              Text(
                'Creá un borrador de prueba para $place. No se registra dirección ni se contacta al proveedor.',
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cerrar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Crear borrador de prueba'),
          ),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    if (role == LocalRole.guest) {
      await account();
      return;
    }
    setState(() {
      if (!drafts.any(
        (draft) =>
            draft.provider.id == provider.id && draft.municipality == place,
      )) {
        drafts.add((provider: provider, municipality: place));
      }
      tab = 1;
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      backgroundColor: Colors.white,
      foregroundColor: forest,
      title: const Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          BrandMark(),
          SizedBox(width: 10),
          Flexible(
            child: Text(
              'Siryaxis',
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontWeight: FontWeight.w800),
            ),
          ),
        ],
      ),
      actions: [
        Padding(
          padding: const EdgeInsets.only(right: 8),
          child: TextButton(
            onPressed: account,
            child: Text(role == LocalRole.guest ? 'Ingresar' : 'Salir'),
          ),
        ),
      ],
    ),
    body: SafeArea(
      child: SingleChildScrollView(
        key: ValueKey(tab),
        padding: const EdgeInsets.all(16),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 740),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (tab == 0)
                  ...explore()
                else if (tab == 1)
                  ...requests()
                else if (tab == 2)
                  ...providerMode()
                else
                  ...adminMode(),
                const SizedBox(height: 24),
                const Text(
                  'Demostración local con datos sintéticos. Sin pagos ni envíos reales.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12, color: Color(0xff53645a)),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
    bottomNavigationBar: NavigationBar(
      selectedIndex: tab,
      onDestinationSelected: selectTab,
      destinations: [
        const NavigationDestination(
          icon: Icon(Icons.search),
          label: 'Explorar',
        ),
        const NavigationDestination(
          icon: Icon(Icons.list_alt),
          label: 'Solicitudes',
        ),
        const NavigationDestination(
          icon: Icon(Icons.handyman),
          label: 'Proveedor',
        ),
        if (role == LocalRole.operator)
          const NavigationDestination(
            icon: Icon(Icons.admin_panel_settings),
            label: 'Admin',
          ),
      ],
    ),
  );

  void submitSearch() {
    query = search.text;
    loadDirectory();
  }

  List<Widget> explore() {
    final activeCategories =
        catalog?.categories.where((item) => item.active).toList() ??
        <Category>[];
    return [
      ClipRRect(
        borderRadius: BorderRadius.circular(20),
        child: ColoredBox(
          color: forest,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.all(22),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'SERVICIOS LOCALES · GUATEMALA',
                      style: TextStyle(
                        color: Color(0xffc1d7c9),
                        fontWeight: FontWeight.bold,
                        fontSize: 12,
                        letterSpacing: 1,
                      ),
                    ),
                    const SizedBox(height: 10),
                    const Text(
                      'Todo lo que necesitás,',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 30,
                        height: 1.12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const Text(
                      'cerca de vos.',
                      style: TextStyle(
                        color: gold,
                        fontSize: 30,
                        height: 1.12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Encontrá profesionales que atienden tu municipio.',
                      style: TextStyle(color: Colors.white, fontSize: 15),
                    ),
                  ],
                ),
              ),
              Image.asset(
                'assets/hero-oficio.jpg',
                height: 112,
                fit: BoxFit.cover,
                excludeFromSemantics: true,
              ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 16),
      DropdownButtonFormField<String>(
        key: ValueKey('department-$department'),
        initialValue: catalog == null ? null : department,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Departamento'),
        items:
            catalog?.departments
                .map(
                  (item) => DropdownMenuItem(
                    value: item.code,
                    child: Text(item.name),
                  ),
                )
                .toList() ??
            [],
        onChanged: catalog == null
            ? null
            : (value) {
                if (value != null) {
                  department = value;
                  municipalityCode = catalog!.municipalities
                      .firstWhere((place) => place.departmentCode == value)
                      .code;
                  loadDirectory();
                }
              },
      ),
      const SizedBox(height: 10),
      DropdownButtonFormField<String>(
        key: ValueKey('municipality-$municipalityCode'),
        initialValue: catalog == null ? null : municipalityCode,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Municipio'),
        items:
            catalog?.municipalities
                .where((place) => place.departmentCode == department)
                .map(
                  (place) => DropdownMenuItem(
                    value: place.code,
                    child: Text(place.name),
                  ),
                )
                .toList() ??
            [],
        onChanged: catalog == null
            ? null
            : (value) {
                if (value != null) {
                  municipalityCode = value;
                  loadDirectory();
                }
              },
      ),
      const SizedBox(height: 10),
      TextField(
        controller: search,
        maxLength: 80,
        decoration: const InputDecoration(
          labelText: '¿Qué necesitás?',
          hintText: 'Servicio o proveedor',
          prefixIcon: Icon(Icons.search),
        ),
        onSubmitted: (_) => submitSearch(),
      ),
      const SizedBox(height: 10),
      FilledButton(onPressed: submitSearch, child: const Text('Buscar')),
      const SizedBox(height: 22),
      const SectionTitle('Explorar categorías'),
      const SizedBox(height: 10),
      if (catalogState == DemoState.loading)
        const Text('Cargando catálogo…')
      else if (catalogState == DemoState.error)
        FeedbackCard(
          title: 'No se pudo conectar con el catálogo local.',
          action: 'Reintentar conexión',
          onPressed: loadCatalog,
        )
      else
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children:
              [
                    (slug: 'Todos', name: 'Todos'),
                    ...activeCategories.map(
                      (item) => (slug: item.slug, name: item.name),
                    ),
                  ]
                  .map(
                    (item) => ChoiceChip(
                      label: Text(item.name),
                      selected: category == item.slug,
                      onSelected: (_) {
                        category = item.slug;
                        loadDirectory();
                      },
                    ),
                  )
                  .toList(),
        ),
      if (catalogState == DemoState.normal)
        ...activeCategories
            .where((item) => category == 'Todos' || item.slug == category)
            .map(
              (item) => Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  '${item.name}: ${item.services.map((service) => service.name).join(' · ')}',
                ),
              ),
            ),
      const SizedBox(height: 22),
      SectionTitle('Profesionales en $municipality'),
      Semantics(
        liveRegion: true,
        child: Text(switch (directoryState) {
          DemoState.normal =>
            '${results.length} ${results.length == 1 ? 'resultado' : 'resultados'} · Página $page',
          DemoState.loading => 'Buscando servicios…',
          DemoState.error => 'No se pudo cargar el directorio',
        }),
      ),
      const SizedBox(height: 10),
      if (catalogState != DemoState.normal)
        const Text(
          'Seleccioná un municipio cuando esté disponible el catálogo.',
        )
      else if (directoryState == DemoState.loading)
        const Card(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Column(
              children: [
                CircularProgressIndicator(
                  semanticsLabel: 'Buscando profesionales',
                ),
                SizedBox(height: 12),
                Text('Buscando profesionales…'),
              ],
            ),
          ),
        )
      else if (directoryState == DemoState.error)
        FeedbackCard(
          title: 'No pudimos cargar los servicios',
          action: 'Reintentar',
          onPressed: () => loadDirectory(page),
        )
      else if (results.isEmpty)
        FeedbackCard(
          title: 'No encontramos servicios para esta búsqueda',
          action: 'Limpiar búsqueda',
          onPressed: () {
            category = 'Todos';
            search.clear();
            submitSearch();
          },
        )
      else
        ...results.map(
          (provider) => ProviderCard(
            provider: provider,
            onOpen: () => openProfile(provider),
          ),
        ),
      if (directoryState == DemoState.normal && (page > 1 || more))
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          children: [
            if (page > 1)
              TextButton(
                onPressed: () => loadDirectory(page - 1),
                child: const Text('Anterior'),
              ),
            if (more)
              TextButton(
                onPressed: () => loadDirectory(page + 1),
                child: const Text('Siguiente'),
              ),
          ],
        ),
    ];
  }

  List<Widget> requests() => [
    const SectionTitle('Mis solicitudes'),
    const Text('Borradores de demostración. No se envían a proveedores.'),
    if (role == LocalRole.guest)
      TextButton(
        onPressed: account,
        child: const Text('Ingresá para crear borradores'),
      ),
    const SizedBox(height: 16),
    if (drafts.isEmpty)
      FeedbackCard(
        title: 'Aún no tenés solicitudes',
        action: 'Explorar servicios',
        onPressed: () => selectTab(0),
      )
    else
      ...drafts.map(
        (draft) => Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const StatusLabel('Borrador'),
                const SizedBox(height: 8),
                SectionTitle(draft.provider.category),
                Text('${draft.provider.name} · ${draft.municipality}'),
                TextButton(
                  onPressed: () => setState(() => drafts.remove(draft)),
                  child: const Text('Quitar borrador'),
                ),
              ],
            ),
          ),
        ),
      ),
  ];

  List<Widget> adminMode() => [
    const SectionTitle('Administración del catálogo'),
    if (adminError)
      FeedbackCard(
        title: 'No se pudo consultar el catálogo administrativo',
        action: 'Reintentar',
        onPressed: loadAdmin,
      )
    else if (adminCategories == null)
      const Text('Cargando catálogo…')
    else
      ...adminCategories!.map(
        (item) => Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SectionTitle(item.name),
                Text(
                  '${item.active ? 'Activa' : 'Inactiva'} · Riesgo ${item.risk}',
                ),
                ...item.services.map(
                  (service) => Text(
                    '${service.name} · ${service.active ? 'Activo' : 'Inactivo'}',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
  ];

  List<Widget> providerMode() => [
    const SectionTitle('Ofrecé tus servicios'),
    const Text('Modo proveedor · ejemplo'),
    if (role != LocalRole.guest)
      FilledButton(
        onPressed: () => Navigator.push<void>(
          context,
          MaterialPageRoute(builder: (_) => ProviderEditor(api: api)),
        ),
        child: const Text('Gestionar mi perfil y portafolio'),
      )
    else
      TextButton(
        onPressed: account,
        child: const Text('Ingresá para continuar'),
      ),
    const SizedBox(height: 16),
    if (role != LocalRole.guest)
      OutlinedButton(
        onPressed: () => Navigator.push<void>(
          context,
          MaterialPageRoute(builder: (_) => VerificationScreen(api: api)),
        ),
        child: const Text('Consultar o enviar mi ficha'),
      ),
    const Card(
      child: Padding(
        padding: EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SectionTitle('Membresía'),
            SizedBox(height: 10),
            Text(
              'Q50 / mes',
              style: TextStyle(
                fontSize: 30,
                fontWeight: FontWeight.bold,
                color: forest,
              ),
            ),
            SizedBox(height: 10),
            Text(
              'La membresía activa y la verificación aprobada habilitan el directorio y nuevas ofertas. Los clientes usan Siryaxis gratis.',
            ),
          ],
        ),
      ),
    ),
    if (role != LocalRole.guest)
      OutlinedButton(
        onPressed: () => Navigator.push<void>(
          context,
          MaterialPageRoute(builder: (_) => MembershipScreen(api: api)),
        ),
        child: const Text('Consultar membresía de prueba'),
      ),
    const SizedBox(height: 12),
    FilledButton(
      onPressed: () => selectTab(0),
      child: const Text('Volver al directorio'),
    ),
  ];
}

class BrandMark extends StatelessWidget {
  const BrandMark({super.key});
  @override
  Widget build(BuildContext context) => Container(
    width: 36,
    height: 36,
    alignment: Alignment.center,
    decoration: const BoxDecoration(
      color: forest,
      borderRadius: BorderRadius.only(
        topLeft: Radius.circular(10),
        topRight: Radius.circular(10),
        bottomRight: Radius.circular(10),
        bottomLeft: Radius.circular(3),
      ),
    ),
    child: const Text(
      'S',
      style: TextStyle(color: gold, fontWeight: FontWeight.bold, fontSize: 23),
    ),
  );
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: Text(
      text,
      style: const TextStyle(
        fontSize: 22,
        fontWeight: FontWeight.w800,
        color: ink,
      ),
    ),
  );
}

class StatusLabel extends StatelessWidget {
  const StatusLabel(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: const Color(0xffe5efe5),
      borderRadius: BorderRadius.circular(8),
    ),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      child: Text(
        text,
        style: const TextStyle(
          color: green,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
      ),
    ),
  );
}

class ProviderCard extends StatelessWidget {
  const ProviderCard({super.key, required this.provider, required this.onOpen});
  final ProviderProfile provider;
  final VoidCallback onOpen;
  @override
  Widget build(BuildContext context) => Card(
    color: Colors.white,
    margin: const EdgeInsets.only(bottom: 12),
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: const Color(0xffe5efe5),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(switch (provider.category) {
                  'Electricidad' => Icons.bolt,
                  'Plomería' => Icons.plumbing,
                  'Limpieza' => Icons.cleaning_services,
                  _ => Icons.handyman,
                }, color: green),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      provider.category,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: green,
                      ),
                    ),
                    Text(
                      provider.name,
                      style: const TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(provider.description),
          const SizedBox(height: 6),
          Text('Cubre ${provider.coverage.join(' · ')}'),
          const SizedBox(height: 10),
          const StatusLabel('✓ Verificado · piloto'),
          const SizedBox(height: 6),
          TextButton(
            onPressed: onOpen,
            child: Text('Ver perfil de ${provider.name}'),
          ),
        ],
      ),
    ),
  );
}

class FeedbackCard extends StatelessWidget {
  const FeedbackCard({
    super.key,
    required this.title,
    required this.action,
    required this.onPressed,
  });
  final String title, action;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(22),
      child: Column(
        children: [
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 12),
          FilledButton(onPressed: onPressed, child: Text(action)),
        ],
      ),
    ),
  );
}
