import 'package:material_ui/material_ui.dart';

void main() => runApp(const SiryaxisApp());

class SiryaxisApp extends StatelessWidget {
  const SiryaxisApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Siryaxis',
      home: Scaffold(appBar: AppBar(title: const Text('Siryaxis'))),
    );
  }
}
