import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { getApp } from "firebase-admin/app";

// Reutiliza la sesión con MFA comprobada en el recorrido de catálogo.
export async function verifyReviewerPilot({
  api,
  owner,
  uid,
  firstFactor,
  bearer,
  browserCookie,
}) {
  const queue = "/api/v1/admin/verifications",
    path = "/api/v1/provider/me/verification";
  const check = async (req, expected) => {
    const res = await req;
    assert.equal(
      res.status,
      expected,
      req.method + " " + new URL(req.url).pathname,
    );
    return res;
  };
  const auth = getAuth(getApp("siryaxis-auth"));
  const email = "verification-" + randomUUID() + "@example.invalid";
  const password = randomBytes(18).toString("hex");
  const person = await auth.createUser({
    email,
    password,
    emailVerified: true,
  });
  const profiles = [];
  const grant = (value) =>
    owner.query(
      "UPDATE siryaxis.client_account SET verification_reviewer=$1 WHERE uid=$2",
      [value, uid],
    );
  async function login() {
    const res = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      },
    );
    assert.equal(res.status, 200);
    return "Bearer " + (await res.json()).idToken;
  }
  async function profile(account) {
    const [row] = await owner.query(
      "INSERT INTO siryaxis.provider_profile(owner_uid,display_name,bio,base_municipality_code) VALUES($1,'Prueba T11','','0135') RETURNING id",
      [account],
    );
    profiles.push(row.id);
    return row.id;
  }
  try {
    await check(api.get(queue), 401);
    await check(api.get(queue).set("Authorization", bearer), 403); // solo catálogo
    await grant(true);
    await check(api.get(queue).set("Authorization", firstFactor), 403);
    let applicant = await login();
    await check(
      api
        .post("/api/v1/auth/register")
        .set("Authorization", applicant)
        .send({ termsVersion: "demo-v1" }),
      200,
    );
    const template = await check(
      api.get(path + "/sample").set("Authorization", applicant),
      200,
    );
    const sample = Buffer.from(template.text);
    const send = (key, document = sample, consent = "verificacion-demo-v1") =>
      api
        .post(path)
        .set("Authorization", applicant)
        .field("requestId", key)
        .field("consentVersion", consent)
        .attach("evidence", document, {
          filename: "sintetica.txt",
          contentType: "text/plain",
        });
    await check(send(randomUUID()), 403);
    await auth.updateUser(person.uid, { phoneNumber: "+50255550179" });
    applicant = await login();
    await check(send(randomUUID()), 409);
    const providerId = await profile(person.uid);
    await check(send(randomUUID(), Buffer.from("archivo diferente")), 400);
    await check(send(randomUUID(), sample, "otro"), 400);
    const key = randomUUID();
    const [first, repeat] = await Promise.all([
      check(send(key), 200),
      check(send(key), 200),
    ]);
    let id = first.body.id;
    assert.equal(repeat.body.id, id);
    await check(send(randomUUID()), 409);
    const own = async () =>
      (await check(api.get(path).set("Authorization", applicant), 200)).body
        .current;
    assert.equal((await own()).status, "pendiente");
    const selfProvider = await profile(uid);
    const [selfCase] = await owner.query(
      "INSERT INTO siryaxis.verification_case(provider_id,request_id,consent_version) VALUES($1,$2,'verificacion-demo-v1') RETURNING id",
      [selfProvider, randomUUID()],
    );
    const decision = (caseId, body) =>
      api
        .put(queue + "/" + caseId + "/decision")
        .set("Authorization", bearer)
        .send(body);
    const start = { status: "en_revision", reason: "inicio_revision" };
    const reject = { status: "rechazado", reason: "evidencia_demo_incompleta" };
    const approve = {
      status: "aprobado",
      reason: "evidencia_demo_conforme",
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    };
    const evidence = () => api.get(queue + "/" + id + "/evidence");
    const visible = async () =>
      (
        await owner.query(
          "SELECT 1 FROM siryaxis.verified_provider WHERE provider_id=$1",
          [providerId],
        )
      ).length;
    const page = (await check(api.get(queue).set("Cookie", browserCookie), 200))
      .body;
    assert.ok(page.items.some((row) => row.id === id));
    assert.ok(!page.items.some((row) => row.id === selfCase.id));
    await check(decision(selfCase.id, start), 404);
    await check(api.get(queue).set("Authorization", applicant), 403);
    await check(evidence(), 401);
    await check(evidence().set("Authorization", bearer), 404);
    await check(evidence().set("Authorization", applicant), 403);
    await check(
      api
        .put(queue + "/" + id + "/decision")
        .set("Cookie", browserCookie)
        .send(start),
      403,
    );
    await check(decision(id, approve), 409);
    await check(decision(id, start), 200);
    await check(decision(id, reject), 409);
    await grant(false);
    await check(evidence().set("Cookie", browserCookie), 403);
    await grant(true);
    const file = await check(evidence().set("Cookie", browserCookie), 200);
    assert.equal(file.text, template.text);
    assert.equal(file.headers["cache-control"], "no-store");
    await check(decision(id, reject), 200);
    assert.equal((await own()).reason, reject.reason);
    assert.equal(await visible(), 0);
    await check(evidence().set("Authorization", bearer), 404);
    id = (await check(send(randomUUID()), 200)).body.id;
    await check(decision(id, start), 200);
    await check(evidence().set("Authorization", bearer), 200);
    await check(decision(id, approve), 200);
    await check(decision(id, approve), 200);
    assert.equal(await visible(), 1);
    await grant(false);
    await check(api.get(queue).set("Cookie", browserCookie), 403);
    await check(
      decision(id, {
        status: "revocado",
        reason: "revision_posterior_inconsistente",
      }),
      403,
    );
    await grant(true);
    await check(
      decision(id, {
        status: "revocado",
        reason: "revision_posterior_inconsistente",
      }),
      200,
    );
    assert.equal(await visible(), 0);
    id = (await check(send(randomUUID()), 200)).body.id;
    await check(decision(id, start), 200);
    await check(evidence().set("Authorization", bearer), 200);
    await check(decision(id, approve), 200);
    await owner.query(
      "UPDATE siryaxis.verification_case SET expires_at=clock_timestamp() WHERE id=$1",
      [id],
    );
    assert.equal((await own()).status, "expirado");
    assert.equal(await visible(), 0);
    const [audit] = await owner.query(
      "SELECT count(*)::int AS count FROM siryaxis.verification_audit WHERE case_id=$1 AND actor_uid=$2 AND action='lectura_ficha'",
      [id, uid],
    );
    assert.equal(audit.count, 1);
    const [privileges] =
      await owner.query(`SELECT has_column_privilege('siryaxis_app','siryaxis.client_account','verification_reviewer','UPDATE') AS grant,
      has_column_privilege('siryaxis_app','siryaxis.client_account','verification_reviewer','INSERT') AS self_grant,
      has_table_privilege('siryaxis_app','siryaxis.verification_audit','DELETE') AS erase,
      has_table_privilege('siryaxis_app','siryaxis.verification_audit','UPDATE') AS rewrite`);
    assert.deepEqual(privileges, {
      grant: false,
      self_grant: false,
      erase: false,
      rewrite: false,
    });
  } finally {
    try {
      await owner.transaction(async (db) => {
        await db.query(
          "DELETE FROM siryaxis.verification_audit WHERE actor_uid=ANY($1)",
          [[uid, person.uid]],
        );
        await db.query(
          "DELETE FROM siryaxis.verification_evidence WHERE case_id IN (SELECT id FROM siryaxis.verification_case WHERE provider_id=ANY($1))",
          [profiles],
        );
        await db.query(
          "DELETE FROM siryaxis.verification_case WHERE provider_id=ANY($1)",
          [profiles],
        );
        await db.query(
          "DELETE FROM siryaxis.provider_profile WHERE id=ANY($1)",
          [profiles],
        );
        await db.query("DELETE FROM siryaxis.client_account WHERE uid=$1", [
          person.uid,
        ]);
        await db.query(
          "UPDATE siryaxis.client_account SET verification_reviewer=false WHERE uid=$1",
          [uid],
        );
      });
    } finally {
      await auth.deleteUser(person.uid);
    }
  }
}
