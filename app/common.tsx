import { useEffect, useRef } from "react";
import { Search, X, Coffee } from "lucide-react";
import { Menu } from "./model";
export function Logo() {
  return <img className="logo" src="/logo.webp" alt="Albey Coffe" />;
}
export function SearchBar({
  change,
  value,
  label = "Cari menu",
}: {
  change: (s: string) => void;
  value?: string;
  label?: string;
}) {
  return (
    <label className="search">
      <Search size={20} />
      <input
        aria-label={label}
        placeholder={label + "..."}
        type="search"
        value={value}
        onChange={(e) => change(e.target.value)}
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
  label,
}: {
  children: React.ReactNode;
  close: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-label={label}
      ref={ref}
      className="sheet"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet-inner">
        <button aria-label="Tutup" className="icon close" onClick={close}>
          <X size={21} />
        </button>
        {children}
      </div>
    </dialog>
  );
}
