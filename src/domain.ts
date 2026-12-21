import type { SourceOrder } from "./data";

export type Item = SourceOrder["items"][number];
export type Scenario = "initial" | "received" | "paid";

export function summarize(items: readonly Item[]) {
  const matched = items.filter((item) => item.status === "matched");
  const processedCount = matched.length;
  const totalCount = items.length;
  const stage: "received" | "matching" | "complete" = !processedCount
    ? "received"
    : processedCount === totalCount
      ? "complete"
      : "matching";
  const totalKopecks = processedCount
    ? matched.reduce(
        (sum, item) => sum + item.quantity * item.unitPriceKopecks,
        0,
      )
    : null;
  return { processedCount, totalCount, stage, totalKopecks };
}

export type OrderView = Pick<SourceOrder, "number" | "payer"> &
  ReturnType<typeof summarize> & {
    items: readonly Item[];
    paymentStatus: "unpaid" | "paid";
    invoice: SourceOrder["invoice"] | null;
  };

function pending(item: Item): Item {
  return {
    ...item,
    status: "pending",
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
  };
}

export function getOrder(source: SourceOrder, scenario: Scenario): OrderView {
  const items =
    scenario === "received" ? source.items.map(pending) : source.items;
  return {
    number: source.number,
    payer: source.payer,
    items,
    ...summarize(items),
    paymentStatus: scenario === "paid" ? "paid" : source.paymentStatus,
    // The supplied PDF explicitly states that payment has not been received.
    invoice: scenario === "initial" ? source.invoice : null,
  };
}

const rubles = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatMoney(kopecks: number) {
  return rubles.format(kopecks / 100);
}
