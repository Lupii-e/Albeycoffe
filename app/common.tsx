import { Search, X, Coffee } from "lucide-react";
import { Menu } from "./model";
export function SearchBar({ change }: { change: (s: string) => void }) {
  return (
    <label className="search">
      <Search size={19} />
      <input
        placeholder="Cari menu..."
        type="search"
        onChange={(e) => change(e.target.value.trim().toLowerCase())}
      />
    </label>
  );
}
export function Photo({ menu }: { menu: Menu }) {
  return menu.image_url ? (
    <img src={menu.image_url} alt="" />
  ) : (
    <div className="placeholder">
      <Coffee />
    </div>
  );
}
export function Sheet({
  children,
  close,
}: {
  children: React.ReactNode;
  close: () => void;
}) {
  return (
    <div className="overlay" onClick={close}>
      <section
        role="dialog"
        aria-modal="true"
        className="sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <button aria-label="Tutup" className="close" onClick={close}>
          <X />
        </button>
        {children}
      </section>
    </div>
  );
}
