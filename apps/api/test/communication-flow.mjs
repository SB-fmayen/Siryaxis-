import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function verifyCommunication({
  api,
  authorize,
  check,
  outbox,
  client,
  provider,
  outsider,
  visits,
}) {
  const path = (id) => "/api/v1/bookings/" + id;
  const [first, second] = visits;
  const get = (person, id = first) =>
    authorize(api.get(path(id) + "/conversation"), person);
  const inbox = (person) => authorize(api.get("/api/v1/notifications"), person);
  const post = (person, action, input, id = first) =>
    authorize(api.post(path(id) + "/" + action), person).send(input);
  const message = {
    operationId: randomUUID(),
    text: "La visita de prueba quedó registrada.",
  };
  await check(api.get(path(first) + "/conversation"), 401);
  await check(api.get("/api/v1/notifications"), 401);
  await check(get(outsider), 404);
  for (const [action, body] of [
    ["messages", message],
    ["block", {}],
    ["reports", { reason: "seguridad" }],
  ])
    await check(post(outsider, action, body), 404);
  await check(
    authorize(api.get(path(first) + "/conversation?before=abc"), client),
    400,
  );
  await check(
    post(client, "messages", { ...message, text: "Mi PIN es de prueba" }),
    400,
  );
  await check(
    post(client, "messages", { ...message, recipient: outsider.uid }),
    400,
  );
  await check(post(client, "block", { recipient: outsider.uid }), 400);
  const send = () => check(post(client, "messages", message), 200);
  const [a, b] = await Promise.all([send(), send()]);
  assert.equal(a.body.id, b.body.id);
  await check(
    post(client, "messages", { ...message, text: "Otro contenido." }),
    409,
  );
  await check(
    post(provider, "messages", {
      operationId: randomUUID(),
      text: "Recibido, gracias.",
    }),
    200,
  );
  const history = (await check(get(provider), 200)).body;
  assert.deepEqual(
    history.messages.map((m) => m.mine),
    [false, true],
  );
  assert.equal(history.messages[0].text, message.text);
  assert.deepEqual((await check(get(client, second), 200)).body.messages, []);
  await Promise.all([outbox.deliverBatch(), outbox.deliverBatch()]);
  await outbox.deliverBatch();
  for (const person of [client, provider]) {
    const { notices } = (await check(inbox(person), 200)).body;
    assert.equal(notices.length, 1);
    assert.equal(notices[0].bookingId, first);
    assert.deepEqual(Object.keys(notices[0]).sort(), ["at", "bookingId", "id"]);
  }
  assert.deepEqual((await check(inbox(outsider), 200)).body.notices, []);
  const pageIds = [];
  for (let i = 0; i < 51; i++) {
    const result = await check(
      post(
        i < 30 ? client : provider,
        "messages",
        { operationId: randomUUID(), text: "Mensaje de historial " + i },
        second,
      ),
      200,
    );
    pageIds.push(result.body.id);
  }
  await check(
    post(
      client,
      "messages",
      { operationId: randomUUID(), text: "Prueba de límite" },
      second,
    ),
    429,
  );
  const recent = (await check(get(provider, second), 200)).body;
  assert.deepEqual(
    recent.messages.map((x) => x.id),
    pageIds.slice(1),
  );
  const older = (
    await check(
      authorize(
        api.get(path(second) + "/conversation?before=" + recent.before),
        provider,
      ),
      200,
    )
  ).body;
  assert.deepEqual(
    older.messages.map((x) => x.id),
    pageIds.slice(0, 1),
  );
  assert.equal(older.before, null);
  await Promise.all([
    check(post(client, "block", {}, second), 200),
    check(post(client, "block", {}, second), 200),
  ]);
  for (const id of visits)
    for (const person of [client, provider]) {
      assert.equal((await check(get(person, id), 200)).body.blocked, true);
      await check(
        post(
          person,
          "messages",
          { operationId: randomUUID(), text: "Mensaje posterior." },
          id,
        ),
        403,
      );
    }
  assert.equal((await send()).body.id, a.body.id);
  assert.equal((await check(get(client), 200)).body.messages.length, 2);
  await check(post(client, "reports", { reason: "inventado" }), 400);
  const file = (person) =>
    check(post(person, "reports", { reason: "seguridad" }), 200);
  const [one, retry] = await Promise.all([file(client), file(client)]);
  assert.equal(one.body.id, retry.body.id);
  assert.deepEqual((await check(get(provider), 200)).body.reports, []);
  const two = await file(provider);
  assert.notEqual(one.body.id, two.body.id);
  for (const [person, id] of [
    [client, one.body.id],
    [provider, two.body.id],
  ]) {
    const own = (await check(get(person), 200)).body.reports;
    assert.deepEqual(
      own.map((r) => r.id),
      [id],
    );
  }
}
