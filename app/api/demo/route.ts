import {
  initialStore,
  DiningTable,
  Storefront,
  lineFor,
  Menu,
  Ticket,
  Line,
  categories,
} from "../../model";
import { mkdirSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";

let db: DatabaseSync;
export async function POST(request: Request) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL
  )
    return new Response(null, { status: 404 });
  if (
    request.headers.get("content-type") !== "application/json" ||
    new URL(request.headers.get("origin") || request.url).host !==
      request.headers.get("host")
  )
    return new Response(null, { status: 403 });
  if (!db) {
    const { DatabaseSync } = process.getBuiltinModule(
      "node:sqlite",
    ) as typeof import("node:sqlite");
    mkdirSync(".local", { recursive: true });
    db = new DatabaseSync(".local/demo.db");
    db.exec(
      "create table if not exists demo (key text primary key, value text)",
    );
  }
  const { action, data } = await request.json();
  db.exec("begin immediate");
  try {
    const read = (key: string) =>
      db.prepare("select value from demo where key=?").get(key)
        ?.value as string;
    const write = (key: string, value: unknown) =>
      db
        .prepare("insert or replace into demo values (?,?)")
        .run(key, JSON.stringify(value));
    if (!read("menus")) write("menus", seedMenus());
    const menus: Menu[] = JSON.parse(read("menus"));
    const orders: Ticket[] = JSON.parse(read("orders") || "[]");
    const store: Storefront = read("storefront")
      ? JSON.parse(read("storefront"))
      : initialStore(menus);
    if (!read("storefront")) write("storefront", store);
    const savedTables = read("tables");
    const tables: DiningTable[] = savedTables
      ? JSON.parse(savedTables)
      : Array.from({ length: 5 }, (_, i) => ({
          id: i + 1,
          name: "Meja " + String(i + 1).padStart(2, "0"),
        }));
    let result: unknown = true;
    switch (action) {
      case "tables":
        result = tables;
        break;
      case "saveTable": {
        const { id, name } = data.table;
        const row = tables.find((t) => t.id === id);
        if (!Number.isInteger(id) || id < 1 || id > 99 || !name.trim() || name.length > 32)
          throw Error("Periksa nomor dan nama meja.");
        if (Boolean(row) !== data.editing || tables.some((t) =>
          t.id !== id && t.name.toLowerCase() === name.trim().toLowerCase()))
          throw Error("Nama atau nomor meja sudah dipakai.");
        if (row) row.name = name.trim();
        else tables.push({ id, name: name.trim() });
        write("tables", tables);
        break;
      }
      case "kitchenSound":
        result = JSON.parse(read("kitchenSound") ?? "true");
        break;
      case "setKitchenSound":
        if (typeof data !== "boolean") throw Error("Periksa pengaturan suara.");
        write("kitchenSound", data);
        break;
      case "storefront":
        result = store;
        break;
      case "deleteSetting":
      case "updateStore": {
        const { table, entry } = data;
        if (table !== "categories" && table !== "banners")
          throw Error("Periksa pengaturan");
        const rows = table === "categories" ? store.categories : store.banners;
        const id = entry?.id || data.id;
        const index = rows.findIndex((r) => r.id === id);
        if (id && index < 0) throw Error("Data sudah dihapus.");
        if (table === "categories") {
          if (
            entry &&
            (!entry.name.trim() || entry.name.toLowerCase() === "semua")
          )
            throw Error("Pilih nama kategori lain.");
          const old = store.categories[index];
          if (!entry && menus.some((m) => m.category === old.name))
            throw Error("Kategori masih digunakan");
          if (
            entry &&
            store.categories.some(
              (c) =>
                c.id !== id &&
                c.name.toLowerCase() === entry.name.toLowerCase(),
            )
          )
            throw Error("Kategori sudah ada");
          if (old && entry)
            write(
              "menus",
              menus.map((m) =>
                m.category === old.name ? { ...m, category: entry.name } : m,
              ),
            );
        }
        if (!entry) rows.splice(index, 1);
        else if (index < 0) rows.push({ ...entry, id: crypto.randomUUID() });
        else rows[index] = entry;
        store.banners.sort((a, b) => a.position - b.position);
        write("storefront", store);
        break;
      }
      case "menus":
        result = menus;
        break;
      case "orders":
        result = orders;
        break;
      case "track":
        result = orders
          .filter((o) => data.includes(o.id))
          .map(({ id, status }) => ({ id, status }));
        break;
      case "save": {
        const index = menus.findIndex((m) => m.id === data.id);
        if (index === -1) menus.push({ ...data, id: crypto.randomUUID() });
        else menus[index] = data;
        write("menus", menus);
        break;
      }
      case "delete":
        store.banners = store.banners.filter((b) => b.menu_id !== data);
        write("storefront", store);
        write(
          "menus",
          menus.filter((m) => m.id !== data),
        );
        break;
      case "stock":
        write(
          "menus",
          menus.map((m) =>
            m.id === data.id ? { ...m, is_available: data.is_available } : m,
          ),
        );
        break;
      case "send": {
        if (
          !/^[1-9]\d?$/.test(String(+data.table_number)) ||
          !data.items.length ||
          data.items.length > 50 ||
          data.note.length > 300
        )
          throw Error("Periksa pesanan.");
        const order_items = data.items.map((l: Line) => {
          const menu = menus.find((m) => m.id === l.menu_id);
          if (!menu) throw Error("Menu sudah dihapus.");
          const line = lineFor(menu, l.selected_variant, l.qty);
          if (line.unit_price !== l.unit_price)
            throw Error("Harga berubah. Pilih ulang menu.");
          return line;
        });
        result = crypto.randomUUID();
        const now = new Date().toISOString();
        write("orders", [
          ...orders,
          {
            id: result,
            table_number: data.table_number,
            note: data.note,
            created_at: now,
            updated_at: now,
            status: "new",
            order_items,
          },
        ]);
        break;
      }
      case "advance": {
        const o = orders.find((o) => o.id === data.id);
        if (!o || o.status !== data.status || o.status === "done")
          throw Error("Status sudah berubah.");
        o.status = o.status === "new" ? "cooking" : "done";
        o.updated_at = new Date().toISOString();
        write("orders", orders);
        break;
      }
      default:
        throw Error("Aksi tidak dikenal.");
    }
    db.exec("commit");
    return Response.json(result);
  } catch (e) {
    db.exec("rollback");
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
function seedMenus() {
  const names = [
    "Kopi Susu Aren",
    "Cappuccino",
    "Americano",
    "Matcha Latte",
    "Chocolate",
    "Peach Tea",
    "Nasi Goreng",
    "Butter Croissant",
    "French Fries",
  ];
  const descriptions = [
    "Espresso, susu, gula aren",
    "Espresso dan foam susu",
    "Espresso dan air mineral",
    "Matcha Jepang dan susu",
    "Cokelat hitam dan susu",
    "Teh persik segar",
    "Telur, acar, kerupuk",
    "Pastry mentega renyah",
    "Kentang goreng dan saus",
  ];
  return names.map((name, i) => ({
    name,
    description: descriptions[i],
    id: crypto.randomUUID(),
    price: [22, 25, 18, 26, 24, 20, 32, 21, 18][i] * 1000,
    image_url: "/" + i + ".webp",
    category: categories[i < 3 ? 0 : i < 6 ? 1 : i === 6 ? 2 : 3],
    is_available: true,
    variants:
      i < 2
        ? [
            {
              group: "Penyajian",
              options: [
                { label: "Hot", extra_price: 0 },
                { label: "Ice", extra_price: 2000 },
              ],
            },
          ]
        : null,
  }));
}
