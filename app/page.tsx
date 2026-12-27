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
import { OrderStatus, type TrackedOrder } from "./order-status";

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
  const [tracking, setTracking] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const [last, setLast] = useState("");
  const timerRef = useRef<number>(0);
  const scroll = useRef(0);
  useEffect(() => {
    function route() {
      const params = new URLSearchParams(location.search);
      const order = params.get("pesanan");
      const id = params.get("menu");
      setTracking(order);
      setDetail(order ? null : id);
      requestAnimationFrame(() => window.scrollTo(0, id || order ? 0 : scroll.current));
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
  function showStatus(id: string) {
    scroll.current = window.scrollY;
    history.pushState(
      { fromCatalog: true },
      "",
      "/?meja=" + table + "&pesanan=" + encodeURIComponent(id),
    );
    setTracking(id);
    window.scrollTo(0, 0);
  }
  function back() {
    if (history.state?.fromCatalog) {
      history.back();
      return;
    }
    history.replaceState(null, "", "/?meja=" + table);
    setTracking(null);
    setDetail(null);
    window.scrollTo(0, scroll.current);
  }
  const [note, setNote] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [active, setActive] = useState<TrackedOrder[]>([]);
  const [tracked, setTracked] = useState(false);
  const [trackingError, setTrackingError] = useState(false);
  const [savedOrders, setSavedOrders] = useState<Omit<TrackedOrder, "status">[]>([]);
  function remember(orders: typeof savedOrders) {
    setSavedOrders(orders);
    try {
      localStorage.setItem(orderKey(table!), JSON.stringify(orders));
    } catch {
      setError("Status pesanan hanya tersedia selama halaman ini terbuka.");
    }
  }
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const raw = new URLSearchParams(location.search).get("meja") || "";
    const seat = /^0?[1-9]$|^[1-9]\d$/.test(raw) ? raw.padStart(2, "0") : "";
    setTable(seat);
    if (!seat) return;
    const key = orderKey(seat);
    function restore() {
      try {
        const orders = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(orders)) setSavedOrders(orders);
      } catch {
        setTrackingError(true);
      }
    }
    function syncOrders(event: StorageEvent) {
      if (event.key === key) restore();
    }
    restore();
    window.addEventListener("storage", syncOrders);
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
        setError((previous) =>
          previous === "Koneksi terputus." ? "" : previous,
        );
      } catch (e) {
        if (alive) {
          setError(demo ? "Koneksi terputus." : (e as Error).message);
        }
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
      .subscribe();
    return () => {
      alive = false;
      window.removeEventListener("storage", syncOrders);
      clearInterval(timer);
      if (db && channel) db.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!table) return;
    if (!savedOrders.length) {
      setActive([]);
      setTracked(true);
      return;
    }
    let alive = true;
    let loading = false;
    let pending = false;
    async function syncStatus() {
      if (loading) {
        pending = true;
        return;
      }
      loading = true;
      try {
        const states = await track(savedOrders.map((o) => o.id));
        if (!alive) return;
        setActive(
          savedOrders.flatMap((order) => {
            const status = states.find((t) => t.id === order.id)?.status;
            return status ? [{ ...order, status }] : [];
          }),
        );
        setTracked(true);
        setTrackingError(false);
      } catch {
        if (alive) setTrackingError(true);
      } finally {
        loading = false;
        if (pending && alive) {
          pending = false;
          void syncStatus();
        }
      }
    }
    void syncStatus();
    const timer = setInterval(syncStatus, demo ? 1200 : 12000);
    const channel = db
      ?.channel("customer-orders")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        syncStatus,
      )
      .subscribe((state) => {
        if (state === "SUBSCRIBED") void syncStatus();
      });
    function resume() {
      if (!document.hidden) void syncStatus();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", resume);
      clearInterval(timer);
      if (channel) db?.removeChannel(channel);
    };
  }, [savedOrders, table]);
  const finished = active
    .filter((o) => o.status === "done" && o.id !== tracking)
    .map((o) => o.id)
    .join(",");
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => {
      const ids = new Set(finished.split(","));
      remember(savedOrders.filter((o) => !ids.has(o.id)));
      setActive((prev) => prev.filter((o) => !ids.has(o.id)));
    }, 6500);
    return () => clearTimeout(timer);
  }, [finished, table, savedOrders]);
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
      const order = { id, name: cart[0].menu_name, items: cart };
      setActive((prev) => [...prev, { ...order, status: "new" }]);
      setCart([]);
      setOpen(false);
      setNote("");
      remember([...savedOrders, order]);
      showStatus(id);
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
  const currentOrder = active.find((order) => order.id === tracking);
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
      {tracking && (
        <OrderStatus
          table={table}
          order={currentOrder}
          loaded={tracked}
          offline={trackingError}
          back={back}
          menus={list}
        />
      )}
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
      <main className="catalog" hidden={!!detail || !!tracking}>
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
        {trackingError && active.length > 0 && (
          <p role="alert">Status pesanan sedang disambungkan kembali…</p>
        )}
        {active.map((o) => (
          <button
            className={"progress " + o.status}
            key={o.id}
            onClick={() => showStatus(o.id)}
          >
            {o.status === "done" ? <Check size={18} /> : <i />}
            <b>{statusText[o.status]}</b>
            <span>{o.name}</span>
            <ArrowRight size={15} />
          </button>
        ))}
        {!onlySaved &&
          (ready ? (
            <Promo
              store={store}
              list={list}
              visit={visit}
              paused={!!detail || !!tracking || open}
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
        {!!count && !detail && !tracking && (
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
