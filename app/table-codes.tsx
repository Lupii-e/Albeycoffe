import { useEffect, useState } from "react";
import { Download, Pencil, Plus, Printer } from "lucide-react";
import QR from "qrcode";
import { Sheet } from "./common";
import { saveTable } from "./data";
import type { DiningTable } from "./model";

const number = (id: number) => String(id).padStart(2, "0");

export function TableCodes({
  tables,
  refresh,
}: {
  tables: DiningTable[];
  refresh: () => Promise<void>;
}) {
  const [images, setImages] = useState<string[]>([]);
  const [edit, setEdit] = useState<DiningTable>();
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [qrError, setQrError] = useState(false);
  const ids = tables.map((t) => t.id).join(",");
  useEffect(() => {
    if (!ids) return;
    setQrError(false);
    let alive = true;
    const next: string[] = [];
    Promise.all(
      ids.split(",").map(async (id) => {
        const link = location.origin + "/?meja=" + id.padStart(2, "0");
        next[Number(id)] = await QR.toDataURL(link, { width: 600, margin: 4 });
      }),
    ).then(() => {
      if (alive) setImages(next);
    }).catch(() => {
      if (alive) setQrError(true);
    });
    return () => { alive = false; };
  }, [ids]);

  function open(table: DiningTable) {
    setError("");
    setEdit(table);
  }

  async function save(table: DiningTable, input: string) {
    const name = input.trim().replace(/\s+/g, " ");
    if (!name) return setError("Isi nama meja.");
    setBusy(true);
    setError("");
    try {
      await saveTable({ id: table.id, name }, !!table.name);
      setSelected(0);
      setEdit(undefined);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const visible = tables.filter((t) => !selected || t.id === selected);
  const ready = visible.length > 0 && visible.every((t) => images[t.id]);
  const label = edit?.name ? "Ubah nama meja" : "Tambah meja";
  const nextId = (tables.at(-1)?.id ?? 0) + 1;
  return (
    <section className="table-codes">
      <div className="qr-toolbar">
        <select
          aria-label="Pilih meja untuk dicetak"
          value={selected}
          onChange={(e) => setSelected(Number(e.target.value))}
        >
          <option value={0}>Semua meja ({tables.length})</option>
          {tables.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <button
          className="add-table"
          disabled={!tables.length || nextId > 99}
          onClick={() => open({ id: nextId, name: "" })}
        >
          <Plus size={16} /> Tambah meja
        </button>
        <button className="cta" disabled={!ready} onClick={() => window.print()}>
          <Printer size={16} /> Cetak QR
        </button>
      </div>
      {qrError && <p role="alert">Gagal membuat QR. Muat ulang halaman.</p>}
      {nextId > 99 && <p>Batas 99 meja sudah tercapai.</p>}
      <div className="qr-grid">
        {visible.map((table) => (
          <article key={table.id}>
            <div className="row">
              <h2>{table.name}</h2>
              <button
                aria-label={"Ubah nama " + table.name}
                onClick={() => open(table)}
              >
                <Pencil size={15} />
              </button>
            </div>
            {images[table.id] && (
              <img src={images[table.id]} alt={"QR " + table.name} />
            )}
            <a
              aria-label={"Unduh QR " + table.name}
              href={images[table.id]}
              download={"QR-Meja-" + number(table.id) + ".png"}
            >
              <Download size={15} /> Unduh PNG
            </a>
          </article>
        ))}
      </div>
      {edit && (
        <Sheet label={label} close={() => !busy && setEdit(undefined)}>
          <h2>{label}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void save(edit, String(data.get("tableName") ?? ""));
            }}
          >
            <label>
              Nama meja
              <input
                autoFocus
                name="tableName"
                placeholder="Contoh: Teras 01"
                required
                maxLength={32}
                defaultValue={edit.name}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="cta" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan meja"}
            </button>
          </form>
        </Sheet>
      )}
    </section>
  );
}
