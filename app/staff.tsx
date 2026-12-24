"use client";
import { useState, useEffect, useRef } from "react";
import {
  Bell,
  BellOff,
  LogOut,
  Plus,
  Trash2,
  Pencil,
  ChefHat,
  BookOpen,
  ToggleRight,
  QrCode,
} from "lucide-react";
import QR from "qrcode";
import { SearchBar, Photo, Sheet } from "./common";
import { Menu, Ticket, categories, rupiah } from "./model";
import { db, demo, menus, orders, advance, stock, remove, save } from "./data";
const empty: Menu = {
  id: "",
  name: "",
  description: "",
  price: 0,
  category: categories[0],
  variants: null,
  is_available: true,
  image_url: "",
};
const day = (date: string) =>
  new Date(date).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" });
function editorLabel(m: Menu) {
  return m.id ? "Edit Menu" : "Tambah Menu";
}
export default function Staff({ admin }: { admin: boolean }) {
  const [allowed, setAllowed] = useState(false),
    [checked, setChecked] = useState(false);
  const [tab, setTab] = useState(admin ? "Kelola Menu" : "Antrean"),
    [query, setQuery] = useState("");
  const [items, setItems] = useState<Menu[]>([]),
    [tickets, setTickets] = useState<Ticket[]>([]);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [edit, setEdit] = useState<Menu>();
  const sound = useRef<HTMLAudioElement | null>(null);
  const [ring, setRing] = useState(false);
  const refresh = useRef(() => {});
  useEffect(() => {
    if (!db) {
      setAllowed(demo);
      setChecked(true);
      return;
    }
    const { data } = db.auth.onAuthStateChange((_, session) => {
      const role = session?.user.app_metadata.staff_role;
      setAllowed(role === "admin" || (!admin && role === "kitchen"));
      setChecked(true);
    });
    return () => data.subscription.unsubscribe();
  }, [admin]);
  useEffect(() => {
    if (!allowed) return;
    let alive = true,
      loading = false;
    let known: Set<string> | undefined;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        if (admin) setItems(await menus());
        else {
          const next = await orders();
          if (!alive) return;
          if (
            known &&
            next.some((t) => t.status === "new" && !known!.has(t.id))
          ) {
            sound.current?.play().catch(() => setRing(false));
            navigator.vibrate?.(200);
          }
          known = new Set(next.map((t) => t.id));
          setTickets(next);
          if (tab === "Stok Menu") setItems(await menus());
        }
      } catch (e) {
        setError((e as Error).message);
      } finally {
        loading = false;
      }
    }
    refresh.current = load;
    load();
    const timer = setInterval(load, demo ? 1200 : 12000);
    const channel = db
      ?.channel("staff")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "menus" },
        load,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        load,
      )
      .subscribe();
    let lock: WakeLockSentinel | undefined;
    async function wake() {
      if (!admin && document.visibilityState === "visible") {
        lock = await navigator.wakeLock
          ?.request("screen")
          .catch(() => undefined);
        if (!alive) lock?.release();
      }
    }
    wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      alive = false;
      lock?.release();
      document.removeEventListener("visibilitychange", wake);
      clearInterval(timer);
      if (channel) db?.removeChannel(channel);
    };
  }, [allowed, admin, tab]);
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
      await refresh.current();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!checked) return null;
  if (!allowed)
    return (
      <main className="center">
        <h1>{admin ? "Admin" : "Dapur"}</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            run(async () => {
              if (!db) throw Error("Konfigurasi Supabase belum lengkap.");
              const { data, error } = await db.auth.signInWithPassword({
                email: String(values.get("email")),
                password: String(values.get("password")),
              });
              if (error) throw error;
              const role = data.user.app_metadata.staff_role;
              if (role !== "admin" && (admin || role !== "kitchen"))
                throw Error("Akses ditolak untuk akun ini.");
            });
          }}
        >
          <input name="email" required type="email" placeholder="Email staf" />
          <input
            name="password"
            required
            type="password"
            placeholder="Kata sandi"
          />
          <button className="cta" disabled={busy}>
            Masuk
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
      </main>
    );
  const done = tab === "Selesai";
  const queue = tickets.filter((o) =>
    done
      ? o.status === "done" &&
        day(o.updated_at) === day(new Date().toISOString())
      : o.status !== "done",
  );
  const tabs = admin
    ? ["Kelola Menu", "Stok Cepat", "QR Meja"]
    : ["Antrean", "Selesai", "Stok Menu"];
  return (
    <main className={admin ? "admin" : "kitchen"}>
      {admin && <h2 className="brand">Albey Coffe</h2>}
      <header>
        <h1>{admin ? tab : "Dapur"}</h1>
        <div className="row">
          {!admin && (
            <button
              aria-label="Tes suara"
              aria-pressed={ring}
              onClick={() =>
                run(async () => {
                  if (ring) {
                    sound.current = null;
                    setRing(false);
                    return;
                  }
                  const alert = new Audio("/alert.wav");
                  await alert.play();
                  sound.current = alert;
                  setRing(true);
                })
              }
            >
              {ring ? <Bell /> : <BellOff />}
            </button>
          )}
          {db ? (
            <button aria-label="Keluar" onClick={() => db?.auth.signOut()}>
              <LogOut />
            </button>
          ) : (
            <a href="/">Demo</a>
          )}
        </div>
      </header>
      <nav>
        {tabs.map((title, i) => {
          const Icon = [BookOpen, ToggleRight, QrCode][i];
          return (
            <button
              key={title}
              aria-pressed={title === tab}
              onClick={() => {
                setQuery("");
                setTab(title);
              }}
            >
              {admin && <Icon size={18} />}
              {title}
            </button>
          );
        })}
        {admin && (
          <a href="/dapur">
            <ChefHat size={18} />
            Dapur
          </a>
        )}
      </nav>
      {error && !edit && <p role="alert">{error}</p>}
      {tab === "QR Meja" ? (
        <Codes />
      ) : tab === "Antrean" || done ? (
        <section>
          <h2>{done ? "Selesai hari ini" : "Pesanan masuk"}</h2>
          {!queue.length && <p>Belum ada pesanan.</p>}
          {queue.map((o) => (
            <article key={o.id}>
              <div className="row">
                <h2>MEJA {o.table_number}</h2>
                <small>
                  {Math.max(
                    0,
                    Math.floor((Date.now() - Date.parse(o.created_at)) / 60000),
                  )}
                  m
                </small>
              </div>
              <div className={"state " + o.status}>
                {o.status === "new"
                  ? "Baru Masuk"
                  : done
                    ? "Selesai"
                    : "Sedang Dibuat"}
              </div>
              {o.order_items.map((l, i) => (
                <div className="my-3" key={i}>
                  <strong>
                    {l.qty} × {l.menu_name}
                  </strong>
                  <p>{l.selected_variant.join(" · ")}</p>
                </div>
              ))}
              {o.note && <div className="note">{o.note}</div>}
              {!done && (
                <button
                  className="cta"
                  disabled={busy}
                  onClick={() => run(() => advance(o))}
                >
                  {o.status === "new" ? "Mulai Buat" : "Selesai & Antar"}
                </button>
              )}
            </article>
          ))}
        </section>
      ) : (
        <>
          <div className="toolbar">
            <SearchBar change={setQuery} />
            {tab === "Kelola Menu" && (
              <button className="cta" onClick={() => setEdit(empty)}>
                <Plus size={18} /> Tambah Menu
              </button>
            )}
          </div>
          <section className="inventory">
            {items
              .filter((m) => m.name.toLowerCase().includes(query))
              .map((m) => (
                <article key={m.id}>
                  <Photo menu={m} />
                  <div className="grow">
                    <h3>{m.name}</h3>
                    <p>{rupiah(m.price)}</p>
                    {tab === "Kelola Menu" && (
                      <button
                        aria-label={"Edit " + m.name}
                        onClick={() => setEdit(m)}
                      >
                        <Pencil size={17} /> Edit
                      </button>
                    )}
                  </div>
                  <button
                    role="switch"
                    aria-label={"Stok " + m.name}
                    aria-checked={m.is_available}
                    disabled={busy}
                    onClick={() => run(() => stock(m))}
                  >
                    <span />
                    {m.is_available ? "Tersedia" : "Habis"}
                  </button>
                </article>
              ))}
          </section>
        </>
      )}
      {edit && (
        <Sheet close={() => !busy && setEdit(undefined)}>
          <h2>{editorLabel(edit)}</h2>
          <Editor
            menu={edit}
            busy={busy}
            submit={(m, file) =>
              run(async () => {
                await save(m, file);
                setEdit(undefined);
              })
            }
          />
          {edit.id && (
            <button
              className="danger"
              disabled={busy}
              onClick={() =>
                confirm("Hapus " + edit.name + "?") &&
                run(async () => {
                  await remove(edit.id);
                  setEdit(undefined);
                })
              }
            >
              <Trash2 size={18} /> Hapus menu
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </Sheet>
      )}
    </main>
  );
}
function Codes() {
  const [count, setCount] = useState(5),
    [codes, setCodes] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    Promise.all(
      Array.from({ length: count }, (_, i) =>
        QR.toDataURL(
          location.origin + "/?meja=" + String(i + 1).padStart(2, "0"),
          { width: 800 },
        ),
      ),
    ).then((data) => {
      if (alive) setCodes(data);
    });
    return () => {
      alive = false;
    };
  }, [count]);
  return (
    <>
      <label>
        Jumlah meja
        <input
          type="number"
          min={1}
          max={99}
          value={count || ""}
          onChange={(e) =>
            setCount(Math.min(99, Math.max(0, Math.floor(+e.target.value))))
          }
        />
      </label>
      <p>QR menggunakan alamat {location.origin}</p>
      <div className="products">
        {codes.map((src, i) => (
          <a key={i} download={"Meja-" + (i + 1) + ".png"} href={src}>
            <img src={src} alt="QR" />
            Unduh Meja {String(i + 1).padStart(2, "0")}
          </a>
        ))}
      </div>
    </>
  );
}
function Editor({
  menu,
  submit,
  busy,
}: {
  menu: Menu;
  submit: (m: Menu, file?: File) => void;
  busy: boolean;
}) {
  const [groups, setGroups] = useState(menu.variants ?? []);
  const [file, setFile] = useState<File>();
  function update() {
    setGroups(structuredClone(groups));
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        submit(
          {
            ...menu,
            name: String(data.get("name")).trim(),
            description: String(data.get("description")).trim(),
            price: Number(data.get("price")),
            category: String(data.get("category")),
            is_available: data.has("stock"),
            variants: groups.length ? groups : null,
          },
          file,
        );
      }}
    >
      <label>
        Nama menu
        <input
          name="name"
          required
          pattern=".*\S.*"
          maxLength={70}
          defaultValue={menu.name}
        />
      </label>
      <label>
        Deskripsi
        <input
          name="description"
          maxLength={120}
          defaultValue={menu.description}
        />
      </label>
      <label>
        Foto
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setFile(e.target.files?.[0])}
        />
      </label>
      <label>
        Harga (Rp)
        <input
          name="price"
          type="number"
          required
          min={0}
          max={10000000}
          defaultValue={menu.price}
        />
      </label>
      <label>
        Kategori
        <select name="category" defaultValue={menu.category}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        <input
          name="stock"
          type="checkbox"
          defaultChecked={menu.is_available}
        />{" "}
        Tersedia
      </label>
      {groups.map((g, i) => (
        <fieldset key={i}>
          <div className="row">
            <input
              placeholder="Nama grup"
              required
              value={g.group}
              onChange={(e) => {
                g.group = e.target.value;
                update();
              }}
            />
            <button
              type="button"
              aria-label="Hapus grup"
              onClick={() => setGroups(groups.filter((_, j) => i !== j))}
            >
              <Trash2 />
            </button>
          </div>
          {g.options.map((o, j) => (
            <div className="row" key={j}>
              <input
                placeholder="Opsi"
                required
                value={o.label}
                onChange={(e) => {
                  o.label = e.target.value;
                  update();
                }}
              />
              <input
                type="number"
                min={0}
                max={1000000}
                aria-label="Tambahan harga"
                value={o.extra_price}
                onChange={(e) => {
                  o.extra_price = +e.target.value;
                  update();
                }}
              />
              {g.options.length > 1 && (
                <button
                  type="button"
                  aria-label="Hapus opsi"
                  onClick={() => {
                    g.options.splice(j, 1);
                    update();
                  }}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              g.options.push({ label: "", extra_price: 0 });
              update();
            }}
          >
            + Opsi
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() =>
          setGroups([
            ...groups,
            { group: "", options: [{ label: "", extra_price: 0 }] },
          ])
        }
      >
        + Grup varian
      </button>
      <button className="cta" disabled={busy}>
        Simpan Menu
      </button>
    </form>
  );
}
