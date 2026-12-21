import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import order from "../order.json" with { type: "json" };

const money = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: order.currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

test("Сверка заявки, реквизитов и скачанного счёта", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (["warning", "error"].includes(message.type()))
      errors.push(message.text());
  });
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toContainText(order.number);
  await expect(body).toContainText(order.payer.name);
  await expect(body).toContainText(order.invoice.number);
  await expect(body).toContainText(money.format(order.totalKopecks / 100));
  await expect(body).toContainText(/не оплачено/i);

  const summary = page.locator("details summary");
  await page.evaluate(() => document.fonts.ready);
  await summary.focus();
  const closed = await summary.boundingBox();
  await summary.press("Enter");
  expect(await summary.boundingBox()).toEqual(closed);
  const { inn, kpp, address, email } = order.payer;
  for (const value of [
    new RegExp(`\\b${inn}\\b`),
    new RegExp(`\\b${kpp}\\b`),
    address,
    email,
  ]) {
    await expect(
      page.locator("details").getByText(value).first(),
    ).toBeVisible();
  }
  await summary.press("Enter");

  await expect(page.locator('li[id^="item-"]')).toHaveCount(order.totalCount);
  for (const item of order.items) {
    const row = page.locator(`li#item-${item.id}`);
    await expect(row).toBeVisible();
    await expect(row).toContainText(item.clientName);
    await expect(row).toContainText(`${item.quantity} ${item.unit}`);
    if (item.status === "pending") {
      await expect(row).toContainText(/подбор|подбира/i);
      await expect(row).not.toContainText(/₽|null|undefined/);
      continue;
    }
    for (const text of [
      item.supplierName,
      item.supplierSku,
      item.shippingEta,
    ]) {
      if (text === null) throw new Error(`Нет данных предложения №${item.id}`);
      await expect(row).toContainText(text);
    }
    for (const [label, amount] of [
      ["Цена за ед.", item.unitPriceKopecks],
      ["Сумма", item.lineTotalKopecks],
    ] as const) {
      if (amount === null) throw new Error(`Нет стоимости №${item.id}`);
      await expect(
        row.getByText(label, { exact: true }).locator(".."),
      ).toHaveText(label + money.format(amount / 100));
    }
  }

  const invoice = page.getByRole("link", { name: /Скачать счёт/ });
  await expect(invoice).toHaveAttribute("href", order.invoice.url);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(invoice).toBeFocused();
  await expect(page.getByText(/Учебный счёт, не для оплаты/)).toBeVisible();
  const downloading = page.waitForEvent("download");
  await invoice.press("Enter");
  const download = await downloading;
  expect(download.suggestedFilename()).toBe(order.invoice.filename);
  const actual = await readFile(await download.path());
  expect(actual.equals(await readFile(order.invoice.filename))).toBe(true);
  expect(errors).toEqual([]);
});

for (const width of [390, 1366]) {
  test(`Переход к ожидающей позиции и обратно с клавиатуры, ${width} px`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const jump = page.locator('a[href="#item-10"]');
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 });
    await jump.focus();
    await jump.press("Enter");
    await expect(page.locator("#item-10")).toBeFocused();
    await expect(page.locator("#item-10")).toBeInViewport();
    await page.keyboard.press("Tab");
    await expect(page.locator('a[href="#progress"]')).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#progress")).toBeInViewport();
    await expect(page.locator("#progress")).toBeFocused();
    await expect(
      page.getByRole("heading", { name: /Подобрали/ }),
    ).toBeInViewport({ ratio: 1 });
  });
}

test("Смена сценария не меняет исходную заявку и не выдаёт устаревший PDF", async ({
  page,
}) => {
  await page.goto("/");
  const scenario = page.getByRole("combobox");
  const invoice = page.getByRole("link", { name: /Скачать счёт/ });
  const rows = page.locator('li[id^="item-"]');
  await expect(scenario).toHaveValue("initial");
  await expect(rows).toHaveCount(order.totalCount);
  const original = await rows.allInnerTexts();
  await scenario.selectOption("received");
  await expect(invoice).toHaveCount(0);
  await expect(rows).toHaveCount(order.totalCount);
  await expect(page.locator("body")).not.toContainText(
    /₽|DEMO-001|Не оплачено/,
  );
  await expect(page.getByText(/Счёт ещё не выставлен/)).toHaveCount(1);
  for (const item of order.items) {
    const row = page.locator(`#item-${item.id}`);
    await expect(row).toContainText(item.clientName);
    await expect(row).toContainText(`${item.quantity} ${item.unit}`);
  }
  await scenario.selectOption("paid");
  await expect(invoice).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/не оплачено/i);
  await expect(page.locator("#item-10")).toContainText(/подбор|подбира/i);
  await expect(page.locator("body")).toContainText(
    money.format(order.totalKopecks / 100),
  );
  await expect(page.locator("footer")).toContainText("Оплачено");
  await scenario.selectOption("initial");
  await expect(page.locator("footer")).not.toContainText("Оплачено");
  await expect(invoice).toBeVisible();
  await expect(page.locator("body")).toContainText(/не оплачено/i);
  await expect(rows).toHaveText(original, { useInnerText: true });
});

test("Сверка помещается на экране при обычном и увеличенном тексте", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#item-10")).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [360, 390, 768, 1024, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    for (const scale of [100, 200]) {
      await page.evaluate(
        (n) => (document.documentElement.style.fontSize = n + "%"),
        scale,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        [width, scale].join("/"),
      ).toBeLessThanOrEqual(width);
    }
  }
});
