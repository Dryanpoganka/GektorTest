import { expect, it } from "vitest";
import raw from "../order.json";
import { order, parseOrder } from "./data";
import { formatMoney, getOrder, matchedNumbers, summarize } from "./domain";

it("сверяет произведения, суммы строк и контрольный итог", () => {
  const matched = order.items.filter((row) => row.status === "matched");
  expect(matched.reduce((sum, row) => sum + row.lineTotalKopecks, 0)).toBe(
    13178600,
  );
  expect(order.totalKopecks).toBe(13178600);
  expect(summarize(order.items)).toEqual({
    stage: "matching",
    processedCount: 9,
    totalCount: 10,
    totalKopecks: 13178600,
  });
  expect(summarize(matched)).toMatchObject({
    stage: "complete",
    totalKopecks: 13178600,
  });
});

it("отклоняет неверные контрольные поля и повторяющиеся номера", () => {
  for (const changes of [
    { totalCount: 9 },
    { processedCount: 10 },
    { totalKopecks: 13178601 },
    { items: raw.items.map((row) => ({ ...row, id: 1 })) },
  ]) {
    expect(() => parseOrder({ ...raw, ...changes })).toThrow();
  }
});

it("проверяет каждую строку, даже если общая сумма не изменилась", () => {
  const items = raw.items.map((row) =>
    row.id === 1 ? { ...row, quantity: 1 } : row,
  );
  expect(() => parseOrder({ ...raw, items })).toThrow(/№1/);
});

it("не принимает цену у ожидающей позиции и null вместо известной цены", () => {
  const items = raw.items.map((row) =>
    row.status === "pending" ? { ...row, unitPriceKopecks: 0 } : row,
  );
  expect(() => parseOrder({ ...raw, items })).toThrow();
  expect(() =>
    parseOrder({
      ...raw,
      items: raw.items.map((row) => ({ ...row, unitPriceKopecks: null })),
    }),
  ).toThrow();
});

it("при получении заявки все предложения, сумма и документ отсутствуют", () => {
  const view = getOrder(order, "received");
  expect(view).toMatchObject({
    stage: "received",
    totalCount: 10,
    processedCount: 0,
    totalKopecks: null,
    invoice: null,
    paymentStatus: "unpaid",
  });
  for (const row of view.items) {
    expect(row).toMatchObject({
      status: "pending",
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
    });
  }
});

it("оплата сохраняет подбор, скрывает устаревший PDF и не меняет источник", () => {
  const before = structuredClone(order);
  const initial = getOrder(order, "initial");
  expect(initial.invoice).toEqual(raw.invoice);
  expect(getOrder(order, "paid")).toEqual({
    ...initial,
    paymentStatus: "paid",
    invoice: null,
  });
  getOrder(order, "received");
  expect(order).toEqual(before);
  expect(getOrder(order, "initial")).toEqual(initial);
});

it("форматирует рубли и копейки", () => {
  expect(formatMoney(13178600)).toMatch(/^131\s786\s₽$/);
  expect(formatMoney(1)).toMatch(/^0,01\s₽$/);
  expect(formatMoney(0)).toMatch(/^0\s₽$/);
});

it("не включает пропуски в диапазон номеров счёта", () => {
  expect(matchedNumbers(order.items)).toBe("1–9");
  expect(matchedNumbers([order.items[0], order.items[9], order.items[2]])).toBe(
    "1, 3",
  );
});

it("различает отсутствие цены, бесплатное предложение и сумму с копейками", () => {
  const first = order.items[0];
  if (first.status !== "matched") throw new Error("Нет предложения №1");
  for (const price of [0, 123]) {
    const row = {
      ...first,
      unitPriceKopecks: price,
      lineTotalKopecks: 8 * price,
      shippingEta: null,
    };
    const items = [row, order.items[9], { ...order.items[9], id: 11 }];
    expect(summarize(items)).toEqual({
      processedCount: 1,
      totalCount: 3,
      stage: "matching",
      totalKopecks: 8 * price,
    });
  }
});
