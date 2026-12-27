"use client";
import { useState, useEffect, useRef } from "react";
import {
  Ellipsis,
  LayoutDashboard,
  ChartColumn,
  Images,
  ClipboardList,
  Bell,
  Settings,
  LogOut,
  Plus,
  Trash2,
  Pencil,
  Link2,
  ChefHat,
  BookOpen,
  ToggleRight,
  QrCode,
  Clock3,
  StickyNote,
  ImagePlus,
  ArrowRight,
  CheckCheck,
  CookingPot,
  CircleCheck,
  Inbox,
  Eye,
  EyeOff,
} from "lucide-react";
import { TableCodes } from "./table-codes";
import { Logo, SearchBar, Photo, Sheet } from "./common";
import { DiningTable, menuLink, Menu, Ticket, Storefront, categories, rupiah } from "./model";
import { Board, Overview } from "./operations";
import { StoreSettings } from "./store-settings";
import {
  diningTables,
  kitchenSound,
  setKitchenSound,
  storefront,
  db,
  demo,
  menus,
  orders,
  advance,
  stock,
  remove,
  save,
} from "./data";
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
function editorLabel(m: Menu) {
  return m.id ? "Edit Menu" : "Tambah Menu";
}
export default function Staff({ admin }: { admin: boolean }) {
  const [category, setCategory] = useState("");
  const [stockFilter, setStockFilter] = useState<"Semua" | "Tersedia" | "Habis">("Semua");
  const [showCategories, setShowCategories] = useState(false);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  const [more, setMore] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [manager, setManager] = useState(demo);
  const [visible, setVisible] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [allowed, setAllowed] = useState(false),
    [checked, setChecked] = useState(false);
  const [store, setStore] = useState<Storefront>({
    categories: [],
    banners: [],
  });
  const names = store.categories.map((c) => c.name);
  const [tab, setTab] = useState(admin ? "Dashboard" : "Antrean"),
    [query, setQuery] = useState("");
  const [items, setItems] = useState<Menu[]>([]),
    [tickets, setTickets] = useState<Ticket[]>([]);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [edit, setEdit] = useState<Menu>();
  const [soundEnabled, setSoundEnabled] = useState<boolean>();
  const refresh = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    if (!db) {
      setAllowed(demo);
      setChecked(true);
      return;
    }
    const { data } = db.auth.onAuthStateChange((_, session) => {
      const role = session?.user.app_metadata.staff_role;
      setManager(role === "admin");
      setAllowed(role === "admin" || (!admin && role === "kitchen"));
      setChecked(true);
    });
    return () => data.subscription.unsubscribe();
  }, [admin]);
  useEffect(() => {
    if (!allowed) return;
    let alive = true,
      pending = false,
      loading = false;
    let fetchError = "";
    async function load() {
      if (loading) {
        pending = true;
        return;
      }
      loading = true;
      try {
        const needsOrders =
          !admin || ["Dashboard", "Pesanan", "Laporan Penjualan"].includes(tab);
        const [data, next, settings, sound, seats] = await Promise.all([
          menus(),
          needsOrders ? orders() : [],
          admin ? storefront() : null,
          !admin || tab === "Pesanan" || tab === "Pengaturan Toko"
            ? kitchenSound().catch(() => null)
            : undefined,
          needsOrders || tab === "QR Meja"
            ? diningTables().catch(() => null)
            : undefined,
        ]);
        if (!alive) return;
        if (fetchError) {
          setError((prev) => (prev === fetchError ? "" : prev));
          fetchError = "";
        }
        if (seats) setTables(seats);
        else if (seats === null) {
          fetchError = "Nama meja belum bisa dimuat. Mencoba lagi…";
          setError(fetchError);
        }
        setItems(data);
        if (settings) setStore(settings);
        if (sound === null) {
          fetchError = "Gagal memuat pengaturan suara. Mencoba lagi…";
          setError(fetchError);
        } else if (sound !== undefined) {
          setSoundEnabled(sound);
        }
        setTickets(next);
        if (alive) setLoaded(true);
      } catch (e) {
        if (alive) {
          fetchError = (e as Error).message;
          setError(fetchError);
        }
      } finally {
        loading = false;
        if (pending && alive) {
          pending = false;
          void load();
        }
      }
    }
    refresh.current = load;
    load();
    const timer = setInterval(load, demo ? 1200 : 12000);
    const channel = db
      ?.channel("staff")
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
        { event: "*", schema: "public", table: "orders" },
        load,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "store_settings" },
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
  async function signOut() {
    if (admin && !confirm("Keluar dari akun admin?")) return;
    if (!db) {
      location.assign("/");
      return;
    }
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error) throw error;
  }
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
      <main className="center login">
        <section className="entry">
          <Logo />
          <h1>{admin ? "Masuk Admin" : "Masuk Dapur"}</h1>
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
            <label>
              Email staf
              <input
                autoComplete="username"
                name="email"
                required
                type="email"
                placeholder="Email staf"
              />
            </label>
            <label>
              Kata sandi
              <span className="password">
                <input
                  name="password"
                  required
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Kata sandi"
                />
                <button
                  aria-label={
                    visible ? "Sembunyikan kata sandi" : "Lihat kata sandi"
                  }
                  onClick={() => setVisible(!visible)}
                  type="button"
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            <button className="cta" disabled={busy}>
              {busy ? "Memeriksa…" : "Masuk"} <ArrowRight size={18} />
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
        </section>
      </main>
    );
  const tabs = admin
    ? [
        "Dashboard",
        "Pesanan",
        "Kelola Menu",
        "Banner",
        "QR Meja",
        "Laporan Penjualan",
        "Pengaturan Toko",
      ]
    : ["Antrean", "Stok Menu"];
  const primary = ["Dashboard", "Pesanan", "Kelola Menu", "Laporan Penjualan"];
  const icons = (
    admin
      ? [
          LayoutDashboard,
          ClipboardList,
          BookOpen,
          Images,
          QrCode,
          ChartColumn,
          Settings,
        ]
      : [Inbox, ToggleRight]
  ).map((Icon) => <Icon key={Icon.displayName} size={18} />);
  const managing = tab === "Kelola Menu";
  const counts = new Map<string, number>();
  for (const { category } of items) {
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const filters: [string, number][] = [["", items.length], ...counts];
  const activeCategory = counts.has(category) ? category : "";
  const terms = query.toLowerCase().trim().split(/\s+/);
  const results = items.filter((m) => {
    if (activeCategory && m.category !== activeCategory) return false;
    const haystack = (m.name + " " + m.category).toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
  const available = results.filter((m) => m.is_available).length;
  const stockCounts = { Semua: results.length, Tersedia: available, Habis: results.length - available };
  const matching = stockFilter === "Semua"
    ? results
    : results.filter((m) => m.is_available === (stockFilter === "Tersedia"));

  function resetFilters() {
    setCategory("");
    setQuery("");
    setStockFilter("Semua");
  }
  function go(title: string) {
    setShowCategories(false);
    resetFilters();
    setError("");
    if (title !== tab) setLoaded(false);
    setTab(title);
    window.scrollTo(0, 0);
  }
  return (
    <main className={admin ? "admin" : "kitchen"}>
      <div className="brand">
        <Logo />
      </div>
      <header>
        <h1>{admin ? tab : "Dapur"}</h1>
        <div className="row">
          {(!admin || tab === "Pesanan") && soundEnabled && (
            <OrderAlarm pending={tickets.some((t) => t.status === "new")} />
          )}
          {!admin && (
            <button
              className="kitchen-exit"
              aria-label="Keluar dari Dapur"
              aria-haspopup="dialog"
              onClick={() => setExitOpen(true)}
            >
              <LogOut size={15} /> Keluar
            </button>
          )}
        </div>
      </header>
      <nav>
        {tabs.map((title, i) => (
          <button
            key={title}
            className={admin && !primary.includes(title) ? "wide-only" : ""}
            aria-pressed={title === tab}
            onClick={() => go(title)}
          >
            {icons[i]}
            {title}
          </button>
        ))}
        {admin ? (
          <>
            <a className="wide-only" href="/dapur">
              <ChefHat size={18} />
              Dapur
            </a>
            <button
              className="more-ops"
              aria-haspopup="dialog"
              aria-pressed={!primary.includes(tab)}
              onClick={() => setMore(true)}
            >
              <Ellipsis size={19} />
              Lainnya
            </button>
          </>
        ) : (
          manager && (
            <a href="/admin">
              <LayoutDashboard size={18} />
              Admin
            </a>
          )
        )}
      </nav>
      {!admin && exitOpen && (
        <Sheet
          label="Keluar dari Dapur"
          close={() => !busy && setExitOpen(false)}
        >
          <div className="exit-confirm">
            <LogOut size={22} />
            <h2>Keluar dari Dapur?</h2>
            <p>
              Antrean dan suara pesanan di perangkat ini akan berhenti sampai
              kamu masuk lagi.
            </p>
            <div className="row">
              <button disabled={busy} onClick={() => setExitOpen(false)}>
                Batal
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  setExitOpen(false);
                  void run(signOut);
                }}
              >
                {busy ? "Keluar…" : "Ya, keluar"}
              </button>
            </div>
          </div>
        </Sheet>
      )}
      {admin && more && (
        <Sheet label="Menu lainnya" close={() => setMore(false)}>
          <h2>Menu lainnya</h2>
          <div className="ops-more">
            {tabs.map(
              (title, i) =>
                !primary.includes(title) && (
                  <button
                    key={title}
                    aria-pressed={tab === title}
                    onClick={() => {
                      setMore(false);
                      go(title);
                    }}
                  >
                    {icons[i]}
                    {title}
                  </button>
                ),
            )}
            <a href="/dapur">
              <ChefHat size={18} />
              Dapur
            </a>
          </div>
        </Sheet>
      )}

      {managing && (
        <div
          className="catalog-tabs"
          role="group"
          aria-label="Kelola menu dan kategori"
        >
          <button
            aria-pressed={!showCategories}
            onClick={() => setShowCategories(false)}
          >
            Menu <span>{items.length}</span>
          </button>
          <button
            aria-pressed={showCategories}
            onClick={() => {
              resetFilters();
              setShowCategories(true);
            }}
          >
            Kategori <span>{names.length}</span>
          </button>
        </div>
      )}
      {managing && loaded && !names.length && !showCategories && (
        <button onClick={() => setShowCategories(true)}>
          Tambah kategori terlebih dahulu
        </button>
      )}
      {error && !edit && <p role="alert">{error}</p>}
      {tab === "Dashboard" || tab === "Laporan Penjualan" ? (
        loaded ? (
          <Overview
            key={tab}
            items={items}
            tickets={tickets}
            tables={tables}
            report={tab !== "Dashboard"}
            go={go}
          />
        ) : (
          <div className="skeleton" />
        )
      ) : (managing && showCategories) || tab === "Banner" ? (
        loaded ? (
          <StoreSettings
            key={tab}
            store={store}
            items={items}
            banner={tab === "Banner"}
            onSaved={async () => {
              await refresh.current();
            }}
          />
        ) : (
          <div className="skeleton" />
        )
      ) : tab === "Pengaturan Toko" ? (
        <section className="ops">
          <div className="panel sound-setting">
            <div>
              <h2>Suara pesanan baru</h2>
              <p>
                Bel di Dapur dan Pesanan berulang sampai semua pesanan baru mulai diproses.
              </p>
            </div>
            {!loaded || soundEnabled === undefined ? (
              <p>Memuat…</p>
            ) : (
              <button
                role="switch"
                aria-label="Suara pesanan baru"
                aria-checked={soundEnabled}
                disabled={busy}
                onClick={() => run(() => setKitchenSound(!soundEnabled))}
              >
                <span />
                {soundEnabled ? "Aktif" : "Nonaktif"}
              </button>
            )}
          </div>
          <div className="panel sound-setting account-setting">
            <div>
              <h2>Akun admin</h2>
              <p>{db ? "Akhiri sesi di perangkat ini." : "Mode demo"}</p>
            </div>
            {db ? (
              <button
                className="sign-out"
                disabled={busy}
                onClick={() => run(signOut)}
              >
                <LogOut size={16} /> Keluar
              </button>
            ) : (
              <a href="/">Kembali ke menu</a>
            )}
          </div>
        </section>
      ) : tab === "QR Meja" ? (
        <TableCodes tables={tables} refresh={() => refresh.current()} />
      ) : tab === "Antrean" || tab === "Pesanan" ? (
        loaded ? (
          <Board
            kitchen={!admin}
            tables={tables}
            tickets={tickets}
            items={items}
            busy={busy}
            run={run}
          />
        ) : (
          <div className="skeleton" />
        )
      ) : (
        <>
          <div className="toolbar">
            <SearchBar
              value={query}
              change={setQuery}
              label="Cari menu"
            />
            {managing && (
              <button
                className="cta"
                disabled={!names.length}
                onClick={() =>
                  setEdit({ ...empty, category: activeCategory || names[0] })
                }
              >
                <Plus size={16} /> Tambah Menu
              </button>
            )}
          </div>
          {loaded && items.length > 0 && (
            <div className="menu-filters">
              <div className="menu-categories" role="group" aria-label="Filter kategori menu">
                {filters.map(([name, count]) => (
                  <button
                    key={name}
                    aria-label={name || "Semua"}
                    aria-pressed={activeCategory === name}
                    onClick={() => setCategory(name)}
                  >
                    {name || "Semua"} <span>{count}</span>
                  </button>
                ))}
              </div>
              <div className="catalog-tabs" role="group" aria-label="Filter stok menu">
                {(["Semua", "Tersedia", "Habis"] as const).map((status) => (
                  <button
                    key={status}
                    aria-pressed={stockFilter === status}
                    onClick={() => setStockFilter(status)}
                  >
                    {status} <span>{stockCounts[status]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <section key={tab} className="inventory">
            {!loaded ? (
              <div className="skeleton" />
            ) : (
              !matching.length && (
                <div className="empty">
                  <BookOpen />
                  <h3>
                    {items.length ? "Menu tidak ditemukan" : "Belum ada menu"}
                  </h3>
                  {(query || activeCategory || stockFilter !== "Semua") && (
                    <button onClick={resetFilters}>
                      Atur ulang filter
                    </button>
                  )}
                </div>
              )
            )}
            {matching.map((m) => (
              <article key={m.id}>
                <Photo menu={m} />
                <div className="grow">
                  <small>{m.category}</small>
                  <h3>{m.name}</h3>
                  <p>{rupiah(m.price)}</p>
                  {managing && (
                    <div className="menu-tools">
                      <button
                        aria-label={"Edit " + m.name}
                        onClick={() => setEdit(m)}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        aria-label={"Salin link " + m.name}
                        onClick={async () => {
                          const url = menuLink(m.id);
                          try {
                            await navigator.clipboard.writeText(url);
                            setCopied(m.id);
                          } catch {
                            prompt("Salin link menu", url);
                          }
                        }}
                      >
                        <Link2 size={14} /> {copied === m.id ? "Tersalin" : "Salin link"}
                      </button>
                    </div>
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
        <Sheet
          label={editorLabel(edit)}
          close={() => !busy && setEdit(undefined)}
        >
          <h2>{editorLabel(edit)}</h2>
          <Editor
            categories={names}
            menu={edit}
            busy={busy}
            submit={(m, photos) =>
              run(async () => {
                await save(m, photos);
                setEdit(undefined);
              })
            }
          />
          {edit.id && (
            <button
              className="danger"
              disabled={busy}
              onClick={() =>
                confirm("Hapus " + edit.name + " dan banner terkait?") &&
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
function PhotoSlot({
  index,
  photo,
  change,
}: {
  index: number;
  photo?: string | File;
  change: (photo?: File) => void;
}) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!(photo instanceof File)) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const src = typeof photo === "string" ? photo : preview;
  const label = index === 0 ? "Foto utama" : "Foto " + (index + 1);
  return (
    <div className="photo-slot">
      <label>
        {photo ? <img alt="" src={src} /> : <ImagePlus size={20} />}
        <span>{label}</span>
        <input
          aria-label={label}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) change(file);
            e.target.value = "";
          }}
        />
      </label>
      {photo && (
        <button
          type="button"
          aria-label={"Hapus " + label}
          onClick={() => change()}
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );
}

function Editor({
  categories,
  menu,
  submit,
  busy,
}: {
  menu: Menu;
  categories: string[];
  submit: (m: Menu, photos: (string | File)[]) => void;
  busy: boolean;
}) {
  const [groups, setGroups] = useState(() =>
    structuredClone(menu.variants ?? []),
  );
  const [photos, setPhotos] = useState<(string | File)[]>(() =>
    [menu.image_url, ...(menu.gallery_urls ?? [])].filter(Boolean),
  );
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
          photos,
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
      <fieldset className="menu-photos">
        <legend>Foto produk</legend>
        {[0, 1, 2].map((i) => (
          <PhotoSlot
            key={i}
            index={i}
            photo={photos[i]}
            change={(file) => {
              const next = photos.slice();
              if (file) next[i] = file;
              else next.splice(i, 1);
              setPhotos(next.filter(Boolean));
            }}
          />
        ))}
      </fieldset>
      <div className="edit-pair">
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
      </div>
      <label className="available">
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
          <small>Nama opsi dan tambahan harga (Rp)</small>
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
        className="add-group"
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


function OrderAlarm({ pending }: { pending: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  function play(audio: HTMLAudioElement) {
    audio.play().catch((error) => {
      if (error.name === "AbortError") return;
      setReady(false);
      setFailed(error.name !== "NotAllowedError");
    });
  }

  useEffect(() => {
    const audio = ref.current!;
    if (pending) {
      play(audio);
      navigator.vibrate?.(200);
    }
    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, [pending]);

  return (
    <>
      <audio
        ref={ref}
        src="/notification.mp3"
        preload="auto"
        loop={pending}
        onPlaying={() => {
          setReady(true);
          setFailed(false);
        }}
      />
      <button
        className={ready ? "icon" : "enable-sound"}
        aria-label={ready ? "Tes suara" : "Aktifkan suara"}
        title={ready ? "Tes suara" : "Aktifkan suara di perangkat ini"}
        onClick={() => play(ref.current!)}
      >
        <Bell size={18} />
        {!ready && (failed ? "Coba lagi" : "Aktifkan suara")}
      </button>
    </>
  );
}
