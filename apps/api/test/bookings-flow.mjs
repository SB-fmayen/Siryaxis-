import assert from "node:assert/strict";
import { verifyCommunication } from "./communication-flow.mjs";
import { randomUUID } from "node:crypto";

export async function verifyBookings({
  outbox,
  api,
  owner,
  client,
  a,
  competitor,
  outsider,
  first,
  rival,
  order,
  create,
  check,
  authorize,
  requests,
  quotes,
  sendQuote,
  proposal,
  photoInput,
  paidThrough,
}) {
  // A separate request keeps the withdrawal and expiry scenarios independent.
  const bookingRequest = (
    await check(create({ ...order, requestId: randomUUID() }), 201)
  ).body.id;
  const bookingPhotos = requests + "/" + bookingRequest + "/photos";
  const image = (
    await check(
      authorize(api.post(bookingPhotos), client).attach("image", photoInput, {
        filename: "qa.jpg",
        contentType: "image/jpeg",
      }),
      201,
    )
  ).body.id;
  await check(
    authorize(api.put(requests + "/" + bookingRequest + "/publish"), client),
    204,
  );
  const candidates = await Promise.all(
    [a, competitor].map((person) =>
      check(
        sendQuote(
          bookingRequest,
          { ...proposal, operationId: randomUUID() },
          person,
        ),
        200,
      ),
    ),
  );
  const accept = (quoteId) =>
    authorize(api.post(quotes + "/" + quoteId + "/accept"), client);
  const attempts = await Promise.all(candidates.map((q) => accept(q.body.id)));
  assert.deepEqual(attempts.map((result) => result.status).sort(), [200, 409]);
  const winner = attempts.findIndex((result) => result.status === 200);
  const bookingId = attempts[winner].body.id;
  assert.ok(bookingId);
  assert.equal(
    (await check(accept(candidates[winner].body.id), 200)).body.id,
    bookingId,
  );
  const bookings = await owner.query(
    "SELECT id,quote_id FROM siryaxis.booking WHERE request_id=$1",
    [bookingRequest],
  );
  assert.deepEqual(bookings, [
    { id: bookingId, quote_id: candidates[winner].body.id },
  ]);
  const bookedQuotes = (
    await check(
      authorize(api.get(quotes + "/request/" + bookingRequest), client),
      200,
    )
  ).body;
  assert.deepEqual(bookedQuotes.map((q) => q.status).sort(), [
    "aceptada",
    "cerrada",
  ]);
  assert.ok(bookedQuotes.every((q) => !q.comparable));
  const assigned = [a, competitor][winner];
  const otherBidder = [competitor, a][winner];
  const location = "/api/v1/bookings/" + bookingId;
  const detail = async (person) =>
    (await check(authorize(api.get(location), person), 200)).body;
  const apply = (person, version, action, extra = {}) =>
    authorize(api.post(location + "/transitions"), person).send({
      version,
      action,
      ...extra,
    });
  await check(api.get(location), 401);
  await check(authorize(api.get(location), otherBidder), 404);
  await check(authorize(api.get(location), outsider), 404);
  await check(
    authorize(api.put(requests + "/" + bookingRequest + "/cancel"), client),
    409,
  );
  await check(
    authorize(
      api.put(quotes + "/" + candidates[winner].body.id + "/withdraw"),
      assigned,
    ),
    409,
  );
  const list = await check(
    authorize(api.get("/api/v1/bookings"), assigned),
    200,
  );
  assert.deepEqual(
    list.body.map((x) => x.id),
    [bookingId],
  );
  assert.ok(!JSON.stringify(list.body).includes(order.address));
  const accepted = await detail(assigned);
  assert.equal(accepted.address, order.address);
  await check(authorize(api.get(bookingPhotos + "/" + image), assigned), 404);
  await check(authorize(api.get(bookingPhotos + "/" + image), client), 200);
  assert.equal("photos" in accepted, false);
  assert.equal("pin_digest" in accepted, false);
  assert.equal(
    accepted.originalTotal,
    proposal.labor + proposal.materials + proposal.travel + proposal.taxes,
  );
  await owner.query(
    "UPDATE siryaxis.membership_event SET ends_at=now() WHERE provider_id=$1 AND seq=(SELECT max(seq) FROM siryaxis.membership_event WHERE provider_id=$1)",
    [[first.id, rival.id][winner]],
  );
  assert.equal((await detail(assigned)).status, "programada");
  await check(apply(assigned, 1, "pin"), 403);
  await check(apply(client, 1, "llegar", { pin: "000000" }), 403);
  await check(apply(outsider, 1, "pin"), 404);
  const issued = (await check(apply(client, 1, "pin"), 200)).body.pin;
  const wrong = issued === "000000" ? "000001" : "000000";
  for (let version = 2; version < 7; version++)
    await check(apply(assigned, version, "llegar", { pin: wrong }), 409);
  await check(apply(assigned, 7, "llegar", { pin: issued }), 409);
  const newPin = (await check(apply(client, 7, "pin"), 200)).body.pin;
  await check(apply(assigned, 8, "llegar", { pin: newPin }), 200);
  await check(apply(assigned, 9, "llegar", { pin: newPin }), 409);
  assert.equal((await detail(assigned)).address, order.address);
  await check(
    apply(client, 9, "proponer", { total: 20000, reason: "materiales" }),
    403,
  );
  await check(
    apply(assigned, 9, "proponer", { total: 20000, reason: "materiales" }),
    200,
  );
  assert.equal((await detail(client)).total, accepted.originalTotal);
  await check(apply(assigned, 10, "aprobar", { total: 20000 }), 403);
  await check(apply(client, 10, "aprobar", { total: 1 }), 409);
  await check(apply(assigned, 10, "terminar"), 409);
  await check(apply(client, 10, "rechazar"), 200);
  await check(
    apply(assigned, 11, "proponer", { total: 18000, reason: "alcance" }),
    200,
  );
  await check(apply(client, 10, "aprobar", { total: 20000 }), 409);
  await check(apply(client, 12, "aprobar", { total: 18000 }), 200);
  await check(apply(assigned, 13, "terminar"), 200);
  assert.equal((await detail(assigned)).address, null);
  await check(apply(client, 14, "confirmar"), 200);
  const completed = await detail(client);
  assert.equal(completed.total, 18000);
  assert.equal(completed.status, "completada");
  assert.deepEqual(
    completed.history.map((e) => e.version),
    Array.from({ length: 15 }, (_, i) => i + 1),
  );
  assert.ok(completed.history.every((e) => e.actor && e.reason && e.at));
  await check(
    apply(assigned, 15, "proponer", { total: 100, reason: "alcance" }),
    409,
  );
  await owner.query(
    "UPDATE siryaxis.membership_event SET ends_at=now()+interval '1 month' WHERE provider_id=$1 AND seq=(SELECT max(seq) FROM siryaxis.membership_event WHERE provider_id=$1)",
    [[first.id, rival.id][winner]],
  );
  const sharedVisits = [];
  for (const [action, finalState] of [
    ["cancelar", "cancelada"],
    ["disputar", "disputada"],
  ]) {
    const reqId = (
      await check(create({ ...order, requestId: randomUUID() }), 201)
    ).body.id;
    await check(
      authorize(api.put(requests + "/" + reqId + "/publish"), client),
      204,
    );
    const q = (
      await check(
        sendQuote(reqId, { ...proposal, operationId: randomUUID() }),
        200,
      )
    ).body;
    await paidThrough(0);
    await check(accept(q.id), 409);
    await paidThrough(1);
    const visitId = (await check(accept(q.id), 200)).body.id;
    sharedVisits.push(visitId);
    let version = 1;
    if (action === "cancelar") {
      const issue = () =>
        authorize(
          api.post("/api/v1/bookings/" + visitId + "/transitions"),
          client,
        ).send({ action: "pin", version });
      for (; version <= 10; version++) await check(issue(), 200);
      await check(issue(), 429);
    }
    await check(
      authorize(
        api.post("/api/v1/bookings/" + visitId + "/transitions"),
        client,
      ).send({ version, action }),
      200,
    );
    const view = (
      await check(authorize(api.get("/api/v1/bookings/" + visitId), a), 200)
    ).body;
    assert.equal(view.status, finalState);
    assert.equal(view.address, null);
  }
  await verifyCommunication({
    api,
    check,
    authorize,
    outbox,
    client,
    provider: a,
    outsider,
    visits: sharedVisits,
  });
}
