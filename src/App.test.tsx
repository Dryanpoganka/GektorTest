// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render, fireEvent, screen, within } from "@testing-library/react";
import { order } from "./data";
import { getOrder, summarize } from "./domain";
import { App, Overview } from "./App";
test("При смене сценария скрывает старый счёт и восстанавливает исходный", () => {
  render(<App />);
  const first = screen.getAllByRole("listitem")[0];
  expect(
    within(first).getByText("Цена за ед.").parentElement?.textContent,
  ).toMatch(/2\s038\s₽$/);
  expect(within(first).getByText("Сумма").parentElement?.textContent).toMatch(
    /16\s304\s₽$/,
  );
  const select = screen.getByRole("combobox");
  const bill = () => screen.queryByRole("link", { name: /Скачать счёт/ });
  expect(screen.getByText(/Цена и срок пока неизвестны/)).toBeTruthy();
  const href = bill()?.getAttribute("href");
  expect(href).toBe("/materials/invoice-demo.pdf");
  fireEvent.change(select, { target: { value: "received" } });
  expect(screen.getByText("Заявка принята")).toBeTruthy();
  expect(screen.queryByText("Не оплачено")).toBeNull();
  expect(screen.getByText(/Счёт ещё не выставлен/)).toBeTruthy();
  expect(screen.getAllByRole("listitem")).toHaveLength(10);
  expect(bill()).toBeNull();
  fireEvent.change(select, { target: { value: "paid" } });
  expect(screen.getByText("Оплачены позиции №1–9")).toBeTruthy();
  expect(screen.queryByText(/Готовим отгрузку/)).toBeNull();
  expect(screen.getByText("Оплачено")).toBeTruthy();
  expect(screen.getByText(/Подобрали 9 из 10/)).toBeTruthy();
  expect(bill()).toBeNull();
  fireEvent.change(select, { target: { value: "initial" } });
  expect(bill()?.getAttribute("href")).toBe(href);
});

test("Ссылки на все неподобранные позиции, включая несмежные", () => {
  const view = getOrder(order, "paid");
  const received = getOrder(order, "received");
  const items = view.items.map((item, index) =>
    item.id === 3 ? received.items[index] : item,
  );
  const { container } = render(
    <Overview view={{ ...view, items, ...summarize(items) }} />,
  );
  const links = within(container).getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "#item-3",
    "#item-10",
  ]);
  expect(
    within(container).getByText("Оплачены позиции №1, 2, 4, 5, 6, 7, 8, 9"),
  ).toBeTruthy();
});
