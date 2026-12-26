"use client";
import { useEffect, useState, useRef } from "react";
import {
  Plus,
  Heart,
  ShoppingBag,
  ArrowRight,
  ScanQrCode,
  ReceiptText,
  Trash2,
  Check,
  ArrowLeft,
} from "lucide-react";
import { Storefront, Menu, Line, rupiah, statusText, Ticket } from "./model";
import { db, demo, storefront, menus, send, track } from "./data";

import { Promo, MenuGrid, Counter, ProductPage } from "./catalog";
import { Logo, Photo, Sheet } from "./common";

function orderKey(table: string) {
  return demo
    ? "active" + table
    : `active:${process.env.NEXT_PUBLIC_SUPABASE_URL}:${table}`;
}

export default function Page() {
  const [welcome, setWelcome] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setWelcome(false), 700);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <>
      {welcome && (
        <div className="welcome" aria-hidden="true">
          <Logo />
        </div>
      )}
      <CustomerPage />
    </>
  );
}

function CustomerPage() {
  const [table, setTable] = useState<string>();
  const [store, setStore] = useState<Storefront>({
    categories: [],
    banners: [],
  });
  const [list, setList] = useState<Menu[]>([]);
  const [cart, setCart] = useState<Line[]>([]),
    [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const [last, setLast] = useState("");
  const timerRef = useRef<number>(0);
  const scroll = useRef(0);
  useEffect(() => {
    function route() {
      const id = new URLSearchParams(location.search).get("menu");
      setDetail(id);
      requestAnimationFrame(() => window.scrollTo(0, id ? 0 : scroll.current));
    }
    route();
    setFavorites(JSON.parse(localStorage.getItem("albey-favorites") || "[]"));
    const seat = new URLSearchParams(location.search).get("meja");
    if (seat)
      setCart(
        JSON.parse(
          sessionStorage.getItem(orderKey(seat.padStart(2, "0")) + ":cart") ||
            "[]",
        ),
      );
    history.scrollRestoration = "manual";
    window.addEventListener("popstate", route);
    return () => {
      window.removeEventListener("popstate", route);
      window.clearTimeout(timerRef.current);
      history.scrollRestoration = "auto";
    };
  }, []);
  useEffect(() => {
    if (table)
      sessionStorage.setItem(orderKey(table) + ":cart", JSON.stringify(cart));
  }, [cart, table]);
  function toggle(m: Menu) {
    const ids = favorites.includes(m.id)
      ? favorites.filter((id) => id !== m.id)
      : [...favorites, m.id];
    setFavorites(ids);
    localStorage.setItem("albey-favorites", JSON.stringify(ids));
  }
  function visit(m: Menu) {
    scroll.current = window.scrollY;
    history.pushState(
      { fromCatalog: true },
      "",
      "/?meja=" + table + "&menu=" + m.id,
    );
    setDetail(m.id);
    window.scrollTo(0, 0);
  }
  function back() {
    if (history.state?.fromCatalog) {
      history.back();
      return;
    }
    history.replaceState(null, "", "/?meja=" + table);
    setDetail(null);
    window.scrollTo(0, scroll.current);
  }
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
      pending = false,
      loading = false;
    async function load() {
      if (loading) {
        pending = true;
        return;
      }
      loading = true;
      try {
        const [data, settings] = await Promise.all([menus(), storefront()]);
        if (!alive) return;
        setList(data);
        setStore(settings);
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
        if (pending && alive) {
          pending = false;
          void load();
        }
      }
    }
    load();
    const timer = setInterval(load, demo ? 1200 : 12000);
    const channel = db
      ?.channel("customer")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "categories" },
        load,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "banners" },
        load,
      )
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
    else change(index, line.qty);
    setLast(line.menu_id);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setLast(""), 950);
    if (detail) back();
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
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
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
      <main className="center customer-entry">
        <section className="entry">
          <Logo />
          <ScanQrCode size={48} />
          <h1>Scan QR di meja</h1>
          <p>Buka kamera HP dan arahkan ke kode QR untuk melihat menu.</p>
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
        </section>
      </main>
    );
  const total = cart.reduce((sum, l) => sum + l.qty * l.unit_price, 0);
  const count = cart.reduce((sum, l) => sum + l.qty, 0);
  const counts = new Map<string, number>();
  for (const l of cart)
    counts.set(l.menu_id, (counts.get(l.menu_id) ?? 0) + l.qty);
  const selected = list.find((m) => m.id === detail);
  const sold = cart.some(
    (l) => !list.find((m) => m.id === l.menu_id)?.is_available,
  );
  const actions = { add, favorites, toggle };
  function showCart() {
    setError("");
    setOpen(true);
  }
  return (
    <>
      {detail &&
        (selected ? (
          <ProductPage
            key={selected.id + JSON.stringify(selected.variants)}
            menu={selected}
            back={back}
            {...actions}
            already={counts.get(detail) ?? 0}
          />
        ) : (
          <main className="center">
            <Logo />
            <h2>
              {error || (ready ? "Menu tidak ditemukan" : "Memuat menu…")}
            </h2>
            <button onClick={back}>
              <ArrowLeft />
              Kembali ke menu
            </button>
          </main>
        ))}
      <main className="catalog" hidden={!!detail}>
        <header>
          <h1>
            <Logo />
          </h1>
          <div className="head-actions">
            <span className="table-tag">
              Meja <b>{table}</b>
            </span>
            <button
              className="icon"
              aria-pressed={onlySaved}
              aria-label="Favorit saya"
              onClick={() => setOnlySaved(!onlySaved)}
            >
              <Heart size={21} fill={onlySaved ? "currentColor" : "none"} />
            </button>
          </div>
        </header>
        {active.map((o) => (
          <div
            className={"progress " + o.status}
            key={o.id + o.status}
            role="status"
          >
            {o.status === "done" ? <Check size={18} /> : <i />}
            <b>{statusText[o.status]}</b>
            <span>{o.name}</span>
          </div>
        ))}
        {!onlySaved &&
          (ready ? (
            <Promo
              store={store}
              list={list}
              visit={visit}
              paused={!!detail || open}
            />
          ) : (
            <div className="banner skeleton" />
          ))}
        {error && !open && <p role="alert">{error}</p>}
        <MenuGrid
          store={store}
          list={list}
          visit={visit}
          {...actions}
          last={last}
          counts={counts}
          onlySaved={onlySaved}
          ready={ready}
        />
        {!!count && !detail && (
          <button className="cart" onClick={showCart}>
            <span className="cart-count" key={count}>
              <ShoppingBag size={22} />
              <b>{count}</b>
            </span>
            <span aria-live="polite">
              <small>{count} item</small>
              <strong key={total}>{rupiah(total)}</strong>
            </span>
            <span className="cart-link">
              Keranjang <ArrowRight size={18} />
            </span>
          </button>
        )}
        {open && (
          <Sheet label="Keranjang" close={() => !busy && setOpen(false)}>
            <h2>Keranjang</h2>
            {cart.length === 0 ? (
              <div className="empty">
                <ShoppingBag />
                <h3>Keranjang masih kosong</h3>
                <button className="cta" onClick={() => setOpen(false)}>
                  Lihat menu
                </button>
              </div>
            ) : (
              <>
                <div className="receipt">
                  <ReceiptText size={18} />
                  Meja {table}
                  <span>{count} item</span>
                </div>
                {cart.map((l, i) => {
                  const m = list.find((m) => m.id === l.menu_id);
                  return (
                    <div className="cart-line" key={i}>
                      {m && <Photo menu={m} />}
                      <div className="grow">
                        <h3>
                          {l.menu_name}
                          {!m?.is_available && " · Habis"}
                        </h3>
                        <p>{l.selected_variant.join(" · ")}</p>
                        <strong>{rupiah(l.unit_price * l.qty)}</strong>
                      </div>
                      <div>
                        <button
                          className="discard"
                          aria-label={"Hapus " + l.menu_name}
                          disabled={busy}
                          onClick={() => change(i, -l.qty)}
                        >
                          <Trash2 size={16} />
                        </button>
                        <Counter
                          value={l.qty}
                          min={0}
                          busy={busy}
                          onChange={(n) => change(i, n - l.qty)}
                        />
                      </div>
                    </div>
                  );
                })}
                <button
                  className="more"
                  disabled={busy}
                  onClick={() => setOpen(false)}
                >
                  <Plus size={17} />
                  Pesan Menu Lain
                </button>
                <textarea
                  placeholder="Catatan untuk dapur"
                  aria-label="Catatan untuk dapur"
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <div className="row subtotal">
                  Total pesanan<strong>{rupiah(total)}</strong>
                </div>
                <p>Bayar di kasir setelah selesai makan.</p>
                {sold && (
                  <p role="alert">Hapus menu yang habis untuk melanjutkan.</p>
                )}
                {error && <p role="alert">{error}</p>}
                <button
                  className="cta"
                  disabled={busy || sold}
                  onClick={checkout}
                >
                  {busy ? "Mengirim…" : "Kirim Pesanan"}
                  <ArrowRight size={19} />
                </button>
              </>
            )}
          </Sheet>
        )}
      </main>
    </>
  );
}
