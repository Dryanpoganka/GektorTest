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

function Overview({ view: v }: { view: OrderView }) {
  const pending = v.items.find((i) => i.status === "pending");
  const paid = v.paymentStatus === "paid";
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
            {v.stage === "complete"
              ? "Подбор завершён"
              : v.stage === "received"
                ? "В очереди на подбор"
                : "Подбираем товары"}
          </strong>
        </p>
        <h2>
          Подобрали {v.processedCount} из {v.totalCount} позиций
        </h2>
        <div className={s.track} aria-hidden="true">
          {v.items.map((item) => (
            <i key={item.id} data-ready={item.status === "matched"} />
          ))}
        </div>
        {v.stage === "received" ? (
          <p>
            Мы подберём товары и подготовим предложение. Пока от вас ничего не
            требуется.
          </p>
        ) : (
          pending && (
            <>
              <p>
                Вне счёта —{" "}
                <a tabIndex={0} id="progress" href={"#item-" + pending.id}>
                  №{pending.id} {pending.clientName}
                </a>
              </p>
              <p>
                Мы уточним цену, итог может измениться. Пока от вас ничего не
                требуется.
              </p>
            </>
          )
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
              : "За " + v.processedCount + " подобранных позиций"}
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
          paid && <p>Готовим отгрузку. Обновлённого PDF пока нет.</p>
        )}
      </div>
    </section>
  );
}

function Position({ item: i, canReturn }: { item: Item; canReturn: boolean }) {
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
          {canReturn && (
            <a tabIndex={0} href="#progress">
              К сводке <ArrowUp size={16} />
            </a>
          )}
        </div>
      )}
    </li>
  );
}

export function App() {
  const [scenario, setScenario] = useState<Scenario>("initial");
  const v = getOrder(order, scenario);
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
          <h2 id="items">Сверка позиций</h2>
          <div className={s.sheet}>
            <div aria-hidden="true" className={s.head}>
              <span>№</span>
              <span>Ваша заявка</span>
              <span>Предложение поставщика</span>
              <span>Кол-во</span>
              <span>Цена за ед.</span>
              <span>Сумма</span>
              <span>Отгрузка</span>
            </div>
            <ol>
              {v.items.map((item) => (
                <Position
                  key={item.id}
                  item={item}
                  canReturn={v.stage === "matching"}
                />
              ))}
            </ol>
            {v.totalKopecks !== null && (
              <footer>
                Итого за {v.processedCount} позиций{" "}
                <strong>{formatMoney(v.totalKopecks)}</strong>
              </footer>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
