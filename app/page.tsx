"use client";
import { useEffect, useState } from "react";
import { Plus, Minus, ArrowRight, LockKeyhole, ScanQrCode } from "lucide-react";
import {
  categories,
  lineFor,
  Menu,
  Line,
  rupiah,
  statusText,
  Ticket,
} from "./model";
import { db, demo, menus, send, track } from "./data";

import { SearchBar, Photo, Sheet } from "./common";

function orderKey(table: string) {
  return demo
    ? "active" + table
    : `active:${process.env.NEXT_PUBLIC_SUPABASE_URL}:${table}`;
}

export default function Page() {
  const [table, setTable] = useState<string>();
  const [list, setList] = useState<Menu[]>([]);
  const [cat, setCat] = useState("Semua"),
    [query, setQuery] = useState("");
  const [cart, setCart] = useState<Line[]>([]),
    [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string[]>([]),
    [item, setItem] = useState<Menu>();
  const [note, setNote] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [active, setActive] = useState<
    { id: string; name: string; status: Ticket["status"] }[]
  >([]);
  const [connected, setConnected] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const raw = new URLSearchParams(location.search).get("meja") || "";
    const seat = /^0?[1-9]$|^[1-9]\d$/.test(raw) ? raw.padStart(2, "0") : "";
    setTable(seat);
    if (!seat) return;
    let alive = true,
      loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const data = await menus();
        if (!alive) return;
        setList(data);
        setReady(true);
        const saved: { id: string; name: string }[] = JSON.parse(
          localStorage.getItem(orderKey(seat)) || "[]",
        );
        const states = await track(saved.map((o) => o.id));
        if (!alive) return;
        setError((previous) =>
          previous === "Koneksi terputus." ? "" : previous,
        );
        setActive(
          saved.flatMap((o) => {
            const status = states.find((t) => t.id === o.id)?.status;
            return status ? [{ ...o, status }] : [];
          }),
        );
      } catch (e) {
        if (alive) setError(demo ? "Koneksi terputus." : (e as Error).message);
      } finally {
        loading = false;
      }
    }
    load();
    const timer = setInterval(load, demo ? 1200 : 12000);
    const channel = db
      ?.channel("customer")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "menus" },
        load,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        load,
      )
      .subscribe();
    return () => {
      alive = false;
      clearInterval(timer);
      if (db && channel) db.removeChannel(channel);
    };
  }, [connected]);
  const finished = active
    .filter((o) => o.status === "done")
    .map((o) => o.id)
    .join(",");
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => {
      const key = orderKey(table!);
      localStorage.setItem(
        key,
        JSON.stringify(
          JSON.parse(localStorage.getItem(key) || "[]").filter(
            (o: Ticket) => !finished.split(",").includes(o.id),
          ),
        ),
      );
      setActive((prev) => prev.filter((o) => o.status !== "done"));
    }, 6500);
    return () => clearTimeout(timer);
  }, [finished, table]);
  function add(line: Line) {
    const index = cart.findIndex(
      (l) =>
        l.menu_id === line.menu_id &&
        l.unit_price === line.unit_price &&
        JSON.stringify(l.selected_variant) ===
          JSON.stringify(line.selected_variant),
    );
    if (index < 0) setCart([...cart, line]);
    else change(index, 1);
    setItem(undefined);
  }
  function change(index: number, delta: number) {
    setCart(
      cart
        .map((l, i) =>
          i === index ? { ...l, qty: Math.min(99, l.qty + delta) } : l,
        )
        .filter((l) => l.qty),
    );
  }
  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const id = await send(table!, note, cart);
      const key = orderKey(table!);
      const order = { id, name: cart[0].menu_name };
      setConnected(true);
      setCart([]);
      setOpen(false);
      setNote("");
      setActive((prev) => [...prev, { ...order, status: "new" }]);
      localStorage.setItem(
        key,
        JSON.stringify([
          ...JSON.parse(localStorage.getItem(key) || "[]"),
          order,
        ]),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (table === undefined) return null;
  if (!table)
    return (
      <main className="center">
        <ScanQrCode size={52} />
        <h1>Albey Coffe</h1>
        <p>Scan QR di meja untuk membuka menu.</p>
        {demo && (
          <>
            <a className="cta" href="/?meja=05">
              Coba Meja 05
            </a>
            <div className="row">
              <a href="/dapur">Dapur</a>
              <a href="/admin">Admin</a>
            </div>
            <small>Demo lokal</small>
          </>
        )}
      </main>
    );
  const filtered = list.filter(
    (m) =>
      (cat === "Semua" || m.category === cat) &&
      m.name.toLowerCase().includes(query),
  );
  const total = cart.reduce((n, l) => n + l.qty * l.unit_price, 0);
  return (
    <main className="catalog">
      <header>
        <h1>Albey Coffe</h1>
        <b className="badge">
          <LockKeyhole size={14} />
          Meja {table}
        </b>
      </header>
      {active.map((o) => (
        <div className="progress" key={o.id}>
          <i />
          {statusText[o.status]} · {o.name}
        </div>
      ))}
      <SearchBar change={setQuery} />
      <nav className="tiles">
        {["Semua", ...categories].map((c, i) => (
          <button
            key={c}
            aria-pressed={c === cat}
            onClick={() => setCat(c)}
            style={{
              backgroundImage:
                "linear-gradient(transparent 25%,#160b05cf),url(/" +
                [7, 0, 3, 6, 8][i] +
                ".webp)",
            }}
          >
            {c}
          </button>
        ))}
      </nav>
      <h2>{cat === "Semua" ? "Semua Menu" : cat}</h2>
      {error && !open && <p role="alert">{error}</p>}
      <div className="products">
        {filtered.map((m) => (
          <button
            className="product"
            key={m.id}
            disabled={!m.is_available}
            onClick={() => {
              if (m.variants?.length) {
                setChoice(m.variants.map((g) => g.options[0].label));
                setItem(m);
              } else add(lineFor(m, []));
            }}
          >
            <Photo menu={m} />
            {!m.is_available && <span className="sold">Habis</span>}
            <div className="detail">
              <h3>{m.name}</h3>
              <p>{m.description}</p>
              <div className="row">
                <strong>{rupiah(m.price)}</strong>
                <span className="plus">
                  <Plus size={20} />
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
      {!filtered.length && !error && (
        <p>{ready ? "Menu tidak ditemukan." : "Memuat menu…"}</p>
      )}
      {cart.length > 0 && (
        <button
          className="cart row"
          onClick={() => {
            setError("");
            setOpen(true);
          }}
        >
          <span>
            {cart.reduce((n, l) => n + l.qty, 0)} Item · {rupiah(total)}
          </span>
          <span>
            Keranjang <ArrowRight size={18} />
          </span>
        </button>
      )}
      {item && (
        <Sheet close={() => setItem(undefined)}>
          <h2>{item.name}</h2>
          {item.variants?.map((g, i) => (
            <fieldset key={i}>
              <legend>{g.group}</legend>
              {g.options.map((o) => (
                <button
                  key={o.label}
                  aria-pressed={choice[i] === o.label}
                  onClick={() =>
                    setChoice(choice.map((v, j) => (i === j ? o.label : v)))
                  }
                >
                  {o.label} {o.extra_price ? " +" + rupiah(o.extra_price) : ""}
                </button>
              ))}
            </fieldset>
          ))}
          <button className="cta" onClick={() => add(lineFor(item, choice))}>
            Tambah · {rupiah(lineFor(item, choice).unit_price)}
          </button>
        </Sheet>
      )}
      {open && (
        <Sheet close={() => !busy && setOpen(false)}>
          <h2>Keranjang</h2>
          {cart.map((l, i) => (
            <div className="row my-5" key={i}>
              <div>
                <strong>
                  {l.menu_name}{" "}
                  {!list.find((m) => m.id === l.menu_id)?.is_available &&
                    "· Habis"}
                </strong>
                <p>
                  {l.selected_variant.join(", ")} {rupiah(l.unit_price * l.qty)}
                </p>
              </div>
              <div className="counter">
                <button disabled={busy} onClick={() => change(i, -1)}>
                  <Minus />
                </button>
                {l.qty}
                <button disabled={busy} onClick={() => change(i, 1)}>
                  <Plus />
                </button>
              </div>
            </div>
          ))}
          <button onClick={() => setOpen(false)}>+ Pesan Menu Lain</button>
          <textarea
            placeholder="Catatan untuk dapur"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <p>Bayar di kasir setelah selesai makan.</p>
          {cart.some(
            (l) => !list.find((m) => m.id === l.menu_id)?.is_available,
          ) && (
            <p role="alert">
              Hapus menu yang habis dari keranjang untuk lanjut.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="cta"
            disabled={
              busy ||
              !cart.length ||
              cart.some(
                (l) => !list.find((m) => m.id === l.menu_id)?.is_available,
              )
            }
            onClick={checkout}
          >
            {busy ? "Mengirim…" : "Kirim Pesanan · " + rupiah(total)}
          </button>
        </Sheet>
      )}
    </main>
  );
}
