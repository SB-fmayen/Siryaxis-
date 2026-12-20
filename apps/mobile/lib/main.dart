import 'package:material_ui/material_ui.dart';

import 'discovery.dart';

const forest = Color(0xff153c34);
const green = Color(0xff245f4b);
const cream = Color(0xfff6f5ef);
const gold = Color(0xfff9d579);
const ink = Color(0xff20372e);

void main() => runApp(const SiryaxisApp());

class SiryaxisApp extends StatelessWidget {
  const SiryaxisApp({super.key});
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
    home: const MarketplaceScreen(),
  );
}

enum DemoState { normal, loading, error }

typedef Draft = ({ProviderProfile provider, String municipality});

class MarketplaceScreen extends StatefulWidget {
  const MarketplaceScreen({super.key});
  @override
  State<MarketplaceScreen> createState() => _MarketplaceScreenState();
}

class _MarketplaceScreenState extends State<MarketplaceScreen> {
  int tab = 0;
  String municipality = municipalities.first, category = 'Todos', query = '';
  DemoState demoState = DemoState.normal;
  final search = TextEditingController();
  final drafts = <Draft>[];

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  void selectTab(int value) => setState(() => tab = value);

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
                'Perfil ficticio · ${provider.category}',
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
              const StatusLabel('Verificación aprobada (demo)'),
              const SizedBox(height: 6),
              const StatusLabel('Membresía activa (demo)'),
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
      actions: const [
        Padding(
          padding: EdgeInsets.only(right: 16),
          child: StatusLabel('Prototipo'),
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
                else
                  ...providerMode(),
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
      destinations: const [
        NavigationDestination(icon: Icon(Icons.search), label: 'Explorar'),
        NavigationDestination(icon: Icon(Icons.list_alt), label: 'Solicitudes'),
        NavigationDestination(icon: Icon(Icons.handyman), label: 'Proveedor'),
      ],
    ),
  );

  List<Widget> explore() {
    final results = findProviders(municipality, category, query);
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
        initialValue: municipality,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Municipio'),
        items: municipalities
            .map((place) => DropdownMenuItem(value: place, child: Text(place)))
            .toList(),
        onChanged: (value) {
          if (value != null) setState(() => municipality = value);
        },
      ),
      const SizedBox(height: 10),
      TextField(
        controller: search,
        decoration: const InputDecoration(
          labelText: '¿Qué necesitás?',
          hintText: 'Ej. reparar una fuga',
          prefixIcon: Icon(Icons.search),
        ),
        onSubmitted: (_) => setState(() {
          query = search.text;
          demoState = DemoState.normal;
        }),
      ),
      const SizedBox(height: 10),
      FilledButton(
        onPressed: () => setState(() {
          query = search.text;
          demoState = DemoState.normal;
        }),
        child: const Text('Buscar'),
      ),
      const SizedBox(height: 22),
      const SectionTitle('Explorar categorías'),
      const SizedBox(height: 10),
      Wrap(
        spacing: 8,
        runSpacing: 8,
        children: categories
            .map(
              (item) => ChoiceChip(
                label: Text(item),
                selected: category == item,
                onSelected: (_) => setState(() {
                  category = item;
                  demoState = DemoState.normal;
                }),
              ),
            )
            .toList(),
      ),
      const SizedBox(height: 22),
      SectionTitle('Profesionales en $municipality'),
      Semantics(
        liveRegion: true,
        child: Text(switch (demoState) {
          DemoState.normal =>
            '${results.length} ${results.length == 1 ? 'resultado' : 'resultados'} · Perfiles ficticios',
          DemoState.loading => 'Buscando servicios…',
          DemoState.error => 'No se pudo cargar el directorio',
        }),
      ),
      const SizedBox(height: 10),
      DropdownButtonFormField<DemoState>(
        initialValue: demoState,
        isExpanded: true,
        key: ValueKey(demoState),
        decoration: const InputDecoration(labelText: 'Estado de prueba'),
        items: const [
          DropdownMenuItem(value: DemoState.normal, child: Text('Normal')),
          DropdownMenuItem(value: DemoState.loading, child: Text('Carga')),
          DropdownMenuItem(value: DemoState.error, child: Text('Error')),
        ],
        onChanged: (value) {
          if (value != null) setState(() => demoState = value);
        },
      ),
      const SizedBox(height: 12),
      if (demoState == DemoState.loading)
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
      else if (demoState == DemoState.error)
        FeedbackCard(
          title: 'No pudimos cargar los servicios',
          action: 'Reintentar',
          onPressed: () => setState(() => demoState = DemoState.normal),
        )
      else if (results.isEmpty)
        FeedbackCard(
          title: 'No encontramos servicios para esta búsqueda',
          action: 'Limpiar búsqueda',
          onPressed: () => setState(() {
            category = 'Todos';
            search.clear();
            query = '';
          }),
        )
      else
        ...results.map(
          (provider) => ProviderCard(
            provider: provider,
            onOpen: () => openProfile(provider),
          ),
        ),
    ];
  }

  List<Widget> requests() => [
    const SectionTitle('Mis solicitudes'),
    const Text('Borradores de demostración. No se envían a proveedores.'),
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

  List<Widget> providerMode() => [
    const SectionTitle('Ofrecé tus servicios'),
    const Text('Modo proveedor · ejemplo'),
    const SizedBox(height: 16),
    const Card(
      child: Padding(
        padding: EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SectionTitle('Verificación'),
            SizedBox(height: 10),
            StatusLabel('Pendiente'),
            SizedBox(height: 10),
            Text('La aprobación del perfil se realiza de forma independiente.'),
          ],
        ),
      ),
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
            StatusLabel('Inactiva'),
            SizedBox(height: 10),
            Text(
              'La membresía activa y la verificación aprobada habilitan el directorio y nuevas ofertas. Los clientes usan Siryaxis gratis.',
            ),
          ],
        ),
      ),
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
          const StatusLabel('✓ Verificado · demo'),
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
