import { z } from "zod";
import rawOrder from "../order.json";
import { summarize } from "./domain";

const text = z.string().trim().min(1);
const money = z.int().nonnegative();
const base = z.object({
  id: z.int().positive(),
  clientName: text,
  quantity: z.int().positive(),
  unit: text,
});
const item = z.discriminatedUnion("status", [
  base.extend({
    status: z.literal("matched"),
    supplierName: text,
    supplierSku: text,
    unitPriceKopecks: money,
    lineTotalKopecks: money,
    shippingEta: text.nullable(),
  }),
  base.extend({
    status: z.literal("pending"),
    supplierName: z.null(),
    supplierSku: z.null(),
    unitPriceKopecks: z.null(),
    lineTotalKopecks: z.null(),
    shippingEta: z.null(),
  }),
]);

const schema = z.object({
  number: text,
  paymentStatus: z.literal("unpaid"),
  currency: z.literal("RUB"),
  processedCount: z.int().nonnegative(),
  totalCount: z.int().positive(),
  totalKopecks: money,
  payer: z.object({
    name: text,
    inn: text,
    kpp: text,
    address: text,
    email: z.email(),
    isFictional: z.literal(true),
    note: text,
  }),
  invoice: z.object({
    number: text,
    filename: z.literal("invoice-demo.pdf"),
    url: z.literal("/materials/invoice-demo.pdf"),
    isTraining: z.literal(true),
    note: text,
  }),
  items: z.array(item).min(1),
  processingNote: text,
});

export type SourceOrder = z.infer<typeof schema>;

export function parseOrder(raw: unknown): SourceOrder {
  const source = schema.parse(raw);
  const { items } = source;
  if (source.invoice.number !== `DEMO-${source.number}`) {
    throw new Error("Счёт относится к другой заявке");
  }
  if (new Set(items.map((row) => row.id)).size !== items.length) {
    throw new Error("Номера позиций повторяются");
  }
  const summary = summarize(items);
  if (
    summary.totalCount !== source.totalCount ||
    summary.processedCount !== source.processedCount
  ) {
    throw new Error("Количество позиций не совпадает с заявкой");
  }
  let lineSum = 0;
  for (const row of items) {
    if (row.status === "pending") continue;
    if (row.quantity * row.unitPriceKopecks !== row.lineTotalKopecks) {
      throw new Error(`Неверная сумма в позиции №${row.id}`);
    }
    lineSum += row.lineTotalKopecks;
  }
  if (
    lineSum !== source.totalKopecks ||
    summary.totalKopecks !== source.totalKopecks
  ) {
    throw new Error("Итог не совпадает с заявкой");
  }
  return source;
}

export const order = parseOrder(rawOrder);
