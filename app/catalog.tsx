import { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
} from "lucide-react";
import { Storefront, lineFor, Line, Menu, rupiah } from "./model";
import { Photo, SearchBar, Sheet } from "./common";

type OpenProduct = (menu: Menu) => void;
export function Promo({
  list,
  visit,
  store,
  paused,
}: {
  store: Storefront;
  paused: boolean;
  list: Menu[];
  visit: OpenProduct;
}) {
  const [index, setIndex] = useState(0);
  const origin = useRef(0);
  const slides = store.banners.flatMap((c) => {
    const menu = list.find((m) => m.is_available && m.id === c.menu_id);
    return menu && c.enabled ? [{ ...c, menu }] : [];
  });
  const [interacting, setInteracting] = useState(false);
  const [focused, setFocused] = useState(false);
  const count = slides.length;
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (count < 2 || paused || focused || interacting) return;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (document.hidden || motion.matches) return;
      timer = window.setTimeout(() => setIndex((i) => (i + 1) % count), 4000);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      motion.removeEventListener("change", schedule);
    };
  }, [count, index, paused, focused, interacting]);
  if (!count) return null;
  const current = index % count;
  function move(delta: number) {
    setIndex((current + delta + count) % count);
  }
  return (
    <section
      className="banner"
      aria-label="Pilihan Albey"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setInteracting(true);
      }}
      onPointerLeave={() => setInteracting(false)}
      onFocus={(e) => {
        setFocused(e.target.matches(":focus-visible"));
      }}
      onBlur={() => setFocused(false)}
      onTouchStart={(e) => {
        setInteracting(true);
        origin.current = e.touches[0].clientX;
      }}
      onTouchCancel={() => setInteracting(false)}
      onTouchEnd={(e) => {
        setInteracting(false);
        const distance = e.changedTouches[0].clientX - origin.current;
        if (Math.abs(distance) > 48) move(distance < 0 ? 1 : -1);
      }}
    >
      <div
        className="promo-track"
        style={{ translate: -100 * current + "% 0" }}
      >
        {slides.map((slide, i) => (
          <button
            key={slide.id}
            className="promo"
            inert={i !== current}
            onClick={() => visit(slide.menu)}
          >
            <img
              alt={slide.menu.name}
              src={slide.image_url}
              fetchPriority={i === 0 ? "high" : "auto"}
            />
          </button>
        ))}
      </div>
      {slides.length > 1 && (
        <>
          <div className="dots">
            {slides.map((c, i) => (
              <button
                key={c.id}
                aria-label={"Tampilkan " + c.menu.name}
                aria-pressed={i === current}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <div className="arrows">
            <button aria-label="Sebelumnya" onClick={() => move(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label="Berikutnya" onClick={() => move(1)}>
              <ChevronRight />
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function Counter({
  value,
  onChange,
  min = 1,
  busy = false,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  busy?: boolean;
}) {
  return (
    <div className="counter">
      <button
        aria-label="Kurangi jumlah"
        disabled={busy || value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </button>
      <b key={value}>{value}</b>
      <button
        aria-label="Tambah jumlah"
        disabled={busy || value >= 99}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}
export function Favorite({
  menu,
  saved,
  toggle,
}: {
  menu: Menu;
  saved: boolean;
  toggle: OpenProduct;
}) {
  return (
    <button
      aria-label={"Favorit " + menu.name}
      aria-pressed={saved}
      className="icon favorite"
      onClick={() => toggle(menu)}
    >
      <Heart size={19} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
type Actions = {
  add: (line: Line) => void;
  toggle: OpenProduct;
  favorites: string[];
};
export function ProductPage({
  menu,
  back,
  add,
  toggle,
  favorites,
  already,
}: { menu: Menu; back: () => void; already: number } & Actions) {
  return (
    <main className="product-page">
      <section>
        <div className="product-hero">
          <ProductGallery menu={menu} />
          <div className="row product-nav">
            <button className="icon" onClick={back} aria-label="Kembali ke menu">
              <ArrowLeft />
            </button>
            <Favorite
              menu={menu}
              saved={favorites.includes(menu.id)}
              toggle={toggle}
            />
          </div>
        </div>
        <ProductOptions menu={menu} already={already} add={add} />
      </section>
    </main>
  );
}

function ProductGallery({ menu }: { menu: Menu }) {
  const photos = [menu.image_url, ...(menu.gallery_urls ?? [])].filter(Boolean);
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  if (photos.length < 2) {
    return <div className="large-photo"><Photo menu={menu} /></div>;
  }
  function show(index: number) {
    const el = track.current!;
    el.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
  }
  return (
    <div className="large-photo gallery">
      <div
        className="gallery-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setActive(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {photos.map((url, i) => (
          <img key={i} src={url} alt={menu.name + ", foto " + (i + 1)} />
        ))}
      </div>
      <button className="icon" aria-label="Foto sebelumnya"
        onClick={() => show((active + photos.length - 1) % photos.length)}>
        <ChevronLeft size={18} />
      </button>
      <button className="icon" aria-label="Foto berikutnya"
        onClick={() => show((active + 1) % photos.length)}>
        <ChevronRight size={18} />
      </button>
      <div className="dots">
        {photos.map((_, i) => (
          <button key={i} aria-label={"Foto " + (i + 1)}
            aria-pressed={i === active} onClick={() => show(i)} />
        ))}
      </div>
    </div>
  );
}

function ProductOptions({
  menu,
  already,
  add,
  compact = false,
}: {
  menu: Menu;
  already: number;
  add: Actions["add"];
  compact?: boolean;
}) {
  const [choice, setChoice] = useState(
    menu.variants?.map((g) => g.options[0].label) ?? [],
  );
  const [qty, setQty] = useState(1);
  const line = menu.is_available ? lineFor(menu, choice, qty) : null;
  const valid = already + qty <= 99;
  return (
    <div className="summary">
      {compact ? (
        <div className="variant-head">
          <Photo menu={menu} />
          <div>
            <small>Pilih varian</small>
            <h2>{menu.name}</h2>
          </div>
        </div>
      ) : (
        <>
          <div className="product-title">
            <h1>{menu.name}</h1>
            <strong>{rupiah(line?.unit_price ?? menu.price)}</strong>
          </div>
          <small>{menu.category}</small>
          {menu.description && <p>{menu.description}</p>}
        </>
      )}
      {compact && (
        <div className="row price">
          <strong>{rupiah(line?.unit_price ?? menu.price)}</strong>
          <Counter value={qty} onChange={setQty} />
        </div>
      )}
      {menu.variants?.map((g, i) => (
        <fieldset key={i}>
          <legend>{g.group}</legend>
          <div className="variants">
            {g.options.map((o) => (
              <button
                key={o.label}
                aria-pressed={choice[i] === o.label}
                onClick={() =>
                  setChoice(choice.map((v, j) => (j === i ? o.label : v)))
                }
              >
                <span>
                  {o.label}
                  {o.extra_price > 0 && (
                    <small> +{rupiah(o.extra_price)}</small>
                  )}
                </span>
                {compact && choice[i] === o.label && <Check size={16} />}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="product-action">
        {!compact && <Counter value={qty} onChange={setQty} />}
        <button
          disabled={!line || !valid}
          className="cta"
          onClick={() => line && add(line)}
        >
          {compact && <ShoppingBag size={19} />}
          {!line ? (
            "Habis"
          ) : !valid ? (
            "Maksimal 99 per menu"
          ) : (
            <>
              Tambah{compact ? " · " : " "}
              <span>{rupiah(line.unit_price * qty)}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

const sorts = ["Urutan awal", "Harga terendah", "Harga tertinggi", "Nama A–Z"];
function animateAddition(button: HTMLButtonElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const photo = button
    .closest("article")
    ?.querySelector<HTMLImageElement>(".thumb img");
  if (!photo) return;
  const source = photo.getBoundingClientRect();
  requestAnimationFrame(() => {
    const cart = document.querySelector(".cart-count");
    if (!cart) return;
    const dest = cart.getBoundingClientRect();
    const preview = photo.cloneNode() as HTMLImageElement;
    preview.className = "cart-preview";
    preview.setAttribute("aria-hidden", "true");
    document.body.appendChild(preview);
    const x = source.x + source.width / 2 - 26,
      y = source.y + source.height / 2 - 26;
    const tx = dest.x + dest.width / 2 - 26,
      ty = dest.y + dest.height / 2 - 26;
    const flight = preview.animate(
      [
        { transform: `translate(${x}px,${y}px) scale(.7)`, opacity: 0 },
        {
          transform: `translate(${x}px,${y - 24}px) scale(1)`,
          opacity: 1,
          offset: 0.24,
        },
        { transform: `translate(${tx}px,${ty}px) scale(.35)`, opacity: 0 },
      ],
      { duration: 530, easing: "cubic-bezier(.2,.55,.35,1)" },
    );
    flight.onfinish = () => preview.remove();
    flight.oncancel = () => preview.remove();
  });
}

export function MenuGrid({
  store,
  list,
  visit,
  add,
  toggle,
  favorites,
  onlySaved,
  counts,
  last,
  ready,
}: {
  list: Menu[];
  visit: OpenProduct;
  onlySaved: boolean;
  counts: Map<string, number>;
  last: string;
  store: Storefront;
  ready: boolean;
} & Actions) {
  const [variantId, setVariantId] = useState<string>();
  const variantMenu = list.find((m) => m.id === variantId);
  function closeVariants() {
    setVariantId(undefined);
  }
  const [cat, setCat] = useState("Semua"),
    [query, setQuery] = useState("");
  const [sort, setSort] = useState(0),
    [available, setAvailable] = useState(false),
    [filters, setFilters] = useState(false);
  const categories = store.categories.map((c) => c.name);
  useEffect(() => {
    if (cat !== "Semua" && !store.categories.some((c) => c.name === cat))
      setCat("Semua");
  }, [store.categories, cat]);
  const filtered = list.filter(
    (m) =>
      (cat === "Semua" || m.category === cat) &&
      (!onlySaved || favorites.includes(m.id)) &&
      (!available || m.is_available) &&
      m.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  if (sort === 1) filtered.sort((a, b) => a.price - b.price);
  if (sort === 2) filtered.sort((a, b) => b.price - a.price);
  if (sort === 3) filtered.sort((a, b) => a.name.localeCompare(b.name, "id"));
  return (
    <>
      <div className="tools">
        <div className="find">
          <SearchBar change={setQuery} value={query} />
          <button
            aria-label="Filter dan urutkan"
            aria-pressed={!!sort || available}
            className="icon filter"
            onClick={() => setFilters(true)}
          >
            <SlidersHorizontal size={20} />
          </button>
        </div>
        <nav className="tiles" aria-label="Kategori">
          {["Semua", ...categories].map((c, i) => (
            <button key={c} aria-pressed={c === cat} onClick={() => setCat(c)}>
              <span>
                <img
                  alt=""
                  src={
                    i === 0
                      ? "/category-0.webp"
                      : store.categories[i - 1].image_url
                  }
                />
              </span>
              {c}
            </button>
          ))}
        </nav>
      </div>
      <div className="row menu-heading">
        <h2>
          {onlySaved
            ? "Favorit saya"
            : query
              ? "Hasil pencarian"
              : cat === "Semua"
                ? "Semua Menu"
                : cat}
        </h2>
        <p>{ready && filtered.length + " menu"}</p>
      </div>
      {!ready ? (
        <div className="products">
          {[0, 1, 2, 3].map((i) => (
            <div className="skeleton" key={i} />
          ))}
        </div>
      ) : (
        <div className="products" key={cat + sort + onlySaved}>
          {filtered.map((m, i) => {
            const qty = counts.get(m.id) ?? 0;
            return (
              <article
                className="product"
                key={m.id}
                style={{ animationDelay: Math.min(i, 7) * 35 + "ms" }}
              >
                <button
                  className="product-info"
                  onClick={() => visit(m)}
                  aria-label={"Lihat " + m.name}
                >
                  <span className="thumb">
                    <Photo menu={m} />
                    {!m.is_available && <span className="sold">Habis</span>}
                  </span>
                  <span className="product-name">{m.name}</span>
                  <span className="description">{m.description}</span>
                </button>
                <Favorite
                  menu={m}
                  saved={favorites.includes(m.id)}
                  toggle={toggle}
                />
                <div className="row">
                  <strong>{rupiah(m.price)}</strong>
                  <button
                    className={"quick" + (qty ? " chosen" : "")}
                    disabled={!m.is_available || qty >= 99}
                    aria-label={"Tambah " + m.name}
                    aria-haspopup={m.variants?.length ? "dialog" : undefined}
                    onClick={(e) => {
                      if (m.variants?.length) {
                        setVariantId(m.id);
                        return;
                      }
                      animateAddition(e.currentTarget);
                      add(lineFor(m, []));
                    }}
                  >
                    {qty > 0 && <b key={qty}>{qty}</b>}
                    <span>{last === m.id ? <Check /> : <Plus />}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {ready && !filtered.length && (
        <div className="empty">
          {onlySaved && !favorites.length ? (
            <>
              <Heart />
              <h3>Belum ada favorit</h3>
              <p>Ketuk hati pada menu yang kamu suka.</p>
            </>
          ) : (
            <>
              <h3>Menu tidak ditemukan</h3>
              <button
                onClick={() => {
                  setCat("Semua");
                  setQuery("");
                  setSort(0);
                  setAvailable(false);
                }}
              >
                Atur ulang pencarian
              </button>
            </>
          )}
        </div>
      )}
      {variantMenu && (
        <Sheet label={"Pilih varian " + variantMenu.name} close={closeVariants}>
          <ProductOptions
            compact
            key={variantMenu.id + JSON.stringify(variantMenu.variants)}
            menu={variantMenu}
            already={counts.get(variantMenu.id) ?? 0}
            add={(line) => {
              add(line);
              closeVariants();
            }}
          />
        </Sheet>
      )}
      {filters && (
        <Sheet label="Filter dan urutkan" close={() => setFilters(false)}>
          <h2>Urutkan menu</h2>
          {sorts.map((s, i) => (
            <button
              key={s}
              className="sort row"
              aria-pressed={sort === i}
              onClick={() => setSort(i)}
            >
              {s}
              {sort === i && <Check />}
            </button>
          ))}
          <label className="available">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
            />
            Hanya menu tersedia
          </label>
          <button className="cta" onClick={() => setFilters(false)}>
            Tampilkan {filtered.length} menu
          </button>
        </Sheet>
      )}
    </>
  );
}
