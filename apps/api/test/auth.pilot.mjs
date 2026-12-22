import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import request from "supertest";
import { DataSource } from "typeorm";
import { AppModule } from "../dist/app.module.js";
import { databaseOptions } from "../dist/database/database.config.js";
import {
  IdentityService,
  pilotEnabled,
  PROJECT,
} from "../dist/auth/identity.service.js";

const origin = "http://127.0.0.1:" + (process.env.PORT ?? "3001");
const emulator = "http://127.0.0.1:9099";
async function post(action, body) {
  return identityRequest("v1/accounts:" + action, body);
}
async function identityRequest(route, body) {
  const result = await fetch(
    emulator + "/identitytoolkit.googleapis.com/" + route + "?key=demo",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  assert.ok(result.ok, route + " HTTP " + result.status);
  return result.json();
}
async function message(collection, match) {
  const response = await fetch(
    emulator + "/emulator/v1/projects/" + PROJECT + "/" + collection,
  );
  assert.equal(response.status, 200);
  const record = (await response.json())[collection].findLast(match);
  assert.ok(record, "Mensaje de demostración disponible");
  return record;
}
test("la edición del catálogo exige cuenta activa, permiso vigente y MFA", async () => {
  assert.equal(pilotEnabled(), true);
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  const owner = new DataSource(databaseOptions("owner"));
  let uid;
  try {
    await owner.initialize();
    await owner.runMigrations();
    await app.init();
    const identity = app.get(IdentityService);
    const api = request(app.getHttpServer());
    const permission = () => api.get("/api/v1/auth/permissions/catalog-edit");
    const access = async (req, expected) =>
      assert.equal((await req).status, expected);
    await access(permission(), 401);
    const email = "mfa-" + randomUUID() + "@example.invalid";
    const creds = {
      email,
      password: randomBytes(24).toString("hex"),
      returnSecureToken: true,
    };
    const created = await post("signUp", creds);
    uid = created.localId;
    await post("sendOobCode", {
      requestType: "VERIFY_EMAIL",
      idToken: created.idToken,
    });
    const verification = await message(
      "oobCodes",
      (r) => r.email === email && r.requestType === "VERIFY_EMAIL",
    );
    await post("update", { oobCode: verification.oobCode });
    const { idToken } = await post("signInWithPassword", creds);
    const firstFactor = "Bearer " + idToken;
    await access(
      api
        .post("/api/v1/auth/register")
        .set("Authorization", firstFactor)
        .send({ termsVersion: "demo-v1" }),
      200,
    );
    const setPermission = (value) =>
      owner.query(
        "UPDATE siryaxis.client_account SET catalog_editor=$1 WHERE uid=$2",
        [value, uid],
      );
    await setPermission(true);
    await access(permission().set("Authorization", firstFactor), 403);
    await setPermission(false);
    const phoneNumber = "+50255550124";
    const enrollment = await identityRequest(
      "v2/accounts/mfaEnrollment:start",
      { idToken, phoneEnrollmentInfo: { phoneNumber } },
    );
    async function phoneVerification(sessionInfo) {
      const sms = await message(
        "verificationCodes",
        (r) => r.phoneNumber === phoneNumber && r.sessionInfo === sessionInfo,
      );
      return { sessionInfo, code: sms.code };
    }
    await identityRequest("v2/accounts/mfaEnrollment:finalize", {
      idToken,
      phoneVerificationInfo: await phoneVerification(
        enrollment.phoneSessionInfo.sessionInfo,
      ),
    });
    const pending = await post("signInWithPassword", creds);
    assert.ok(
      !pending.idToken && !pending.refreshToken && pending.mfaPendingCredential,
      "El primer factor solo inicia el desafío",
    );
    const challenge = {
      mfaPendingCredential: pending.mfaPendingCredential,
      mfaEnrollmentId: pending.mfaInfo[0].mfaEnrollmentId,
    };
    const started = await identityRequest("v2/accounts/mfaSignIn:start", {
      ...challenge,
      phoneSignInInfo: {},
    });
    const phoneVerificationInfo = await phoneVerification(
      started.phoneResponseInfo.sessionInfo,
    );
    await assert.rejects(
      identityRequest("v2/accounts/mfaSignIn:finalize", {
        ...challenge,
        phoneVerificationInfo: {
          ...phoneVerificationInfo,
          code: phoneVerificationInfo.code === "000000" ? "000001" : "000000",
        },
      }),
      /mfaSignIn:finalize HTTP 400/,
    );
    const completed = await identityRequest("v2/accounts/mfaSignIn:finalize", {
      ...challenge,
      phoneVerificationInfo,
    });
    const verified = await identity.verify(completed.idToken, false);
    assert.ok(verified.uid === created.localId);
    assert.equal(verified.firebase.sign_in_second_factor, "phone");
    const cookie = await identity.session(completed.idToken);
    const webSession = await identity.verify(cookie, true);
    assert.ok(webSession.uid === created.localId);
    assert.equal(webSession.firebase.sign_in_second_factor, "phone");
    const mobile = () =>
      permission().set("Authorization", "Bearer " + completed.idToken);
    const browser = () =>
      permission().set("Cookie", "__Host-siryaxis=" + cookie);
    await access(mobile(), 403);
    await setPermission(true);
    await access(mobile(), 204);
    await access(browser(), 204);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='suspendida' WHERE uid=$1",
      [uid],
    );
    await access(browser(), 403);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='activa' WHERE uid=$1",
      [uid],
    );
    await setPermission(false);
    await access(browser(), 403);
    await access(mobile(), 403);
  } finally {
    try {
      if (uid)
        await owner.query("DELETE FROM siryaxis.client_account WHERE uid=$1", [
          uid,
        ]);
    } finally {
      await app.close();
      if (owner.isInitialized) await owner.destroy();
    }
  }
});
test("piloto local: identidad, recuperación, aceptación, sesiones, suspensión y cierre global", async () => {
  assert.equal(pilotEnabled(), true);
  const owner = await new DataSource(databaseOptions("owner")).initialize();
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  let uid;
  try {
    await owner.runMigrations();
    const [permissions] = await owner.query(`
      SELECT
        has_column_privilege('siryaxis_app', 'siryaxis.client_account', 'catalog_editor', 'INSERT') AS insert_editor,
        has_column_privilege('siryaxis_app', 'siryaxis.client_account', 'catalog_editor', 'UPDATE') AS update_editor,
        has_column_privilege('siryaxis_app', 'siryaxis.client_account', 'role', 'INSERT') AS insert_role,
        has_column_privilege('siryaxis_app', 'siryaxis.client_account', 'role', 'UPDATE') AS update_role,
        has_column_privilege('siryaxis_app', 'siryaxis.client_account', 'status', 'UPDATE') AS update_status
    `);
    assert.deepEqual(permissions, {
      insert_role: false,
      insert_editor: false,
      update_editor: false,
      update_role: false,
      update_status: false,
    });
    await app.init();
    const api = request(app.getHttpServer());
    const path = "/api/v1/auth/";
    const httpStatus = async (req, expected) => {
      const res = await req;
      // Comparar solo códigos para no imprimir encabezados o tokens ante un fallo.
      assert.equal(
        res.status,
        expected,
        req.method + " " + new URL(req.url).pathname,
      );
      return res;
    };
    const email = "demo-" + randomUUID() + "@example.invalid";
    const password = randomBytes(24).toString("hex");
    const creds = { email, password, returnSecureToken: true };
    const created = await post("signUp", creds);
    uid = created.localId;
    await post("sendOobCode", {
      requestType: "VERIFY_EMAIL",
      idToken: created.idToken,
    });
    const verify = await message(
      "oobCodes",
      (r) => r.email === email && r.requestType === "VERIFY_EMAIL",
    );
    await post("update", { oobCode: verify.oobCode });
    await post("sendOobCode", { requestType: "PASSWORD_RESET", email });
    const reset = await message(
      "oobCodes",
      (r) => r.email === email && r.requestType === "PASSWORD_RESET",
    );
    creds.password = randomBytes(24).toString("hex");
    await post("resetPassword", {
      oobCode: reset.oobCode,
      newPassword: creds.password,
    });
    const first = await post("signInWithPassword", creds);
    const second = await post("signInWithPassword", creds);
    const auth = "Bearer " + first.idToken;
    const me = () => api.get(path + "me").set("Authorization", auth);
    const register = (body) =>
      api
        .post(path + "register")
        .set("Authorization", auth)
        .send(body);
    await httpStatus(api.get(path + "me"), 401);
    await httpStatus(
      api.get(path + "me").set("Authorization", "Bearer invalida"),
      401,
    );
    await httpStatus(me(), 403);
    await httpStatus(register({ termsVersion: "demo-v1", role: "admin" }), 400);
    await httpStatus(register({ termsVersion: "antigua" }), 400);
    await Promise.all([
      httpStatus(register({ termsVersion: "demo-v1" }), 200),
      httpStatus(register({ termsVersion: "demo-v1" }), 200),
    ]);
    const registered = await httpStatus(me(), 200);
    assert.deepEqual(registered.body, {
      role: "cliente",
      termsVersion: "demo-v1",
      emailVerified: true,
      phone502: false,
    });
    const phoneNumber = "+50255550123";
    const challenge = await post("sendVerificationCode", { phoneNumber });
    const sms = await message(
      "verificationCodes",
      (r) =>
        r.phoneNumber === phoneNumber &&
        r.sessionInfo === challenge.sessionInfo,
    );
    await assert.rejects(
      post("signInWithPhoneNumber", {
        sessionInfo: challenge.sessionInfo,
        code: sms.code === "000000" ? "000001" : "000000",
        idToken: first.idToken,
      }),
      /signInWithPhoneNumber HTTP 400/,
    );
    const linked = await post("signInWithPhoneNumber", {
      sessionInfo: challenge.sessionInfo,
      code: sms.code,
      idToken: first.idToken,
    });
    assert.equal(
      (
        await httpStatus(
          api.get(path + "me").set("Authorization", "Bearer " + linked.idToken),
          200,
        )
      ).body.phone502,
      true,
    );
    const login = () => api.post(path + "session").set("Authorization", auth);
    await httpStatus(login(), 403);
    const session = await httpStatus(
      login().set("Origin", origin).set("X-Siryaxis-Request", "session"),
      204,
    );
    const header = session.headers["set-cookie"][0];
    for (const attr of [
      "HttpOnly",
      "Secure",
      "SameSite=Strict",
      "Max-Age=86400",
      "Path=/",
    ])
      assert.ok(header.includes(attr), attr);
    const cookie = header.split(";")[0];
    const browser = () => api.get(path + "me").set("Cookie", cookie);
    await httpStatus(browser(), 200);
    await httpStatus(me().set("Cookie", cookie), 401);
    const realNow = Date.now;
    try {
      Date.now = () => realNow() + 25 * 60 * 60 * 1000;
      await httpStatus(browser(), 401);
      await httpStatus(me(), 401);
    } finally {
      Date.now = realNow;
    }
    await owner.query(
      "UPDATE siryaxis.client_account SET status='suspendida' WHERE uid=$1",
      [uid],
    );
    await httpStatus(me(), 403);
    await httpStatus(browser(), 403);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='activa' WHERE uid=$1",
      [uid],
    );
    const logout = () => api.post(path + "logout").set("Cookie", cookie);
    await httpStatus(
      logout()
        .set("Origin", "https://example.invalid")
        .set("X-Siryaxis-Request", "session"),
      403,
    );
    await httpStatus(
      logout().set("Origin", origin).set("X-Siryaxis-Request", "session"),
      204,
    );
    await httpStatus(browser(), 401);
    await httpStatus(
      api.get(path + "me").set("Authorization", "Bearer " + second.idToken),
      401,
    );
  } finally {
    if (uid)
      await owner.query("DELETE FROM siryaxis.client_account WHERE uid=$1", [
        uid,
      ]);
    await app.close();
    await owner.destroy();
  }
});
