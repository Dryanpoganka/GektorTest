import { useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Building2,
  ChevronDown,
  Download,
  Clock3,
  FileText,
  SlidersHorizontal,
} from "lucide-react";
import { order } from "./data";
import {
  formatMoney,
  getOrder,
  matchedNumbers,
  type OrderView,
  type Item,
  type Scenario,
} from "./domain";
import s from "./App.module.scss";

function Payer({ payer }: { payer: OrderView["payer"] }) {
  return (
    <details>
      <summary>
        <Building2 size={18} />
        {payer.name}
        <ChevronDown size={16} />
      </summary>
      <div className={s.payer}>
        <b>Плательщик</b>
        <span>ИНН {payer.inn}</span>
        <span>КПП {payer.kpp}</span>
        <span>{payer.address}</span>
        <span>{payer.email}</span>
        <small>{payer.note}</small>
      </div>
    </details>
  );
}

export function Overview({ view: v }: { view: OrderView }) {
  const pending = v.items.filter((i) => i.status === "pending");
  const paid = v.paymentStatus === "paid";
  if (v.stage === "received") {
    return (
      <section
        className={s.received}
        aria-label="Обработка заявки"
        aria-live="polite"
      >
        <Clock3 size={22} />
        <div>
          <h2>Заявка принята</h2>
          <p>
            Подбор ещё не начался. Когда подберём товары, здесь появятся цены и
            сроки отгрузки.
          </p>
          <p>Счёт ещё не выставлен. От вас пока ничего не требуется.</p>
        </div>
      </section>
    );
  }
  return (
    <section
      className={s.overview}
      aria-label="Обработка заявки"
      aria-live="polite"
    >
      <div>
        <p className={s.steps}>
          Заявка принята <ArrowRight size={15} />{" "}
          <strong>
            {v.stage === "complete" ? "Подбор завершён" : "Подбираем товары"}
          </strong>
        </p>
        <h2>
          Подобрали {v.processedCount} из {v.totalCount} позиций
        </h2>
        {pending.length > 0 && (
          <>
            <p className={s.excluded}>
              Вне счёта —
              {pending.map((item, index) => (
                <a
                  key={item.id}
                  tabIndex={0}
                  className={s.jump}
                  id={index === 0 ? "progress" : undefined}
                  href={"#item-" + item.id}
                  aria-label={`№${item.id} ${item.clientName}`}
                >
                  №{item.id}
                  {pending.length === 1 && " " + item.clientName}
                </a>
              ))}
            </p>
            <p>
              {paid
                ? "Стоимость остальных товаров уточняем."
                : "Итог может измениться после подбора."}{" "}
              Пока ничего делать не нужно.
            </p>
          </>
        )}
      </div>
      <div className={s.bill}>
        <div>
          <p className={s.steps}>
            {v.invoice ? (
              <>
                <FileText size={17} />
                Счёт {v.invoice.number}
              </>
            ) : paid ? (
              "Сумма оплаты"
            ) : (
              "Стоимость товаров"
            )}
            <span>{paid ? "Оплачено" : "Не оплачено"}</span>
          </p>
          <strong className={s.total}>
            {v.totalKopecks === null ? "Уточняем" : formatMoney(v.totalKopecks)}
          </strong>
          <p>
            {v.totalKopecks === null
              ? "Счёт ещё не выставлен"
              : (paid ? "Оплачены позиции №" : "В счёте позиции №") +
                matchedNumbers(v.items)}
          </p>
        </div>
        {v.invoice ? (
          <div>
            <a
              tabIndex={0}
              className={s.download}
              download={v.invoice.filename}
              href={v.invoice.url}
            >
              <Download size={19} />
              Скачать счёт <span>PDF</span>
            </a>
            <small>Учебный счёт, не для оплаты</small>
          </div>
        ) : (
          paid && (
            <p>Исходный PDF не отражает оплату. Обновлённого счёта пока нет.</p>
          )
        )}
      </div>
    </section>
  );
}

function Position({ item: i }: { item: Item }) {
  const ready = i.status === "matched";
  return (
    <li className={s.row} id={"item-" + i.id} tabIndex={-1}>
      <span className={s.number}>{String(i.id).padStart(2, "0")}</span>
      <div>
        <small className={s.label}>Ваша заявка</small>
        {i.clientName}
      </div>
      <div className={s.offer}>
        {ready ? (
          <ArrowRight className={s.connector} size={20} />
        ) : (
          <Clock3 size={18} className={s.connector} />
        )}
        <small className={s.label}>Предложение поставщика</small>
        {ready ? (
          <>
            {i.supplierName.replace(/(\d) мм/g, "$1\u00a0мм")}
            <small>Арт. {i.supplierSku}</small>
          </>
        ) : (
          <>
            Ожидает подбора<small>Цена и срок пока неизвестны</small>
          </>
        )}
      </div>
      <div className={s.qty}>
        <small className={s.label}>Количество</small>
        {i.quantity} {i.unit}
      </div>
      {ready ? (
        <>
          <div className={s.price}>
            <small className={s.label}>Цена за ед.</small>
            {formatMoney(i.unitPriceKopecks)}
          </div>
          <strong className={s.sum}>
            <small className={s.label}>Сумма</small>
            {formatMoney(i.lineTotalKopecks)}
          </strong>
          <div className={s.eta}>
            <small className={s.label}>Отгрузка</small>
            {i.shippingEta ?? "Срок уточняем"}
          </div>
        </>
      ) : (
        <div className={s.pending}>
          В счёт не входит
          <a tabIndex={0} href="#progress">
            К сводке <ArrowUp size={16} />
          </a>
        </div>
      )}
    </li>
  );
}

export function App() {
  const [scenario, setScenario] = useState<Scenario>("initial");
  const v = getOrder(order, scenario);
  const received = v.stage === "received";
  return (
    <>
      <header>
        <div className={s.wrap}>
          <b>Гектор</b>
          <span>Кабинет покупателя</span>
          <label>
            <SlidersHorizontal size={16} />
            Демо
            <select
              value={scenario}
              onChange={(e) => setScenario(e.target.value as Scenario)}
              aria-label="Демо-сценарий"
            >
              <option value="initial">Исходная заявка</option>
              <option value="received">Заявка получена</option>
              <option value="paid">Оплата поступила</option>
            </select>
          </label>
        </div>
      </header>
      <main className={s.wrap}>
        <div className={s.title}>
          <h1>Заявка №{v.number}</h1>
          <Payer payer={v.payer} />
        </div>
        <Overview view={v} />
        <section aria-labelledby="items">
          <h2 id="items">{received ? "Товары в заявке" : "Сверка позиций"}</h2>
          <div className={s.sheet}>
            {!received && (
              <div aria-hidden="true" className={s.head}>
                <span>№</span>
                <span>Ваша заявка</span>
                <span>Предложение поставщика</span>
                <span>Кол-во</span>
                <span>Цена за ед.</span>
                <span>Сумма</span>
                <span>Отгрузка</span>
              </div>
            )}
            <ol>
              {v.items.map((item) =>
                received ? (
                  <li
                    key={item.id}
                    id={"item-" + item.id}
                    className={s.request}
                  >
                    <span className={s.number}>
                      {String(item.id).padStart(2, "0")}
                    </span>
                    <span>{item.clientName}</span>
                    <strong>
                      {item.quantity} {item.unit}
                    </strong>
                  </li>
                ) : (
                  <Position key={item.id} item={item} />
                ),
              )}
            </ol>
            {v.totalKopecks !== null && (
              <footer>
                {v.paymentStatus === "paid" ? "Оплачено" : "Итого"} за{" "}
                {v.processedCount} позиций{" "}
                <strong>{formatMoney(v.totalKopecks)}</strong>
              </footer>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
