import { createClient } from "@supabase/supabase-js";
import { DiningTable, Menu, Ticket, Line, Storefront, Category, Banner } from "./model";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const db = url && key ? createClient(url, key) : null;
export const demo = !url && !key && process.env.NODE_ENV === "development";
async function local(action: string, data?: unknown) {
  if (!demo) throw Error("Lengkapi konfigurasi Supabase.");
  const res = await fetch("/api/demo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, data }),
  });
  const value = await res.json();
  if (!res.ok) throw Error(value.error);
  return value;
}
function unwrap<T>(response: { data: T; error: { message: string } | null }) {
  if (response.error) throw Error(response.error.message);
  return response.data!;
}
export async function diningTables(): Promise<DiningTable[]> {
  if (!db) return local("tables");
  return unwrap(await db.from("dining_tables").select("id,name").order("id"));
}

export async function saveTable(table: DiningTable, editing: boolean) {
  if (!db) return local("saveTable", { table, editing });
  const rows = db.from("dining_tables");
  const result = await (editing
    ? rows.update({ name: table.name }).eq("id", table.id)
    : rows.insert(table)
  ).select("id").single();
  if (result.error?.code === "23505")
    throw Error("Nama atau nomor meja sudah dipakai. Periksa daftar meja.");
  unwrap(result);
}

export async function menus(): Promise<Menu[]> {
  return db
    ? unwrap(await db.from("menus").select("*").order("created_at"))
    : local("menus");
}
export function jakartaDate(time: string | number = Date.now()) {
  return new Date(new Date(time).getTime() + 7 * 3600000)
    .toISOString()
    .slice(0, 10);
}

export type Sale = Pick<
  Ticket,
  "id" | "table_number" | "note" | "updated_at" | "order_items"
>;
export async function completed(
  start: string,
  end: string,
  signal: AbortSignal,
) {
  const from = start + "T00:00:00+07:00";
  const until = new Date(
    Date.parse(end + "T00:00:00+07:00") + 86400000,
  ).toISOString();
  if (!db)
    return ((await local("orders")) as Ticket[]).filter(
      (o) =>
        o.status === "done" &&
        jakartaDate(o.updated_at) >= start &&
        jakartaDate(o.updated_at) <= end,
    );
  const rows: Sale[] = [];
  for (;;) {
    const page: Sale[] = unwrap(
      await db
        .from("orders")
        .select(
          "id,table_number,note,updated_at,order_items(menu_name,selected_variant,qty,unit_price,menu_id)",
        )
        .eq("status", "done")
        .gte("updated_at", from)
        .lt("updated_at", until)
        .order("updated_at", { ascending: false })
        .order("id")
        .range(rows.length, rows.length + 499)
        .abortSignal(signal),
    );
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}
export async function orders(): Promise<Ticket[]> {
  if (!db) return local("orders");
  const today = jakartaDate() + "T00:00:00+07:00";
  const rows: Ticket[] = [];
  for (;;) {
    const part: Ticket[] = unwrap(
      await db
        .from("orders")
        .select("*,order_items(*)")
        .or("status.neq.done,updated_at.gte." + new Date(today).toISOString())
        .order("created_at")
        .order("id")
        .range(rows.length, rows.length + 499),
    );
    rows.push(...part);
    if (part.length < 500) return rows;
  }
}
export async function track(
  ids: string[],
): Promise<Pick<Ticket, "id" | "status">[]> {
  if (!ids.length) return [];
  if (!db) return local("track", ids);
  const {
    data: { session },
  } = await db.auth.getSession();
  if (!session) return [];
  return unwrap(await db.from("orders").select("id,status").in("id", ids));
}
export async function send(
  table_number: string,
  note: string,
  items: Line[],
): Promise<string> {
  if (!db) return local("send", { table_number, note, items });
  const {
    data: { session },
  } = await db.auth.getSession();
  if (!session) unwrap(await db.auth.signInAnonymously());
  return unwrap(
    await db.rpc("place_order", {
      seat: table_number,
      memo: note,
      lines: items,
    }),
  );
}
export async function advance({ id, status }: Ticket) {
  if (!db) return local("advance", { id, status });
  unwrap(
    await db
      .from("orders")
      .update({ status: status === "new" ? "cooking" : "done" })
      .eq("id", id)
      .eq("status", status)
      .select("id")
      .single(),
  );
}
export async function stock({ id, is_available }: Menu) {
  if (!db) return local("stock", { id, is_available: !is_available });
  unwrap(
    await db
      .from("menus")
      .update({ is_available: !is_available })
      .eq("id", id)
      .select("id")
      .single(),
  );
}
export async function remove(id: string) {
  if (!db) return local("delete", id);
  unwrap(await db.from("menus").delete().eq("id", id).select("id").single());
}
async function upload(file: File) {
  if (file) {
    const image = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    if (db) {
      const bucket = db.storage.from("menu-images");
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(Error("Gambar gagal diproses"))),
          "image/webp",
          0.85,
        ),
      );
      const uploaded = unwrap(
        await bucket.upload(crypto.randomUUID() + ".webp", blob),
      );
      return bucket.getPublicUrl(uploaded.path).data.publicUrl;
    } else return canvas.toDataURL("image/webp", 0.8);
  }
  throw Error("Pilih foto.");
}
export async function save(menu: Menu, photos: (string | File)[]) {
  const { id, ...fields } = menu;
  const urls = await Promise.all(
    photos.map((photo) => typeof photo === "string" ? photo : upload(photo)),
  );
  fields.image_url = urls[0] ?? "";
  fields.gallery_urls = urls.slice(1);
  if (!db) return local("save", { id, ...fields });
  unwrap(
    await (
      id
        ? db.from("menus").update(fields).eq("id", id)
        : db.from("menus").insert(fields)
    )
      .select("id")
      .single(),
  );
}

export async function kitchenSound(): Promise<boolean> {
  if (!db) return local("kitchenSound");
  return unwrap(await db.from("store_settings").select("kitchen_sound").single())
    .kitchen_sound;
}

export async function setKitchenSound(enabled: boolean) {
  if (!db) return local("setKitchenSound", enabled);
  unwrap(
    await db.from("store_settings")
      .update({ kitchen_sound: enabled })
      .eq("id", true)
      .select("kitchen_sound")
      .single(),
  );
}

export async function storefront(): Promise<Storefront> {
  if (!db) return local("storefront");
  const [cats, banners] = await Promise.all([
    db.from("categories").select("*").order("created_at").order("id"),
    db
      .from("banners")
      .select("*")
      .order("position")
      .order("created_at")
      .order("id"),
  ]);
  return { categories: unwrap(cats), banners: unwrap(banners) };
}
export async function updateStore(
  table: "categories" | "banners",
  entry: Category | Banner,
  file?: File,
) {
  const { id, image_url, ...values } = entry;
  const fields: Record<string, unknown> = {
    ...values,
    image_url: file ? await upload(file) : image_url,
  };
  if (!fields.image_url) throw Error("Pilih foto.");
  if (!db) return local("updateStore", { table, entry: { id, ...fields } });
  unwrap(
    await (
      id
        ? db.from(table).update(fields).eq("id", id)
        : db.from(table).insert(fields)
    )
      .select("id")
      .single(),
  );
}
export async function deleteSetting(
  table: "categories" | "banners",
  id: string,
) {
  if (!db) return local("deleteSetting", { table, id });
  unwrap(await db.from(table).delete().eq("id", id).select("id").single());
}
