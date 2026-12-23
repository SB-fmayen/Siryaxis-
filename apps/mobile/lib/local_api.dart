import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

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
      final response = await request.close().timeout(
        const Duration(seconds: 5),
      );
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
}
