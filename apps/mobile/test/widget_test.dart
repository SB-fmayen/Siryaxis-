import 'package:flutter_test/flutter_test.dart';
import 'package:siryaxis/main.dart';

void main() {
  testWidgets('muestra el nombre de Siryaxis', (tester) async {
    await tester.pumpWidget(const SiryaxisApp());
    expect(find.text('Siryaxis'), findsOneWidget);
  });
}
