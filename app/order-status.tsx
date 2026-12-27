import { ArrowLeft, ArrowRight, Check, ReceiptText } from "lucide-react";
import { type Line, type Menu, type Ticket, rupiah } from "./model";

export type TrackedOrder = Pick<Ticket, "id" | "status"> & {
  name: string;
  items?: Line[];
};

const steps = [
  {
    status: "new",
    label: "Terkirim",
    title: "Pesanan terkirim",
    message: "Dapur sudah menerima pesananmu. Tunggu sebentar, ya.",
  },
  {
    status: "cooking",
    label: "Diproses",
    title: "Sedang dibuat",
    message: "Tim dapur sedang menyiapkan pesananmu.",
  },
  {
    status: "done",
    label: "Selesai",
    title: "Pesanan selesai",
    message: "Selamat menikmati! Bayar di kasir setelah selesai makan.",
  },
] as const;

function KitchenScene({ status }: { status: Ticket["status"] }) {
  return (
    <svg viewBox="0 0 240 168" className="kitchen-scene" aria-hidden="true"
      fill="none" stroke="#39281f" strokeWidth="3" strokeLinecap="round"
      strokeLinejoin="round">
      <circle cx="120" cy="83" r="76" fill="currentColor" opacity=".09" stroke="none" />
      <ellipse cx="120" cy="143" rx="66" ry="5" fill="#592e13" opacity=".09" stroke="none" />
      {status === "new" ? (
        <>
          <g className="order-slip">
            <path fill="#fff" d="M81 129V38q0-9 9-9h60q9 0 9 9v91l-10-7-10 7-10-7-9 7-9-7-10 7-10-7Z" />
            <path stroke="currentColor" strokeWidth="6" d="M101 50h38" />
            <path d="M97 69h24m13 0h9M97 83h18m19 0h9M97 102h36" />
          </g>
          <g className="order-stamp">
            <circle cx="156" cy="114" r="22" fill="currentColor" stroke="white" />
            <path stroke="white" strokeWidth="4" d="m146 114 7 7 13-14" />
          </g>
        </>
      ) : status === "cooking" ? (
        <>
          <g stroke="currentColor">
            {[98, 120, 142].map((x) => (
              <path key={x} className="pot-steam" d={`M${x} 51c-12-14 11-16 0-31`} />
            ))}
          </g>
          <path d="M67 89H52q-8 0-8 7t8 7h15m106-14h15q8 0 8 7t-8 7h-15" />
          <path fill="currentColor" d="M65 81h110l-5 40q-2 16-19 16H89q-17 0-19-16Z" />
          <path stroke="white" d="m80 94 2 16" />
          <g className="pot-lid">
            <rect x="110" y="53" width="20" height="12" rx="6" fill="#39281f" />
            <path fill="#fff" d="M62 75q6-14 58-14t58 14v5H62Z" />
          </g>
        </>
      ) : (
        <>
          <circle cx="120" cy="83" r="53" fill="currentColor" stroke="none" />
          <path className="served-check" d="m94 84 17 17 35-38" stroke="white" strokeWidth="9" />
          <path className="served-rays" stroke="currentColor" strokeWidth="5"
            d="m55 34 8 9m-35 25 13 3m12 49 7-7m116-73 9-11m14 42 14-4m-31 47 9 8" />
        </>
      )}
    </svg>
  );
}

export function OrderStatus({
  table, order, menus, loaded, offline, back,
}: {
  table: string;
  order?: TrackedOrder;
  menus: Menu[];
  loaded: boolean;
  offline: boolean;
  back: () => void;
}) {
  const index = steps.findIndex((step) => step.status === order?.status);
  const step = steps[index];
  const items = order?.items ?? [];
  const total = items.reduce((sum, item) => sum + item.qty * item.unit_price, 0);
  return (
    <main className="order-status">
      <header>
        <button className="icon" onClick={back} aria-label="Kembali ke menu">
          <ArrowLeft size={18} />
        </button>
        <h1>Status pesanan</h1>
        <span className="table-tag">Meja <b>{table}</b></span>
      </header>
      {order && (
        <>
          <div className={"order-stage " + order.status} role="status" aria-atomic="true">
            <KitchenScene key={order.id + order.status} status={order.status} />
            <h2>{step.title}</h2>
            <p>{step.message}</p>
          </div>
          <ol className="order-steps" aria-label="Progres pesanan">
            {steps.map((stage, i) => (
              <li key={stage.status} aria-current={i === index ? "step" : undefined}
                className={i <= index ? "reached" : ""}>
                <span>{i <= index && <Check size={13} />}</span>
                {stage.label}
              </li>
            ))}
          </ol>
          <section className="order-receipt">
            <h2>
              <ReceiptText size={16} /> Pesananmu
              <small>#{order.id.slice(0, 6).toUpperCase()}</small>
            </h2>
            {items.length ? items.map((item, i) => {
              const photo = menus.find((m) => m.id === item.menu_id)?.image_url;
              return (
                <div className="row" key={i}>
                  {photo && <img src={photo} alt="" />}
                  <div className="grow">
                    <b>{item.qty} × {item.menu_name}</b>
                    <p>{item.selected_variant.join(" · ")}</p>
                  </div>
                  <strong>{rupiah(item.unit_price * item.qty)}</strong>
                </div>
              );
            }) : <p>{order.name}</p>}
            {!!items.length && (
              <div className="row receipt-total">
                Total pesanan <strong>{rupiah(total)}</strong>
              </div>
            )}
          </section>
        </>
      )}
      {offline ? (
        <p role="alert">Status belum bisa diperbarui. Mencoba lagi…</p>
      ) : !order && (
        <p role="status">{loaded ? "Pesanan tidak ditemukan di meja ini." : "Memuat pesanan…"}</p>
      )}
      <button className="cta" onClick={back}>
        Kembali ke menu <ArrowRight size={16} />
      </button>
    </main>
  );
}
