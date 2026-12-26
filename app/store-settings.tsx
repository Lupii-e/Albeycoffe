import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, ImagePlus } from "lucide-react";
import { menuLink, Banner, Category, Menu, Storefront } from "./model";
import { Sheet } from "./common";
import { updateStore, deleteSetting } from "./data";

type Props = {
  store: Storefront;
  items: Menu[];
  banner: boolean;
  onSaved: () => Promise<void>;
};
export function StoreSettings({ store, items, banner, onSaved }: Props) {
  const [edit, setEdit] = useState<Banner | Category>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File>();
  const [src, setSrc] = useState("");
  const table = banner ? "banners" : "categories";
  const noun = banner ? "Banner" : "Kategori";
  const rows = banner ? store.banners : store.categories;
  useEffect(() => {
    if (!file) return;
    const tmp = URL.createObjectURL(file);
    setSrc(tmp);
    return () => URL.revokeObjectURL(tmp);
  }, [file]);
  function linkedMenu(link: string) {
    try {
      const url = new URL(link, location.origin);
      if (url.origin !== location.origin || url.pathname !== "/") return;
      return items.find((m) => m.id === url.searchParams.get("menu"));
    } catch {
      return undefined;
    }
  }
  function open(entry: Category | Banner) {
    setEdit(entry);
    setSrc(entry.image_url);
    setFile(undefined);
    setError("");
  }
  async function apply(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
      setEdit(undefined);
      await onSaved();
    } catch (e) {
      const reason = (e as Error).message;
      setError(
        reason.includes("duplicate key")
          ? "Nama kategori sudah digunakan."
          : reason.includes("foreign key")
            ? "Periksa menu yang masih terkait."
            : reason,
      );
    } finally {
      setBusy(false);
    }
  }
  const label = (edit?.id ? "Edit " : "Tambah ") + noun;
  const linked =
    edit && "name" in edit && items.some((m) => m.category === edit.name);
  return (
    <section className="ops">
      <div className="row config-head">
        <p>
          {banner
            ? "Gunakan gambar 3:1. Salin link produk dari Kelola Menu."
            : "Perubahan nama kategori berlaku untuk semua menu terkait."}
        </p>
        <button
          className="cta"
          disabled={banner && !items.length}
          onClick={() =>
            open(
              banner
                ? {
                    id: "",
                    menu_id: items[0].id,
                    image_url: "",
                    enabled: true,
                    position: Math.min(999, rows.length + 1),
                  }
                : { id: "", name: "", image_url: "" },
            )
          }
        >
          <Plus size={18} />
          Tambah {noun}
        </button>
      </div>
      {!edit && error && <p role="alert">{error}</p>}
      <div className={"settings-grid " + table}>
        {rows.map((r) => {
          const promo = "menu_id" in r;
          const menu = promo ? items.find((m) => m.id === r.menu_id) : null;
          const title = promo ? menu?.name ?? "Menu dihapus" : r.name;
          return (
            <article key={r.id}>
              <img src={r.image_url} alt={title} />
              <div className="row">
                <div className="grow">
                  <h3>{title}</h3>
                  <p>
                    {promo
                      ? "Urutan " +
                        r.position +
                        " · " +
                        (r.enabled
                          ? menu?.is_available
                            ? "Aktif"
                            : "Menu habis"
                          : "Nonaktif")
                      : items.filter((m) => m.category === r.name).length +
                        " menu"}
                  </p>
                </div>
                <button
                  className="icon"
                  aria-label={"Edit " + title}
                  onClick={() => open(r)}
                >
                  <Pencil size={17} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {!rows.length && (
        <div className="empty">
          <ImagePlus />
          <h3>Belum ada {noun.toLowerCase()}</h3>
        </div>
      )}
      {edit && (
        <Sheet label={label} close={() => !busy && setEdit(undefined)}>
          <h2>{label}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const get = (key: string) => String(form.get(key) ?? "").trim();
              let fields: Banner | Category;
              if ("menu_id" in edit) {
                const target = linkedMenu(get("link"));
                if (!target) {
                  setError("Pilih menu atau tempel link detail menu dari toko ini.");
                  return;
                }
                fields = {
                  id: edit.id,
                  image_url: edit.image_url,
                  enabled: edit.enabled,
                  position: edit.position,
                  menu_id: target.id,
                };
              } else {
                const name = get("name");
                if (!name || name.toLowerCase() === "semua") {
                  setError("Isi nama kategori yang valid.");
                  return;
                }
                fields = { ...edit, name };
              }
              apply(() => updateStore(table, fields, file));
            }}
          >
            <label className={banner ? "upload banner-upload" : "upload"}>
              {src ? <img alt="Pratinjau" src={src} /> : <ImagePlus />}
              <span>{src ? "Ganti foto" : "Unggah foto"}</span>
              <input
                type="file"
                required={!edit.image_url}
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </label>
            {banner && (
              <p className="banner-size">Rasio 3:1 · Ukuran ideal 990 × 330 px</p>
            )}
            {"menu_id" in edit ? (
              <label>
                Link menu
                <input
                  name="link"
                  required
                  list="menu-links"
                  placeholder="Pilih atau tempel link menu"
                  defaultValue={edit.id ? menuLink(edit.menu_id) : ""}
                />
                <datalist id="menu-links">
                  {items.map((m) => (
                    <option key={m.id} value={menuLink(m.id)}>
                      {m.name}
                    </option>
                  ))}
                </datalist>
              </label>
            ) : (
              <label>
                Nama kategori
                <input
                  required
                  name="name"
                  defaultValue={edit.name}
                  maxLength={40}
                />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="cta" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan " + noun}
            </button>
          </form>
          {edit.id &&
            (linked ? (
              <p>
                Pindahkan menu ke kategori lain sebelum menghapus kategori ini.
              </p>
            ) : (
              <button
                className="danger"
                disabled={busy}
                onClick={() =>
                  confirm("Hapus " + noun.toLowerCase() + " ini?") &&
                  apply(() => deleteSetting(table, edit.id))
                }
              >
                <Trash2 size={16} />
                Hapus {noun}
              </button>
            ))}
        </Sheet>
      )}
    </section>
  );
}
