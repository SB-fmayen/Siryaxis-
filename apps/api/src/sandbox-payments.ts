import { ConflictException } from "@nestjs/common";
import { ApiProperty } from "@nestjs/swagger";
import {
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import type { EntityManager } from "typeorm";

// The simulator delivers synchronously in this process. Only verified fields are persisted.
const simulatorKey = randomBytes(32);
type Order = { requestId: string; providerId: string; refundOf: string | null };
type Receipt = Order & {
  receiptId: string;
  amountCentavos: number;
  currency: string;
};
const sign = (key: Buffer, payload: string) =>
  createHmac("sha256", key).update(payload).digest();

export function simulateReceipt(order: Order) {
  const receipt: Receipt = {
    ...order,
    receiptId: randomUUID(),
    currency: "GTQ",
    amountCentavos: order.refundOf ? -5000 : 5000,
  };
  const payload = JSON.stringify(receipt);
  return { payload, signature: sign(simulatorKey, payload) };
}

export function verifyReceipt(
  order: Order,
  delivery: ReturnType<typeof simulateReceipt>,
  key = simulatorKey,
): Receipt {
  const expected = sign(key, delivery.payload);
  if (
    expected.length !== delivery.signature.length ||
    !timingSafeEqual(expected, delivery.signature)
  )
    throw new ConflictException("Firma de prueba inválida");
  const receipt: Receipt = JSON.parse(delivery.payload);
  if (
    receipt.requestId !== order.requestId ||
    receipt.providerId !== order.providerId ||
    receipt.refundOf !== order.refundOf ||
    receipt.currency !== "GTQ" ||
    receipt.amountCentavos !== (order.refundOf ? -5000 : 5000)
  )
    throw new ConflictException("El comprobante no corresponde a la operación");
  return receipt;
}

export async function recordPayment(manager: EntityManager, order: Order) {
  const receipt = verifyReceipt(order, simulateReceipt(order));
  await manager.query(
    `INSERT INTO siryaxis.sandbox_receipt
    (receipt_id,request_id,provider_id,refund_of,currency,amount_centavos) VALUES ($1,$2,$3,$4,$5,$6)`,
    [
      receipt.receiptId,
      order.requestId,
      order.providerId,
      order.refundOf,
      receipt.currency,
      receipt.amountCentavos,
    ],
  );
}

class ReceiptSummary {
  @ApiProperty() receiptId!: string;
  @ApiProperty() amountCentavos!: number;
  @ApiProperty() currency!: string;
  @ApiProperty({ type: String, nullable: true }) refundOf!: string | null;
}
export class PaymentSummary {
  @ApiProperty({ type: ReceiptSummary, nullable: true })
  lastReceipt!: ReceiptSummary | null;
  @ApiProperty() discrepancies!: number;
  @ApiProperty() refundable!: boolean;
}

// Only the most recent unrefunded month of the current period can be reversed.
export async function refundableReceipt(
  manager: EntityManager,
  providerId: string,
) {
  const [receipt] = await manager.query<{ receipt_id: string }[]>(
    `SELECT r.receipt_id
    FROM siryaxis.current_membership current
    JOIN siryaxis.membership_event m ON m.provider_id=current.provider_id
      AND m.starts_at=current.starts_at AND m.ends_at=current.ends_at AND m.action='mes'
    JOIN siryaxis.sandbox_receipt r ON r.request_id=m.request_id AND r.provider_id=m.provider_id
    WHERE current.provider_id=$1 AND current.ends_at>statement_timestamp() AND r.refund_of IS NULL
      AND NOT EXISTS (SELECT 1 FROM siryaxis.sandbox_receipt reversal WHERE reversal.refund_of=r.receipt_id)
    ORDER BY m.seq DESC LIMIT 1`,
    [providerId],
  );
  return receipt?.receipt_id ?? null;
}

export async function paymentSummary(
  manager: EntityManager,
  providerId: string,
): Promise<PaymentSummary> {
  const [lastReceipt] = await manager.query<ReceiptSummary[]>(
    `SELECT receipt_id AS "receiptId",
    amount_centavos AS "amountCentavos",currency,refund_of AS "refundOf" FROM siryaxis.sandbox_receipt
    WHERE provider_id=$1 ORDER BY issued_at DESC,receipt_id DESC LIMIT 1`,
    [providerId],
  );
  const [{ discrepancies }] = await manager.query<{ discrepancies: number }[]>(
    `SELECT count(*)::int AS discrepancies
    FROM siryaxis.sandbox_reconciliation WHERE provider_id=$1 AND NOT matched`,
    [providerId],
  );
  return {
    lastReceipt: lastReceipt ?? null,
    discrepancies,
    refundable: Boolean(await refundableReceipt(manager, providerId)),
  };
}
