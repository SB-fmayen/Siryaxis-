import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";

export async function createAppealReviewer(auth, owner, cleanup) {
  const phoneNumber = "+50255550176",
    email = "appeal-" + randomUUID() + "@example.invalid",
    password = randomBytes(18).toString("hex");
  const user = await auth.createUser({ email, password, emailVerified: true });
  cleanup.push(user.uid);
  const host = "http://127.0.0.1:9099";
  async function post(path, body) {
    const response = await fetch(
      host + "/identitytoolkit.googleapis.com/" + path + "?key=demo",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    assert.equal(response.status, 200, path);
    return response.json();
  }
  async function sms(sessionInfo) {
    const response = await fetch(
      host + "/emulator/v1/projects/demo-siryaxis/verificationCodes",
    );
    const { verificationCodes } = await response.json();
    const row = verificationCodes.findLast(
      (x) => x.phoneNumber === phoneNumber && x.sessionInfo === sessionInfo,
    );
    assert.ok(row);
    return { sessionInfo, code: row.code };
  }
  const login = () =>
    post("v1/accounts:signInWithPassword", {
      email,
      password,
      returnSecureToken: true,
    });
  const { idToken } = await login();
  const enrollment = await post("v2/accounts/mfaEnrollment:start", {
    idToken,
    phoneEnrollmentInfo: { phoneNumber },
  });
  await post("v2/accounts/mfaEnrollment:finalize", {
    idToken,
    phoneVerificationInfo: await sms(enrollment.phoneSessionInfo.sessionInfo),
  });
  const pending = await login();
  const challenge = {
    mfaPendingCredential: pending.mfaPendingCredential,
    mfaEnrollmentId: pending.mfaInfo[0].mfaEnrollmentId,
  };
  const started = await post("v2/accounts/mfaSignIn:start", {
    ...challenge,
    phoneSignInInfo: {},
  });
  const signed = await post("v2/accounts/mfaSignIn:finalize", {
    ...challenge,
    phoneVerificationInfo: await sms(started.phoneResponseInfo.sessionInfo),
  });
  await owner.query(
    "INSERT INTO siryaxis.client_account(uid,terms_version,verification_reviewer) VALUES($1,'demo-v1',true)",
    [user.uid],
  );
  return { token: "Bearer " + signed.idToken, uid: user.uid };
}

export async function verifyAppeal(
  { api, owner, runtime, applicant, original, independent, check, approve },
  caseId,
  rectify,
) {
  const mine = "/api/v1/provider/me/appeals",
    admin = "/api/v1/admin/appeals";
  const appeal = async () =>
    (
      await check(api.get(mine).set("Authorization", applicant), 200)
    ).body.items.find((a) => a.caseId === caseId);
  const initial = await appeal();
  assert.equal(initial.state, "disponible");
  const open = (token) =>
    api.put(mine + "/" + initial.id).set("Authorization", token);
  const read = (token) =>
    api.put(admin + "/" + initial.id + "/review").set("Authorization", token);
  const decide = (token, body) =>
    api
      .put(admin + "/" + initial.id + "/decision")
      .set("Authorization", token)
      .send(body);
  const purge = async () =>
    (
      await runtime.query("SELECT siryaxis.purge_demo_evidence($1) AS count", [
        caseId,
      ])
    )[0].count;
  await check(open(original), 404);
  await check(open(applicant).send({ reviewer: "demo" }), 400);
  await owner.query(
    "UPDATE siryaxis.verification_appeal SET deadline=clock_timestamp() WHERE id=$1",
    [initial.id],
  );
  await check(open(applicant), 409);
  assert.equal(await purge(), 0);
  // Simular la expiración sin apelación y revertir el borrado de esta única ficha de prueba.
  const tx = owner.createQueryRunner();
  await tx.connect();
  await tx.startTransaction();
  try {
    await tx.query(
      "UPDATE siryaxis.verification_appeal SET deadline=clock_timestamp()-interval '720 hours' WHERE id=$1",
      [initial.id],
    );
    const [row] = await tx.query(
      "SELECT siryaxis.purge_demo_evidence($1) AS count",
      [caseId],
    );
    assert.equal(row.count, 1);
  } finally {
    await tx.rollbackTransaction();
    await tx.release();
  }
  await owner.query(
    "UPDATE siryaxis.verification_appeal SET deadline=clock_timestamp()+interval '1 day' WHERE id=$1",
    [initial.id],
  );
  await Promise.all([check(open(applicant), 204), check(open(applicant), 204)]);
  assert.equal((await appeal()).state, "abierta");
  await owner.query(
    "UPDATE siryaxis.verification_appeal SET deadline=clock_timestamp()-interval '100 days' WHERE id=$1",
    [initial.id],
  );
  assert.equal(await purge(), 0);
  const queue = async (token) =>
    (await check(api.get(admin).set("Authorization", token), 200)).body.items;
  assert.ok(!(await queue(original)).some((a) => a.id === initial.id));
  assert.ok((await queue(independent.token)).some((a) => a.id === initial.id));
  await check(read(original), 404);
  await check(read(applicant), 403);
  const decision = rectify
    ? approve
    : { status: "rechazado", reason: "evidencia_demo_incompleta" };
  await check(decide(independent.token, decision), 404);
  const response = await check(read(independent.token), 200);
  assert.match(response.body.evidence, /SIRYAXIS QA/);
  await owner.query(
    "UPDATE siryaxis.client_account SET verification_reviewer=false WHERE uid=$1",
    [independent.uid],
  );
  await check(decide(independent.token, decision), 403);
  await owner.query(
    "UPDATE siryaxis.client_account SET verification_reviewer=true WHERE uid=$1",
    [independent.uid],
  );
  await Promise.all([
    check(decide(independent.token, decision), 204),
    check(decide(independent.token, decision), 204),
  ]);
  assert.equal((await appeal()).state, rectify ? "rectificada" : "confirmada");
  assert.equal((await appeal()).resolutionReason, decision.reason);
  await check(read(independent.token), 404);
  assert.equal(await purge(), 0);
  await owner.query(
    "UPDATE siryaxis.verification_appeal SET resolved_at=clock_timestamp()-interval '720 hours' WHERE id=$1",
    [initial.id],
  );
  assert.equal(await purge(), 1);
  assert.equal(await purge(), 0);
  const [trace] = await owner.query(
    "SELECT evidence_purged_at IS NOT NULL AS marked,EXISTS(SELECT 1 FROM siryaxis.verification_evidence WHERE case_id=$1) AS bytes, (SELECT count(*)::int FROM siryaxis.verification_audit WHERE case_id=$1 AND action IN ('apelacion_confirmada','apelacion_rectificada')) AS decisions FROM siryaxis.verification_case WHERE id=$1",
    [caseId],
  );
  assert.deepEqual(trace, { marked: true, bytes: false, decisions: 1 });
}
