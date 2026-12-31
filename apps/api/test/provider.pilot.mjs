import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import request from "supertest";
import sharp from "sharp";
import { DataSource } from "typeorm";
import { AppModule } from "../dist/app.module.js";
import { databaseOptions } from "../dist/database/database.config.js";
import { pilotEnabled } from "../dist/auth/identity.service.js";

test("perfiles propios, cobertura múltiple, tarifas, horas y portafolio privado", async () => {
  assert.equal(pilotEnabled(), true);
  const owner = new DataSource(databaseOptions("owner"));
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  const uids = [];
  const path = "/api/v1/provider/me";
  const origin = "http://127.0.0.1:" + (process.env.PORT ?? "3001");
  try {
    await owner.initialize();
    await owner.runMigrations();
    const [permissions] = await owner.query(`SELECT
      has_column_privilege('siryaxis_app','siryaxis.provider_profile','owner_uid','UPDATE') AS change_owner,
      has_table_privilege('siryaxis_app','siryaxis.provider_profile','DELETE') AS delete_profile,
      has_table_privilege('siryaxis_app','siryaxis.provider_photo','UPDATE') AS modify_image`);
    assert.deepEqual(permissions, {
      change_owner: false,
      delete_profile: false,
      modify_image: false,
    });
    await app.init();
    const api = request(app.getHttpServer());
    const check = async (req, expected) => {
      const res = await req;
      assert.equal(
        res.status,
        expected,
        req.method + " " + new URL(req.url).pathname,
      );
      return res;
    };
    async function account() {
      const res = await fetch(
        "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "provider-" + randomUUID() + "@example.invalid",
            password: randomBytes(20).toString("hex"),
            returnSecureToken: true,
          }),
        },
      );
      assert.equal(res.status, 200);
      const result = await res.json();
      uids.push(result.localId);
      const token = "Bearer " + result.idToken;
      await check(
        api
          .post("/api/v1/auth/register")
          .set("Authorization", token)
          .send({ termsVersion: "demo-v1" }),
        200,
      );
      return { uid: result.localId, token };
    }
    const a = await account(),
      b = await account();
    const categories = (await check(api.get("/api/v1/categories"), 200)).body;
    const serviceId = categories.find((c) => c.slug === "plomeria").services[0]
      .id;
    const [inactive] = await owner.query(
      "SELECT id FROM siryaxis.service WHERE active=false ORDER BY id LIMIT 1",
    );
    const input = {
      displayName: "Proveedor sintético A",
      bio: "Descripción ficticia",
      baseMunicipalityCode: "0135",
      offers: [
        {
          serviceId,
          priceFromCentavos: 15000,
          pricingUnit: "hora",
          modality: "presencial",
        },
      ],
      coverage: [
        { municipalityCode: "0136", travelFeeCentavos: 2500 },
        { municipalityCode: "0201", travelFeeCentavos: 5000 },
      ],
      hours: [
        { weekday: 1, startMinute: 480, endMinute: 720 },
        { weekday: 1, startMinute: 780, endMinute: 1020 },
      ],
    };
    const get = (person) => api.get(path).set("Authorization", person.token);
    const put = (person, body) =>
      api.put(path).set("Authorization", person.token).send(body);
    await check(api.get(path), 401);
    await check(get(a), 404);
    await check(put(a, { ...input, ownerUid: b.uid }), 400);
    await check(put(a, { ...input, status: "verificado" }), 400);
    await check(
      put(a, { ...input, coverage: [...input.coverage, input.coverage[0]] }),
      400,
    );
    await check(
      put(a, {
        ...input,
        coverage: [{ municipalityCode: "9999", travelFeeCentavos: 0 }],
      }),
      400,
    );
    await check(
      put(a, {
        ...input,
        offers: [{ ...input.offers[0], serviceId: inactive.id }],
      }),
      400,
    );
    await check(
      put(a, {
        ...input,
        offers: [{ ...input.offers[0], priceFromCentavos: 1.5 }],
      }),
      400,
    );
    await check(
      put(a, {
        ...input,
        hours: [
          ...input.hours,
          { weekday: 1, startMinute: 600, endMinute: 750 },
        ],
      }),
      400,
    );
    const first = (await check(put(a, input), 200)).body;
    assert.equal(first.status, "borrador");
    const pathMembership = "/api/v1/provider/me/membership";
    const simulate = (account, data) =>
      api
        .put(pathMembership + "/simulation")
        .set("Authorization", account.token)
        .send(data);
    const membership = async () =>
      (await check(api.get(pathMembership).set("Authorization", a.token), 200))
        .body;
    const month = { action: "mes", requestId: randomUUID(), version: "0" };
    assert.equal((await membership()).status, "pendiente");
    await check(simulate(b, month), 404);
    await check(simulate(a, { ...month, price: 0 }), 400);
    const [paid, retry] = await Promise.all([
      check(simulate(a, month), 200),
      check(simulate(a, month), 200),
    ]);
    assert.equal(paid.body.version, retry.body.version);
    assert.deepEqual(paid.body.payments, retry.body.payments);
    assert.equal(paid.body.payments.lastReceipt.amountCentavos, 5000);
    assert.equal(paid.body.payments.lastReceipt.currency, "GTQ");
    assert.equal(paid.body.payments.discrepancies, 0);
    assert.equal(paid.body.eligible, false);
    const directory = "/api/v1/directory";
    const search = async (filters = {}) =>
      (
        await check(
          api
            .get(directory)
            .query({ municipality: "0136", provider: first.id, ...filters }),
          200,
        )
      ).body;
    const empty = { items: [], more: false };
    assert.deepEqual(await search(), empty);
    await check(api.get(directory), 400);
    for (const invalid of [
      { page: "0" },
      { municipality: "01" },
      { category: "x' OR true" },
      { provider: "otro" },
      { q: "x".repeat(81) },
      { ownerUid: a.uid },
    ])
      await check(
        api.get(directory).query({ municipality: "0136", ...invalid }),
        400,
      );
    await check(simulate(a, { ...month, requestId: randomUUID() }), 409);
    await owner.query(
      "INSERT INTO siryaxis.verification_case(provider_id,request_id,consent_version,status,reviewer_uid,expires_at) VALUES($1,$2,'verificacion-demo-v1','aprobado',$3,now()+interval '1 year')",
      [first.id, randomUUID(), b.uid],
    );
    assert.equal((await membership()).eligible, true);
    const visible = await search({ category: "plomeria", q: "SINTETICO" });
    assert.equal(visible.items.length, 1);
    const [listing] = visible.items;
    assert.deepEqual(Object.keys(listing).sort(), [
      "category",
      "coverage",
      "description",
      "id",
      "name",
    ]);
    assert.equal(listing.name, input.displayName);
    assert.match(listing.description, /Q150\.00 por hora/);
    assert.equal(listing.coverage.length, 2);
    assert.deepEqual(await search({ municipality: "0135" }), empty);
    assert.deepEqual(await search({ municipality: "0201" }), visible);
    assert.deepEqual(await search({ category: "limpieza" }), empty);
    assert.deepEqual(await search({ page: "2" }), empty);
    assert.deepEqual(await search({ q: "%" }), empty);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='suspendida' WHERE uid=$1",
      [a.uid],
    );
    assert.deepEqual(await search(), empty);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='activa' WHERE uid=$1",
      [a.uid],
    );
    await owner.query(
      "UPDATE siryaxis.verification_case SET expires_at=now() WHERE provider_id=$1",
      [first.id],
    );
    assert.deepEqual(await search(), empty);
    await owner.query(
      "UPDATE siryaxis.verification_case SET expires_at=now()+interval '1 year' WHERE provider_id=$1",
      [first.id],
    );
    const batch = "Piloto-" + randomUUID();
    const temporary = Array.from({ length: 11 }, () => randomUUID());
    uids.push(...temporary);
    await owner.transaction(async (manager) => {
      await manager.query(
        "INSERT INTO siryaxis.client_account(uid,terms_version) SELECT uid,'demo-v1' FROM unnest($1::text[]) uid",
        [temporary],
      );
      await manager.query(
        "INSERT INTO siryaxis.provider_profile(owner_uid,display_name,bio,base_municipality_code) SELECT uid,$2,'Solo privado','0135' FROM unnest($1::text[]) uid",
        [temporary, batch],
      );
      await manager.query(
        `INSERT INTO siryaxis.provider_coverage(provider_id,municipality_code,travel_fee_centavos)
       SELECT id,'0136',0 FROM siryaxis.provider_profile WHERE owner_uid=ANY($1::varchar[])`,
        [temporary],
      );
      await manager.query(
        `INSERT INTO siryaxis.provider_offer(provider_id,service_id,price_from_centavos,pricing_unit,modality)
       SELECT id,$2,5000,'hora','presencial' FROM siryaxis.provider_profile WHERE owner_uid=ANY($1::varchar[])`,
        [temporary, serviceId],
      );
      await manager.query(
        `INSERT INTO siryaxis.verification_case(provider_id,request_id,consent_version,status,reviewer_uid,expires_at)
       SELECT id,gen_random_uuid(),'verificacion-demo-v1','aprobado',$2,now()+interval '1 day' FROM siryaxis.provider_profile WHERE owner_uid=ANY($1::varchar[])`,
        [temporary, b.uid],
      );
      await manager.query(
        `INSERT INTO siryaxis.membership_event(provider_id,request_id,action,starts_at,ends_at,months,receipt_era)
       SELECT id,gen_random_uuid(),'mes',now(),now()+interval '1 month',1,false FROM siryaxis.provider_profile WHERE owner_uid=ANY($1::varchar[])`,
        [temporary],
      );
    });
    const batchPage = async (page) =>
      (
        await check(
          api.get(directory).query({ municipality: "0136", q: batch, page }),
          200,
        )
      ).body;
    const start = await batchPage(1);
    const end = await batchPage(2);
    assert.equal(start.items.length, 10);
    assert.equal(start.more, true);
    assert.equal(end.items.length, 1);
    assert.equal(end.more, false);
    const ids = [...start.items, ...end.items].map((item) => item.id);
    assert.equal(new Set(ids).size, 11);
    assert.deepEqual(ids, [...ids].sort());
    const locations = (await check(api.get(directory + "/locations"), 200))
      .body;
    assert.ok(
      locations.some(
        (item) => item.code === "0136" && item.slug === "plomeria",
      ),
    );
    const cancel = {
      action: "cancelar",
      requestId: randomUUID(),
      version: paid.body.version,
    };
    const cancelled = (await check(simulate(a, cancel), 200)).body;
    assert.equal(cancelled.status, "cancelada");
    assert.equal(cancelled.eligible, true);
    assert.deepEqual(await search(), visible);
    assert.equal(cancelled.endsAt, paid.body.endsAt);
    const renewed = (
      await check(
        simulate(a, {
          ...month,
          requestId: randomUUID(),
          version: cancelled.version,
        }),
        200,
      )
    ).body;
    assert.equal(renewed.startsAt, paid.body.startsAt);
    assert.ok(renewed.endsAt > paid.body.endsAt);
    await owner.query(
      "UPDATE siryaxis.membership_event SET starts_at=now()-interval '1 month',ends_at=now() WHERE provider_id=$1 AND seq=$2",
      [first.id, renewed.version],
    );
    assert.equal((await membership()).status, "vencida");
    assert.deepEqual(await search(), empty);
    assert.equal((await membership()).eligible, false);
    const [history] = await owner.query(
      "SELECT count(*)::int AS events,sum(amount_centavos)::int AS total FROM siryaxis.membership_event WHERE provider_id=$1",
      [first.id],
    );
    assert.deepEqual(history, { events: 3, total: 10000 });
    const reactivated = (
      await check(
        simulate(a, {
          ...month,
          version: renewed.version,
          requestId: randomUUID(),
        }),
        200,
      )
    ).body;
    assert.equal(reactivated.status, "activa");
    assert.equal(reactivated.eligible, true);
    assert.notEqual(reactivated.startsAt, renewed.startsAt);
    const act = async (action, version) =>
      (
        await check(
          simulate(a, { action, version, requestId: randomUUID() }),
          200,
        )
      ).body;
    const extra = await act("mes", reactivated.version);
    const stopped = await act("cancelar", extra.version);
    const refund = {
      action: "reembolsar",
      requestId: randomUUID(),
      version: stopped.version,
    };
    const [returned, duplicateRefund] = await Promise.all([
      check(simulate(a, refund), 200),
      check(simulate(a, refund), 200),
    ]);
    assert.deepEqual(returned.body, duplicateRefund.body);
    assert.equal(
      returned.body.payments.lastReceipt.refundOf,
      extra.payments.lastReceipt.receiptId,
    );
    assert.equal(returned.body.payments.lastReceipt.amountCentavos, -5000);
    assert.equal(returned.body.status, "cancelada");
    assert.equal(returned.body.endsAt, reactivated.endsAt);
    assert.equal(returned.body.eligible, true);
    const fullyReturned = await act("reembolsar", returned.body.version);
    assert.equal(fullyReturned.status, "vencida");
    assert.equal(fullyReturned.payments.discrepancies, 0);
    assert.equal(fullyReturned.payments.refundable, false);
    assert.equal(fullyReturned.eligible, false);
    assert.deepEqual(await search(), empty);
    await check(
      simulate(a, {
        ...refund,
        requestId: randomUUID(),
        version: fullyReturned.version,
      }),
      409,
    );
    await act("mes", fullyReturned.version);
    const requests = "/api/v1/requests";
    const outsider = await account();
    const authorize = (call, person = b) =>
      call.set("Authorization", person.token);
    const order = {
      requestId: randomUUID(),
      serviceId,
      municipalityCode: "0136",
      description: "Revisión de grifo sintético",
      address: "Ubicación privada QA 98",
      scheduledAt: new Date(
        Math.floor(Date.now() / 60000) * 60000 + 86400000,
      ).toISOString(),
    };
    const create = (data) => authorize(api.post(requests)).send(data);
    const opportunities = async (person) =>
      (
        await check(
          authorize(api.get(requests + "/opportunities"), person),
          200,
        )
      ).body;
    await check(api.get(requests), 401);
    await check(create({ ...order, ownerUid: a.uid }), 400);
    await check(
      create({ ...order, scheduledAt: new Date(0).toISOString() }),
      400,
    );
    await check(
      create({ ...order, description: "Visitar " + order.address }),
      400,
    );
    await check(create({ ...order, description: "Llamar al 5555-5555" }), 400);
    const [draft, replayed] = await Promise.all([
      check(create(order), 201),
      check(create(order), 201),
    ]);
    const requestId = draft.body.id;
    assert.equal(requestId, replayed.body.id);
    await check(create({ ...order, address: "Otro lugar ficticio" }), 409);
    const base = requests + "/" + requestId;
    const state = (action, person = b) =>
      authorize(api.put(base + "/" + action), person);
    const hasOpportunity = async (person) =>
      (await opportunities(person)).find((x) => x.id === requestId);
    assert.equal(await hasOpportunity(a), undefined);
    await check(state("publish", a), 404);
    await check(state("publish"), 403);
    const emulator = "http://127.0.0.1:9099";
    const phoneAction = async (action, data) => {
      const response = await fetch(
        emulator +
          "/identitytoolkit.googleapis.com/v1/accounts:" +
          action +
          "?key=demo",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
      );
      assert.equal(response.status, 200, action);
      return response.json();
    };
    const phoneNumber =
      "+50255" +
      String(randomBytes(4).readUInt32BE() % 1000000).padStart(6, "0");
    const { sessionInfo } = await phoneAction("sendVerificationCode", {
      phoneNumber,
    });
    const { verificationCodes } = await (
      await fetch(
        emulator + "/emulator/v1/projects/demo-siryaxis/verificationCodes",
      )
    ).json();
    const sms = verificationCodes.find((x) => x.sessionInfo === sessionInfo);
    const linked = await phoneAction("signInWithPhoneNumber", {
      sessionInfo,
      code: sms.code,
      idToken: b.token.slice(7),
    });
    const client = { uid: b.uid, token: "Bearer " + linked.idToken };
    assert.ok(linked.localId === b.uid);
    const photoInput = await sharp({
      create: { width: 20, height: 20, channels: 3, background: "blue" },
    })
      .jpeg()
      .toBuffer();
    const attach = (person, bytes) =>
      authorize(api.post(base + "/photos"), person).attach("image", bytes, {
        filename: "test.jpg",
        contentType: "image/jpeg",
      });
    await check(attach(outsider, photoInput), 404);
    await check(attach(client, Buffer.from("falsa")), 400);
    const photoId = (await check(attach(client, photoInput), 201)).body.id;
    assert.equal(
      (await check(attach(client, photoInput), 201)).body.id,
      photoId,
    );
    const privatePath = base + "/photos/" + photoId;
    await check(authorize(api.get(privatePath), client), 200);
    await check(authorize(api.delete(privatePath), outsider), 404);
    await check(authorize(api.delete(privatePath), client), 204);
    const photoUrl =
      base +
      "/photos/" +
      (await check(attach(client, photoInput), 201)).body.id;
    await Promise.all([
      check(state("publish", client), 204),
      check(state("publish", client), 204),
    ]);
    await check(attach(client, photoInput), 409);
    const mine = (await check(authorize(api.get(requests), client), 200))
      .body[0];
    assert.equal(mine.status, "publicada");
    assert.equal(mine.address, order.address);
    assert.equal(mine.photos.length, 1);
    const publicItem = await hasOpportunity(a);
    assert.deepEqual(Object.keys(publicItem).sort(), [
      "description",
      "id",
      "municipality",
      "scheduledAt",
      "service",
    ]);
    assert.equal(publicItem.description, order.description);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='suspendida' WHERE uid=$1",
      [a.uid],
    );
    await check(authorize(api.get(requests + "/opportunities"), a), 403);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='activa' WHERE uid=$1",
      [a.uid],
    );
    const expire = async (expired) =>
      owner.query(
        "UPDATE siryaxis.verification_case SET expires_at=now()+make_interval(days=>$2::integer) WHERE provider_id=$1",
        [first.id, expired ? -1 : 365],
      );
    await expire(true);
    assert.equal(await hasOpportunity(a), undefined);
    await expire(false);
    const paidThrough = async (months) =>
      owner.query(
        "UPDATE siryaxis.membership_event SET starts_at=now()-interval '1 month',ends_at=now()+make_interval(months=>$2::integer) WHERE provider_id=$1 AND seq=(SELECT max(seq) FROM siryaxis.membership_event WHERE provider_id=$1)",
        [first.id, months],
      );
    await paidThrough(0);
    assert.equal(await hasOpportunity(a), undefined);
    await paidThrough(1);
    assert.deepEqual(await hasOpportunity(a), publicItem);
    const anotherService = categories
      .flatMap((category) => category.services)
      .find((item) => item.active && item.id !== serviceId);
    const different = (
      await check(
        authorize(api.post(requests), client).send({
          ...order,
          requestId: randomUUID(),
          serviceId: anotherService.id,
        }),
        201,
      )
    ).body.id;
    await check(
      authorize(api.put(requests + "/" + different + "/publish"), client),
      204,
    );
    assert.ok(!(await opportunities(a)).some((row) => row.id === different));
    assert.equal(await hasOpportunity(outsider), undefined);
    assert.equal(await hasOpportunity(client), undefined);
    for (const person of [a, outsider]) {
      await check(authorize(api.get(photoUrl), person), 404);
      await check(state("cancel", person), 404);
      assert.ok(
        !(await check(authorize(api.get(requests), person), 200)).body.some(
          (row) => row.id === requestId,
        ),
      );
    }
    const away = (
      await check(
        authorize(api.post(requests), client).send({
          ...order,
          requestId: randomUUID(),
          municipalityCode: "0135",
        }),
        201,
      )
    ).body.id;
    await check(
      authorize(api.put(requests + "/" + away + "/publish"), client),
      204,
    );
    assert.ok(!(await opportunities(a)).some((item) => item.id === away));
    await check(state("cancel", client), 204);
    await check(state("cancel", client), 204);
    await check(state("publish", client), 409);
    assert.equal(await hasOpportunity(a), undefined);
    const ongoing = (
      await check(
        authorize(api.post(requests), client).send({
          ...order,
          requestId: randomUUID(),
        }),
        201,
      )
    ).body.id;
    await check(
      authorize(api.put(requests + "/" + ongoing + "/publish"), client),
      204,
    );
    assert.ok((await opportunities(a)).some((row) => row.id === ongoing));
    await owner.query(
      "UPDATE siryaxis.verification_case SET status='revocado',expires_at=null WHERE provider_id=$1",
      [first.id],
    );
    assert.ok(!(await opportunities(a)).some((row) => row.id === ongoing));
    assert.deepEqual(await search(), empty);
    assert.equal(await hasOpportunity(a), undefined);
    assert.equal((await membership()).eligible, false);
    assert.deepEqual(first.coverage, input.coverage);
    assert.deepEqual(first.offers, input.offers);
    assert.deepEqual(first.hours, input.hours);
    assert.equal(first.baseMunicipalityCode, "0135");
    const repeated = await Promise.all([
      check(put(a, input), 200),
      check(put(a, input), 200),
    ]);
    assert.ok(repeated.every((result) => result.body.id === first.id));
    await check(get(b), 404);
    const other = (
      await check(
        put(b, { ...input, displayName: "Proveedor sintético B" }),
        200,
      )
    ).body;
    assert.notEqual(other.id, first.id);
    await check(simulate(b, month), 409);
    const otherState = (
      await check(api.get(pathMembership).set("Authorization", b.token), 200)
    ).body;
    assert.equal(otherState.payments.lastReceipt, null);
    assert.equal(otherState.payments.refundable, false);
    const [legacy] = await owner.query(
      `INSERT INTO siryaxis.membership_event(provider_id,request_id,action,starts_at,ends_at,months,receipt_era)
      VALUES($1,$2,'mes',date_trunc('milliseconds',now()),date_trunc('milliseconds',now())+interval '1 month',1,false)
      RETURNING seq`,
      [other.id, randomUUID()],
    );
    const readOther = async () =>
      (await check(api.get(pathMembership).set("Authorization", b.token), 200))
        .body;
    const legacyState = await readOther();
    assert.equal(legacyState.status, "activa");
    assert.equal(legacyState.payments.discrepancies, 0);
    assert.equal(legacyState.payments.refundable, false);
    const nextMonth = (
      await check(
        simulate(b, { ...month, requestId: randomUUID(), version: legacy.seq }),
        200,
      )
    ).body;
    const undo = (
      await check(
        simulate(b, {
          action: "reembolsar",
          requestId: randomUUID(),
          version: nextMonth.version,
        }),
        200,
      )
    ).body;
    assert.equal(undo.endsAt, legacyState.endsAt);
    assert.equal(undo.payments.refundable, false);
    await owner.query(
      "UPDATE siryaxis.membership_event SET receipt_era=true WHERE seq=$1",
      [legacy.seq],
    );
    assert.equal((await readOther()).payments.discrepancies, 1);
    await owner.query(
      "INSERT INTO siryaxis.sandbox_receipt(receipt_id,request_id,provider_id,currency,amount_centavos) VALUES($1,$2,$3,'GTQ',5000)",
      [randomUUID(), randomUUID(), first.id],
    );
    assert.equal((await membership()).payments.discrepancies, 1);
    assert.equal(
      (await check(get(a), 200)).body.displayName,
      input.displayName,
    );
    await check(put(b, { ...input, id: first.id }), 400);
    const session = await check(
      api
        .post("/api/v1/auth/session")
        .set("Authorization", a.token)
        .set("Origin", origin)
        .set("X-Siryaxis-Request", "session"),
      204,
    );
    const cookie = session.headers["set-cookie"][0].split(";")[0];
    await check(api.put(path).set("Cookie", cookie).send(input), 403);
    await check(
      api
        .put(path)
        .set("Cookie", cookie)
        .set("Origin", origin)
        .set("X-Siryaxis-Request", "session")
        .send(input),
      200,
    );

    const makeImage = async (n) =>
      sharp({
        create: {
          width: 30,
          height: 20,
          channels: 3,
          background: { r: n, g: 60, b: 100 },
        },
      })
        .jpeg()
        .withMetadata({ orientation: 1 })
        .toBuffer();
    const image = await makeImage(10);
    const upload = (person, bytes, mime = "image/jpeg") =>
      api
        .post(path + "/photos")
        .set("Authorization", person.token)
        .attach("image", bytes, { filename: "fixture", contentType: mime });
    await check(upload(a, Buffer.from("not an image")), 400);
    await check(upload(a, image, "image/png"), 400);
    await check(upload(a, Buffer.alloc(2 * 1024 * 1024 + 1)), 413);
    const photo = (await check(upload(a, image), 201)).body;
    const duplicate = (await check(upload(a, image), 201)).body;
    assert.ok(photo.id === duplicate.id);
    const response = await check(
      api.get(photo.url).set("Authorization", a.token),
      200,
    );
    assert.equal(response.headers["content-type"], "image/webp");
    assert.equal(response.headers["cache-control"], "no-store");
    const metadata = await sharp(response.body).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.exif, undefined);
    await check(api.get(photo.url), 401);
    await check(api.get(photo.url).set("Authorization", b.token), 403);
    await check(
      api.delete(path + "/photos/" + photo.id).set("Authorization", b.token),
      404,
    );
    const tampered =
      photo.url.slice(0, -1) + (photo.url.endsWith("0") ? "1" : "0");
    await check(api.get(tampered).set("Authorization", a.token), 403);
    const realNow = Date.now;
    try {
      Date.now = () => realNow() + 6 * 60 * 1000;
      await check(api.get(photo.url).set("Authorization", a.token), 403);
    } finally {
      Date.now = realNow;
    }
    for (let i = 1; i <= 5; i++)
      await check(upload(a, await makeImage(10 + i * 25)), 201);
    await check(upload(a, await makeImage(250)), 409);
    assert.equal((await check(get(a), 200)).body.photos.length, 6);
    assert.equal((await check(get(b), 200)).body.photos.length, 0);
    await check(
      api.delete(path + "/photos/" + photo.id).set("Authorization", a.token),
      204,
    );
    await check(api.get(photo.url).set("Authorization", a.token), 404);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='suspendida' WHERE uid=$1",
      [a.uid],
    );
    await check(get(a), 403);
    await check(put(a, input), 403);
    await owner.query(
      "UPDATE siryaxis.client_account SET status='activa' WHERE uid=$1",
      [a.uid],
    );
    await check(
      api.post("/api/v1/auth/logout").set("Authorization", a.token),
      204,
    );
    await check(put(a, input), 401);
  } finally {
    try {
      if (owner.isInitialized && uids.length)
        await owner.transaction(async (manager) => {
          await manager.query(
            "DELETE FROM siryaxis.request_photo WHERE request_id IN (SELECT id FROM siryaxis.service_request WHERE owner_uid=ANY($1::varchar[]))",
            [uids],
          );
          await manager.query(
            "DELETE FROM siryaxis.service_request WHERE owner_uid=ANY($1::varchar[])",
            [uids],
          );
          for (const table of [
            "sandbox_receipt",
            "membership_event",
            "verification_case",
            "provider_photo",
            "provider_offer",
            "provider_coverage",
            "provider_hours",
          ]) {
            await manager.query(
              "DELETE FROM siryaxis." +
                table +
                " WHERE provider_id IN (SELECT id FROM siryaxis.provider_profile WHERE owner_uid=ANY($1::varchar[]))",
              [uids],
            );
          }
          await manager.query(
            "DELETE FROM siryaxis.provider_profile WHERE owner_uid=ANY($1::varchar[])",
            [uids],
          );
          await manager.query(
            "DELETE FROM siryaxis.client_account WHERE uid=ANY($1::varchar[])",
            [uids],
          );
        });
    } finally {
      await app.close();
      if (owner.isInitialized) await owner.destroy();
    }
  }
});
