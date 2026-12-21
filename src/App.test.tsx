// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { App } from "./App";
test("При смене сценария скрывает старый счёт и восстанавливает исходный", () => {
  render(<App />);
  const select = screen.getByRole("combobox");
  const bill = () => screen.queryByRole("link", { name: /Скачать счёт/ });
  expect(screen.getByText(/Цена и срок пока неизвестны/)).toBeTruthy();
  const href = bill()?.getAttribute("href");
  expect(href).toBe("/materials/invoice-demo.pdf");
  fireEvent.change(select, { target: { value: "received" } });
  expect(screen.getByText(/Подобрали 0 из 10/)).toBeTruthy();
  expect(bill()).toBeNull();
  fireEvent.change(select, { target: { value: "paid" } });
  expect(screen.getByText("Оплачено")).toBeTruthy();
  expect(screen.getByText(/Подобрали 9 из 10/)).toBeTruthy();
  expect(bill()).toBeNull();
  fireEvent.change(select, { target: { value: "initial" } });
  expect(bill()?.getAttribute("href")).toBe(href);
});
