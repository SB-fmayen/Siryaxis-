import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter/foundation.dart';

import 'provider_models.dart';
import 'discovery.dart';

typedef Department = ({String code, String name});
typedef Municipality = ({String code, String name, String departmentCode});
typedef Service = ({String id, String name, bool active});
typedef Category = ({
  String id,
  String name,
  String slug,
  String risk,
  bool active,
  List<Service> services,
});
typedef Catalog = ({
  List<Department> departments,
  List<Municipality> municipalities,
  List<Category> categories,
});

enum LocalRole { guest, client, operator }

String newRequestId() {
  final random = Random.secure();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replaceAllMapped(
    RegExp('[xy]'),
    (m) => (m[0] == 'x' ? random.nextInt(16) : 8 + random.nextInt(4))
        .toRadixString(16),
  );
}

typedef Verification = ({String status, String? reason, DateTime? expiresAt});
typedef Appeal = ({
  String id,
  String caseId,
  String state,
  String adverse,
  String reason,
  String? resolutionReason,
  DateTime deadline,
});
typedef AppealPage = ({List<Appeal> items, String? next});

class MfaChallenge {
  const MfaChallenge(this.pending, this.enrollment, this.session);
  final String pending, enrollment, session;
}

class LocalApi {
  String? _token;
  static const _api = 'http://10.0.2.2:3001/api/v1/';
  static const _identity =
      'http://10.0.2.2:9099/identitytoolkit.googleapis.com/';

  Future<({int status, dynamic body})> _request(
    String method,
    String url, {
    Map<String, dynamic>? body,
    String? token,
    Uint8List? binary,
    String? contentType,
    bool readBinary = false,
  }) async {
    if (!kDebugMode) {
      throw StateError('El piloto requiere compilación de depuración');
    }
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 5);
    try {
      final request = await client
          .openUrl(method, Uri.parse(url))
          .timeout(const Duration(seconds: 5));
      request.followRedirects = false;
      if (token != null) {
        request.headers.set(HttpHeaders.authorizationHeader, 'Bearer $token');
      }
      if (body != null) {
        request.headers.contentType = ContentType.json;
        request.write(jsonEncode(body));
      }
      if (binary != null) {
        request.headers.set(HttpHeaders.contentTypeHeader, contentType!);
        request.contentLength = binary.length;
        request.add(binary);
      }
      final response = await request.close().timeout(
        const Duration(seconds: 5),
      );
      if (readBinary) {
        final bytes = await response
            .fold<BytesBuilder>(BytesBuilder(), (builder, chunk) {
              if (builder.length + chunk.length > 1024 * 1024) {
                throw StateError('Imagen fuera del límite');
              }
              builder.add(chunk);
              return builder;
            })
            .timeout(const Duration(seconds: 5));
        return (status: response.statusCode, body: bytes.takeBytes());
      }
      final text = await response
          .transform(utf8.decoder)
          .join()
          .timeout(const Duration(seconds: 5));
      return (
        status: response.statusCode,
        body:
            response.statusCode >= 200 &&
                response.statusCode < 300 &&
                text.isNotEmpty
            ? jsonDecode(text)
            : null,
      );
    } finally {
      client.close(force: true);
    }
  }

  Future<dynamic> _get(String path, {String? token}) async {
    final response = await _request('GET', _api + path, token: token);
    if (response.status != 200) {
      throw StateError('Datos locales no disponibles');
    }
    return response.body;
  }

  List<Category> _categories(dynamic data) => (data as List).map((row) {
    final item = row as Map<String, dynamic>;
    return (
      id: item['id'] as String,
      name: item['name'] as String,
      slug: item['slug'] as String,
      risk: item['risk'] as String,
      active: item['active'] as bool,
      services: (item['services'] as List)
          .map(
            (s) => (
              id: s['id'] as String,
              name: s['name'] as String,
              active: s['active'] as bool,
            ),
          )
          .toList(),
    );
  }).toList();

  Future<DirectoryPage> directory(
    String code,
    String category,
    String query,
    int page,
  ) async {
    final params = Uri(
      queryParameters: {
        'municipality': code,
        if (category != 'Todos') 'category': category,
        if (query.trim().isNotEmpty) 'q': query.trim(),
        'page': '$page',
      },
    );
    final data =
        await _get('directory?${params.query}') as Map<String, dynamic>;
    final items = (data['items'] as List)
        .map(
          (row) => ProviderProfile(
            row['id'] as String,
            row['name'] as String,
            row['category'] as String,
            (row['coverage'] as List).cast<String>(),
            row['description'] as String,
          ),
        )
        .toList();
    return (items: items, more: data['more'] as bool);
  }

  Future<Catalog> loadCatalog() async {
    final result = await Future.wait([
      _get('departments'),
      _get('municipalities'),
      _get('categories'),
    ]);
    return (
      departments: (result[0] as List)
          .map(
            (row) => (code: row['code'] as String, name: row['name'] as String),
          )
          .toList(),
      municipalities: (result[1] as List)
          .map(
            (row) => (
              code: row['code'] as String,
              name: row['name'] as String,
              departmentCode: row['departmentCode'] as String,
            ),
          )
          .toList(),
      categories: _categories(result[2]),
    );
  }

  Future<List<Category>> adminCatalog() async {
    final token = _token;
    if (token == null) throw StateError('Sesión ausente');
    return _categories(await _get('admin/categories', token: token));
  }

  Future<Map<String, dynamic>> _identityRequest(
    String route,
    Map<String, dynamic> body,
  ) async {
    final result = await _request(
      'POST',
      '$_identity$route?key=demo',
      body: body,
    );
    if (result.status != 200) {
      throw StateError('No se pudo verificar identidad local');
    }
    return result.body as Map<String, dynamic>;
  }

  Future<MfaChallenge?> beginLogin(
    String email,
    String password, {
    required bool register,
    required bool accept,
  }) async {
    if (!email.endsWith('@example.invalid') ||
        password.length < 8 ||
        (register && !accept)) {
      throw StateError('Credenciales ficticias requeridas');
    }
    final result = await _identityRequest(
      'v1/accounts:${register ? 'signUp' : 'signInWithPassword'}',
      {'email': email, 'password': password, 'returnSecureToken': true},
    );
    if (result['mfaPendingCredential'] != null) {
      final pending = result['mfaPendingCredential'] as String;
      final factors = result['mfaInfo'] as List;
      final enrollment =
          factors.firstWhere(
                (item) => item['phoneInfo'] != null,
              )['mfaEnrollmentId']
              as String;
      final started = await _identityRequest('v2/accounts/mfaSignIn:start', {
        'mfaPendingCredential': pending,
        'mfaEnrollmentId': enrollment,
        'phoneSignInInfo': <String, dynamic>{},
      });
      return MfaChallenge(
        pending,
        enrollment,
        started['phoneResponseInfo']['sessionInfo'] as String,
      );
    }
    await _activate(result['idToken'] as String, accept);
    return null;
  }

  Future<void> finishLogin(
    MfaChallenge challenge,
    String code,
    bool accept,
  ) async {
    final completed = await _identityRequest('v2/accounts/mfaSignIn:finalize', {
      'mfaPendingCredential': challenge.pending,
      'mfaEnrollmentId': challenge.enrollment,
      'phoneVerificationInfo': {'sessionInfo': challenge.session, 'code': code},
    });
    await _activate(completed['idToken'] as String, accept);
  }

  Future<void> _activate(String token, bool accept) async {
    if (accept) {
      final registration = await _request(
        'POST',
        '${_api}auth/register',
        token: token,
        body: {'termsVersion': 'demo-v1'},
      );
      if (registration.status != 200) throw StateError('No se pudo registrar');
    }
    final me = await _request('GET', '${_api}auth/me', token: token);
    if (me.status != 200) throw StateError('Cuenta local no disponible');
    _token = token;
  }

  Future<LocalRole> role() async {
    final token = _token;
    if (token == null) return LocalRole.guest;
    final me = await _request('GET', '${_api}auth/me', token: token);
    if (me.status == 401 || me.status == 403) {
      _token = null;
      return LocalRole.guest;
    }
    if (me.status != 200) throw StateError('Sesión no disponible');
    final permission = await _request(
      'GET',
      '${_api}auth/permissions/catalog-edit',
      token: token,
    );
    if (permission.status == 204) return LocalRole.operator;
    if (permission.status == 403) return LocalRole.client;
    if (permission.status == 401) {
      _token = null;
      return LocalRole.guest;
    }
    throw StateError('Permisos no disponibles');
  }

  Future<void> logout() async {
    final token = _token;
    if (token == null) return;
    final response = await _request('POST', '${_api}auth/logout', token: token);
    if (response.status != 204 && response.status != 401) {
      throw StateError('Cierre global no confirmado');
    }
    _token = null;
  }

  String _requireToken() {
    final token = _token;
    if (token == null) throw StateError('Sesión ausente');
    return token;
  }

  Future<ProviderDraft?> providerProfile() async {
    final result = await _request(
      'GET',
      '${_api}provider/me',
      token: _requireToken(),
    );
    if (result.status == 404) return null;
    if (result.status != 200) throw StateError('Perfil no disponible');
    return ProviderDraft.fromJson(result.body as Map<String, dynamic>);
  }

  Future<ProviderDraft> saveProvider(ProviderDraft draft) async {
    final result = await _request(
      'PUT',
      '${_api}provider/me',
      token: _requireToken(),
      body: draft.toJson(),
    );
    if (result.status != 200) throw StateError('No se guardó el perfil');
    return ProviderDraft.fromJson(result.body as Map<String, dynamic>);
  }

  Future<void> uploadProviderPhoto(Uint8List bytes, String mime) =>
      _uploadPhoto('provider/me/photos', bytes, mime);

  Future<void> uploadRequestPhoto(String id, Uint8List bytes, String mime) =>
      _uploadPhoto('requests/$id/photos', bytes, mime);

  Future<void> _uploadPhoto(String path, Uint8List bytes, String mime) async {
    if (bytes.isEmpty ||
        bytes.length > 2 * 1024 * 1024 ||
        !['image/jpeg', 'image/png', 'image/webp'].contains(mime)) {
      throw StateError('Imagen inválida');
    }
    final random = Random.secure();
    final boundary =
        'siryaxis-${List.generate(24, (_) => random.nextInt(16).toRadixString(16)).join()}';
    final content = BytesBuilder()
      ..add(
        utf8.encode(
          '--$boundary\r\nContent-Disposition: form-data; name="image"; filename="portfolio"\r\nContent-Type: $mime\r\n\r\n',
        ),
      )
      ..add(bytes)
      ..add(utf8.encode('\r\n--$boundary--\r\n'));
    final result = await _request(
      'POST',
      '$_api$path',
      token: _requireToken(),
      binary: content.takeBytes(),
      contentType: 'multipart/form-data; boundary=$boundary',
    );
    if (result.status != 201) throw StateError('No se guardó la imagen');
  }

  Future<List<Map<String, dynamic>>> requests({bool offers = false}) async {
    final rows = await _get(
      offers ? 'requests/opportunities' : 'requests',
      token: _requireToken(),
    );
    return (rows as List).cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> quotes({String? requestId}) async {
    final data = await _get(
      requestId == null
          ? 'quotes'
          : 'quotes/request/${Uri.encodeComponent(requestId)}',
      token: _requireToken(),
    );
    return (data as List).cast<Map<String, dynamic>>();
  }

  Future<void> sendQuote(String id, Map<String, dynamic> body) async {
    final response = await _request(
      'PUT',
      '${_api}quotes/request/${Uri.encodeComponent(id)}',
      token: _requireToken(),
      body: body,
    );
    if (response.status == 409) {
      throw StateError(
        'Ya cotizaste o cambió tu elegibilidad o la vigencia. Actualizá para comprobarlo.',
      );
    }
    if (response.status != 200) {
      throw StateError('Revisá los importes, las condiciones y la vigencia.');
    }
  }

  Future<List<Map<String, dynamic>>> bookings() async =>
      ((await _get('bookings', token: _requireToken())) as List)
          .cast<Map<String, dynamic>>();
  Future<Map<String, dynamic>> booking(String id) async => (await _get(
    'bookings/${Uri.encodeComponent(id)}',
    token: _requireToken(),
  )) as Map<String, dynamic>;
  Future<Map<String, dynamic>> bookingAction(
    String path, [
    Map<String, dynamic>? body,
  ]) async {
    final result = await _request(
      'POST',
      _api + path,
      token: _requireToken(),
      body: body,
    );
    if (result.status != 200) {
      throw StateError(
        result.status == 403
            ? 'Revisá el permiso, el correo verificado y el teléfono +502.'
            : 'Acción no disponible. Actualizá la visita y verificá el estado o el PIN.',
      );
    }
    return result.body as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> communication(
    String? bookingId, {
    String? before,
  }) async {
    final path = bookingId == null
        ? 'notifications'
        : 'bookings/${Uri.encodeComponent(bookingId)}/conversation';
    final result = await _get(
      path + (before == null ? '' : '?before=${Uri.encodeComponent(before)}'),
      token: _requireToken(),
    );
    return result as Map<String, dynamic>;
  }

  Future<void> postCommunication(
    String bookingId,
    String action,
    Map<String, dynamic> body,
  ) async {
    final result = await _request(
      'POST',
      '${_api}bookings/${Uri.encodeComponent(bookingId)}/$action',
      token: _requireToken(),
      body: body,
    );
    if (result.status != 200) {
      throw StateError(switch (result.status) {
        403 => 'El envío entre estas cuentas está bloqueado o la cuenta está inactiva.',
        400 =>
          'Revisá el texto de prueba. Omití direcciones, contacto y códigos.',
        429 => 'Esperá un minuto antes de volver a enviar.',
        _ => 'No se pudo completar la acción. Actualizá la conversación.',
      });
    }
  }

  Future<void> requestBookingEmail() async {
    await _identityRequest('v1/accounts:sendOobCode', {
      'requestType': 'VERIFY_EMAIL',
      'idToken': _requireToken(),
    });
  }

  Future<void> withdrawQuote(String id) async {
    final response = await _request(
      'PUT',
      '${_api}quotes/${Uri.encodeComponent(id)}/withdraw',
      token: _requireToken(),
    );
    if (response.status != 204) {
      throw StateError('Actualizá para comprobar la retirada.');
    }
  }

  Future<void> createRequest(Map<String, dynamic> input) async {
    final result = await _request(
      'POST',
      '${_api}requests',
      token: _requireToken(),
      body: input,
    );
    if (result.status != 201) {
      throw StateError(
        'Revisá el servicio, el horario y la descripción sin datos privados.',
      );
    }
  }

  Future<void> changeRequest(String id, String action) async {
    if (!['publish', 'cancel'].contains(action)) throw ArgumentError();
    final result = await _request(
      'PUT',
      '${_api}requests/$id/$action',
      token: _requireToken(),
    );
    if (result.status == 403) {
      throw StateError(
        'Verificá el teléfono de prueba +502 antes de publicar.',
      );
    }
    if (result.status != 204) {
      throw StateError('Actualizá la solicitud y revisá el horario.');
    }
  }

  Future<Uint8List> requestPhoto(String id, String photo) async {
    final result = await _request(
      'GET',
      '${_api}requests/$id/photos/$photo',
      token: _requireToken(),
      readBinary: true,
    );
    if (result.status != 200) throw StateError('Foto no disponible');
    return result.body as Uint8List;
  }

  Future<void> deleteRequestPhoto(String id, String photo) async {
    final result = await _request(
      'DELETE',
      '${_api}requests/$id/photos/$photo',
      token: _requireToken(),
    );
    if (result.status != 204) throw StateError('Foto no disponible');
  }

  Future<String> beginRequestPhone(String phone) async {
    if (!RegExp(r'^\+502[0-9]{8}$').hasMatch(phone)) {
      throw StateError('Número de prueba inválido');
    }
    final response = await _identityRequest(
      'v1/accounts:sendVerificationCode',
      {'phoneNumber': phone},
    );
    return response['sessionInfo'] as String;
  }

  Future<void> confirmRequestPhone(String session, String code) async {
    final token = _requireToken();
    final response = await _identityRequest(
      'v1/accounts:signInWithPhoneNumber',
      {'sessionInfo': session, 'code': code, 'idToken': token},
    );
    if (_token != token) throw StateError('La sesión cambió');
    await _activate(response['idToken'] as String, false);
  }

  Future<Verification?> verification() async {
    final response = await _request(
      'GET',
      '${_api}provider/me/verification',
      token: _requireToken(),
    );
    if (response.status != 200) {
      throw StateError('No se pudo consultar tu expediente.');
    }
    final data = response.body['current'] as Map<String, dynamic>?;
    if (data == null) return null;
    return (
      status: data['status'] as String,
      reason: data['reason'] as String?,
      expiresAt: DateTime.tryParse(data['expiresAt'] as String? ?? '')
          ?.toLocal(),
    );
  }

  Future<void> submitVerification(String requestId) async {
    final token = _requireToken();
    const path = '${_api}provider/me/verification';
    final template = await _request(
      'GET',
      '$path/sample',
      token: token,
      readBinary: true,
    );
    if (template.status != 200) {
      throw StateError('Ficha de prueba no disponible.');
    }
    final boundary = 'siryaxis-$requestId';
    final data = BytesBuilder()
      ..add(
        utf8.encode(
          '--$boundary\r\nContent-Disposition: form-data; name="consentVersion"\r\n\r\nverificacion-demo-v1\r\n'
          '--$boundary\r\nContent-Disposition: form-data; name="requestId"\r\n\r\n$requestId\r\n'
          '--$boundary\r\nContent-Disposition: form-data; name="evidence"; filename="ficha.txt"\r\nContent-Type: text/plain\r\n\r\n',
        ),
      )
      ..add(template.body as Uint8List)
      ..add(utf8.encode('\r\n--$boundary--\r\n'));
    final result = await _request(
      'POST',
      path,
      token: token,
      binary: data.takeBytes(),
      contentType: 'multipart/form-data; boundary=$boundary',
    );
    if (result.status != 200) {
      final message = result.body is Map ? result.body['message'] : null;
      throw StateError(
        message is String ? message : 'No se pudo enviar la ficha.',
      );
    }
  }

  Future<AppealPage> appeals({String? after}) async {
    final url = Uri.parse('${_api}provider/me/appeals')
        .replace(queryParameters: after == null ? null : {'after': after});
    final result = await _request(
      'GET',
      url.toString(),
      token: _requireToken(),
    );
    if (result.status != 200) {
      throw StateError('No se pudieron consultar tus apelaciones.');
    }
    final data = result.body as Map<String, dynamic>;
    return (
      items: (data['items'] as List)
          .cast<Map<String, dynamic>>()
          .map(
            (row) => (
              id: row['id'] as String,
              caseId: row['caseId'] as String,
              state: row['state'] as String,
              adverse: row['adverse'] as String,
              reason: row['reason'] as String,
              resolutionReason: row['resolutionReason'] as String?,
              deadline: DateTime.parse(row['deadline'] as String).toLocal(),
            ),
          )
          .toList(),
      next: data['next'] as String?,
    );
  }

  Future<Map<String, dynamic>> membership({
    String? action,
    String? version,
  }) async {
    final result = await _request(
      action == null ? 'GET' : 'PUT',
      '${_api}provider/me/membership${action == null ? '' : '/simulation'}',
      token: _requireToken(),
      body: action == null
          ? null
          : {'action': action, 'version': version, 'requestId': newRequestId()},
    );
    if (result.status != 200) {
      throw StateError(
        result.status == 404
            ? 'Guardá tu perfil de proveedor primero.'
            : 'Actualizá para comprobar la vigencia antes de reintentar.',
      );
    }
    return result.body as Map<String, dynamic>;
  }

  Future<void> openAppeal(String id) async {
    final response = await _request(
      'PUT',
      '${_api}provider/me/appeals/${Uri.encodeComponent(id)}',
      token: _requireToken(),
    );
    if (response.status != 204) {
      throw StateError(
        response.status == 409
            ? 'Venció el plazo para apelar.'
            : 'No se pudo presentar la apelación.',
      );
    }
  }

  Future<Uint8List> providerPhoto(String url) async {
    final uri = Uri.parse(url);
    if (uri.hasScheme ||
        uri.hasAuthority ||
        !uri.path.startsWith('/api/v1/provider/me/photos/')) {
      throw StateError('Enlace inválido');
    }
    final result = await _request(
      'GET',
      'http://10.0.2.2:3001$url',
      token: _requireToken(),
      readBinary: true,
    );
    if (result.status != 200) throw StateError('Imagen no disponible');
    return result.body as Uint8List;
  }

  Future<void> removeProviderPhoto(String id) async {
    final result = await _request(
      'DELETE',
      '${_api}provider/me/photos/${Uri.encodeComponent(id)}',
      token: _requireToken(),
    );
    if (result.status != 204) throw StateError('No se pudo retirar la imagen');
  }
}
