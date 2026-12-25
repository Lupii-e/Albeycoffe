import { useEffect, useState } from "react";
import {
  type LucideIcon,
  Clock3,
  StickyNote,
  Download,
  CookingPot,
  CheckCheck,
  Inbox,
  ArrowRight,
  ClipboardList,
  TrendingUp,
  ReceiptText,
  ShoppingBag,
  ChefHat,
  CalendarDays,
} from "lucide-react";
import { Ticket, Menu, rupiah } from "./model";
import { type Sale, jakartaDate, completed, advance } from "./data";
const stages = [
  { status: "new", title: "Pesanan baru", icon: Inbox },
  { status: "cooking", title: "Proses", icon: CookingPot },
  { status: "done", title: "Selesai", icon: CheckCheck },
] as const;
const clock = (date: string) =>
  new Date(date).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  });
const value = (order: Sale) =>
  order.order_items.reduce((n, l) => n + l.qty * l.unit_price, 0);
type OrdersProps = { tickets: Ticket[]; items: Menu[] };
export function Board({
  tickets,
  items,
  busy,
  run,
}: OrdersProps & {
  busy: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [filter, setFilter] = useState("all");
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const current = tickets.filter(
    (t) =>
      t.status !== "done" || jakartaDate(t.updated_at) === jakartaDate(time),
  );
  const buckets = stages.map((stage) => {
    const rows = current.filter((t) => t.status === stage.status);
    if (stage.status === "done")
      rows.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
    return { ...stage, rows };
  });
  const photos = new Map(items.map((m) => [m.id, m.image_url]));
  return (
    <section className="ops">
      <div className="ranges">
        <button
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
        >
          Semua ({current.length})
        </button>
        {buckets.map((b) => (
          <button
            key={b.status}
            aria-pressed={filter === b.status}
            onClick={() => setFilter(b.status)}
          >
            {b.title} ({b.rows.length})
          </button>
        ))}
      </div>
      <div className={"lanes " + (filter === "all" ? "" : "single-lane")}>
        {buckets
          .filter((b) => filter === "all" || filter === b.status)
          .map(({ status, title, icon: Icon, rows }) => (
            <section className={"lane " + status} key={status}>
              <h2>
                <Icon size={18} />
                {title}
                <span>{rows.length}</span>
              </h2>
              {!rows.length && (
                <p className="vacant">
                  {status === "done"
                    ? "Belum ada yang selesai hari ini"
                    : "Belum ada pesanan"}
                </p>
              )}
              {rows.map((o) => (
                <article className="ticket" key={o.id}>
                  <div className="row">
                    <h3>Meja {o.table_number}</h3>
                    <small>
                      <Clock3 size={14} />
                      {clock(o.created_at)}
                    </small>
                  </div>
                  <p>
                    #{o.id.slice(0, 6).toUpperCase()} ·{" "}
                    {status === "done"
                      ? "Selesai " + clock(o.updated_at)
                      : Math.max(
                          0,
                          Math.floor((time - Date.parse(o.created_at)) / 60000),
                        ) + " menit"}
                  </p>
                  {o.order_items.map((l, i) => (
                    <div className="ticket-item" key={i}>
                      {photos.get(l.menu_id) && (
                        <img alt="" src={photos.get(l.menu_id)} />
                      )}
                      <div className="grow">
                        <strong>{l.menu_name}</strong>
                        <p>{l.selected_variant.join(" · ")}</p>
                      </div>
                      <b>{l.qty}×</b>
                    </div>
                  ))}
                  {o.note && (
                    <div className="note">
                      <StickyNote size={16} />
                      {o.note}
                    </div>
                  )}
                  <div className="row worth">
                    Total <b>{rupiah(value(o))}</b>
                  </div>
                  {status !== "done" && (
                    <button
                      className="cta"
                      disabled={busy}
                      onClick={() => run(() => advance(o))}
                    >
                      {status === "new" ? (
                        <>
                          <CookingPot size={18} />
                          Mulai Proses
                        </>
                      ) : (
                        <>
                          <CheckCheck size={18} />
                          Selesaikan
                        </>
                      )}
                    </button>
                  )}
                </article>
              ))}
            </section>
          ))}
      </div>
    </section>
  );
}

function exportOrders(data: Sale[], start: string, end: string) {
  const rows = [
    [
      "Tanggal WIB",
      "Waktu",
      "ID pesanan",
      "Meja",
      "Menu",
      "Varian",
      "Jumlah",
      "Harga satuan",
      "Total item",
    ],
    ...data.flatMap((t) =>
      t.order_items.map((l) => [
        jakartaDate(t.updated_at),
        clock(t.updated_at),
        t.id,
        t.table_number,
        l.menu_name,
        l.selected_variant.join(" / "),
        l.qty,
        l.unit_price,
        l.qty * l.unit_price,
      ]),
    ),
  ];
  const csv = rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[\s]*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Penjualan-" + start + "-" + end + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function Overview({
  items,
  tickets,
  report,
  go,
}: OrdersProps & { report: boolean; go: (s: string) => void }) {
  const [today, setToday] = useState(() => jakartaDate());
  useEffect(() => {
    const timer = setInterval(() => setToday(jakartaDate()), 15000);
    return () => clearInterval(timer);
  }, []);

  const [from, setStart] = useState(today),
    [until, setEnd] = useState(today);
  const start = report ? from : today,
    end = report ? until : today;
  const [sales, setSales] = useState<Sale[]>(),
    [error, setError] = useState("");
  const [limit, setLimit] = useState(12);
  const [version, setVersion] = useState(0);
  const doneKey = tickets
    .filter((o) => o.status === "done")
    .map((o) => o.id)
    .join();
  const valid = start && end && start <= end && end <= today;
  useEffect(() => {
    const controller = new AbortController();
    setSales(undefined);
    setError("");
    setLimit(12);
    if (!valid) return;
    if (start === today && end === today) {
      setSales(
        tickets
          .filter(
            (t) => t.status === "done" && jakartaDate(t.updated_at) === today,
          )
          .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)),
      );
      return;
    }
    completed(start, end, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setSales(rows);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [start, end, valid, doneKey, version, today]);
  const [includeTest, setIncludeTest] = useState(true);
  const testOrder = (t: Sale) =>
    /^(tes|test|uji)\b/i.test(t.note?.trim() ?? "");
  const samples = sales?.filter(testOrder).length ?? 0;
  const rows = (sales ?? []).filter((t) => includeTest || !testOrder(t));
  const sum = rows.reduce((n, o) => n + value(o), 0);
  const products = new Map<
    string,
    { name: string; qty: number; amount: number }
  >();
  let units = 0;
  const trend = new Map<string, number>();
  for (const o of rows) {
    const key =
      start === end
        ? clock(o.updated_at).slice(0, 2) + ".00"
        : jakartaDate(o.updated_at);
    trend.set(key, (trend.get(key) ?? 0) + value(o));
    for (const l of o.order_items) {
      const m = products.get(l.menu_name) ?? {
        name: l.menu_name,
        qty: 0,
        amount: 0,
      };
      units += l.qty;
      m.qty += l.qty;
      m.amount += l.qty * l.unit_price;
      products.set(l.menu_name, m);
    }
  }
  const ranked = Array.from(products.values()).sort((a, b) => b.qty - a.qty);
  const peak = Array.from(trend.values()).reduce((a, b) => Math.max(a, b), 1);
  const pending = tickets.filter((t) => t.status !== "done");
  function period(days: number) {
    setStart(jakartaDate(Date.parse(today) - 86400000 * (days - 1)));
    setEnd(today);
  }
  return (
    <section className="ops">
      {report ? (
        <>
          <div className="ranges">
            {[1, 7, 30].map((n) => (
              <button
                key={n}
                aria-pressed={
                  end === today &&
                  start === jakartaDate(Date.parse(today) - 86400000 * (n - 1))
                }
                onClick={() => period(n)}
              >
                {n === 1 ? "Hari ini" : n + " hari"}
              </button>
            ))}
          </div>
          <div className="dates">
            <label>
              Dari
              <input
                type="date"
                value={start}
                max={today}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              Sampai
              <input
                type="date"
                max={today}
                min={start}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
            <button
              className="cta"
              disabled={!rows.length || !valid}
              onClick={() => exportOrders(rows, start, end)}
            >
              <Download size={17} />
              Unduh CSV
            </button>
          </div>
        </>
      ) : (
        <div className="row opdate">
          <CalendarDays size={17} />
          {new Date(today).toLocaleDateString("id-ID", {
            dateStyle: "full",
            timeZone: "Asia/Jakarta",
          })}{" "}
          · WIB
        </div>
      )}
      <p>
        Penjualan dihitung dari pesanan selesai berdasarkan waktu selesai (WIB).
        Nominal ini belum memverifikasi pembayaran kasir.
      </p>
      {!valid ? (
        <p role="alert">Pilih rentang tanggal yang valid.</p>
      ) : error ? (
        <p role="alert">
          {error}{" "}
          <button onClick={() => setVersion(version + 1)}>Coba lagi</button>
        </p>
      ) : !sales ? (
        <div className="skeleton" />
      ) : (
        <>
          {samples > 0 && (
            <label className="test-orders">
              <input
                type="checkbox"
                checked={includeTest}
                onChange={(e) => setIncludeTest(e.target.checked)}
              />
              Sertakan {samples} pesanan dengan catatan diawali “Tes”, “Test”,
              atau “Uji”
            </label>
          )}
          <div className="metrics">
            {(
              [
                ["Penjualan", rupiah(sum), TrendingUp],
                ["Pesanan selesai", rows.length, ReceiptText],
                ["Item terjual", units, ShoppingBag],
                [
                  "Rata-rata pesanan",
                  rupiah(Math.round(sum / (rows.length || 1))),
                  ClipboardList,
                ],
              ] as [string, string | number, LucideIcon][]
            ).map(([title, val, Icon]) => (
              <div key={String(title)}>
                <span>
                  <Icon size={16} />
                  {title}
                </span>
                <b>{val}</b>
              </div>
            ))}
          </div>
          {!report && (
            <button className="live-link" onClick={() => go("Pesanan")}>
              <ChefHat />{" "}
              <span>
                Pesanan aktif
                <small>
                  {pending.filter((t) => t.status === "new").length} baru masuk
                  · {pending.filter((t) => t.status === "cooking").length}{" "}
                  diproses
                </small>
              </span>
              <ArrowRight />
            </button>
          )}
          <div className="split-ops">
            <section className="panel">
              <h2>Penjualan {start === end ? "per jam" : "per hari"}</h2>
              {trend.size ? (
                <div className="plot">
                  {Array.from(trend)
                    .reverse()
                    .map(([label, n]) => (
                      <div key={label}>
                        <small>
                          {label.includes("-")
                            ? label.split("-").reverse().join("/")
                            : label}
                        </small>
                        <div>
                          <i style={{ width: (100 * n) / peak + "%" }} />
                        </div>
                        <b>{rupiah(n)}</b>
                      </div>
                    ))}
                </div>
              ) : (
                <p>Belum ada pesanan selesai.</p>
              )}
            </section>
            <section className="panel">
              <h2>Menu terlaris</h2>
              {!ranked.length && <p>Belum ada item terjual.</p>}
              {ranked.slice(0, report ? undefined : 5).map((m) => (
                <div key={m.name} className="row best">
                  <b>{m.name}</b>
                  <span>{m.qty}×</span>
                  <strong>{rupiah(m.amount)}</strong>
                </div>
              ))}
            </section>
          </div>
          {!report ? (
            <div className="ranges">
              <button onClick={() => go("Laporan Penjualan")}>
                Laporan penjualan <ArrowRight size={16} />
              </button>
              <button onClick={() => go("Stok Cepat")}>
                {items.filter((m) => !m.is_available).length} menu habis{" "}
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <section className="panel history">
              <h2>Riwayat pesanan selesai</h2>
              {!rows.length && <p>Belum ada transaksi pada periode ini.</p>}
              {rows.slice(0, limit).map((t) => (
                <details key={t.id}>
                  <summary>
                    Meja {t.table_number} · {jakartaDate(t.updated_at)}{" "}
                    {clock(t.updated_at)} <b>{rupiah(value(t))}</b>
                  </summary>
                  {t.note && <p>{t.note}</p>}
                  {t.order_items.map((l, i) => (
                    <p className="row" key={i}>
                      {l.qty}× {l.menu_name} {l.selected_variant.join(" · ")}
                      <strong>{rupiah(l.qty * l.unit_price)}</strong>
                    </p>
                  ))}
                </details>
              ))}
              {limit < rows.length && (
                <button onClick={() => setLimit(limit + 20)}>
                  Lihat lainnya
                </button>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}
