import 'package:material_ui/material_ui.dart';

import 'local_api.dart';

class LoginDialog extends StatefulWidget {
  const LoginDialog({super.key, required this.api});
  final LocalApi api;
  @override
  State<LoginDialog> createState() => _LoginDialogState();
}

class _LoginDialogState extends State<LoginDialog> {
  final email = TextEditingController(),
      password = TextEditingController(),
      code = TextEditingController();
  bool accept = false, busy = false;
  String? error;
  MfaChallenge? challenge;
  @override
  void dispose() {
    email.dispose();
    password.dispose();
    code.dispose();
    super.dispose();
  }

  Future<void> submit(bool register) async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      if (challenge == null) {
        final secret = password.text;
        password.clear();
        final value = await widget.api.beginLogin(
          email.text.trim(),
          secret,
          register: register,
          accept: accept,
        );
        if (!mounted) return;
        if (value != null) {
          setState(() => challenge = value);
          return;
        }
      } else {
        final entered = code.text;
        code.clear();
        if (!RegExp(r'^[0-9]{6}$').hasMatch(entered)) {
          throw StateError('Código inválido');
        }
        await widget.api.finishLogin(challenge!, entered, accept);
      }
      if (mounted) Navigator.pop(context);
    } catch (_) {
      if (mounted) {
        setState(
          () => error = 'No pudimos completar el ingreso local. Revisá los datos y reintentá.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !busy,
    child: AlertDialog(
      title: Text(challenge == null ? 'Ingreso de prueba' : 'Segundo factor'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (challenge == null) ...[
              const Text('Usá únicamente datos ficticios del emulador.'),
              const SizedBox(height: 12),
              TextField(
                controller: email,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'Correo @example.invalid',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: password,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Contraseña de prueba',
                ),
              ),
              CheckboxListTile(
                value: accept,
                onChanged: busy
                    ? null
                    : (value) => setState(() => accept = value ?? false),
                title: const Text('Acepto los términos demo-v1'),
              ),
            ] else
              TextField(
                controller: code,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration: const InputDecoration(
                  labelText: 'Código SMS simulado',
                ),
              ),
            if (error != null) Text(error!),
            if (busy) const CircularProgressIndicator(),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: busy ? null : () => Navigator.pop(context),
          child: const Text('Cancelar'),
        ),
        if (challenge == null)
          TextButton(
            onPressed: busy ? null : () => submit(true),
            child: const Text('Crear cuenta'),
          ),
        FilledButton(
          onPressed: busy ? null : () => submit(false),
          child: Text(challenge == null ? 'Iniciar sesión' : 'Confirmar'),
        ),
      ],
    ),
  );
}
