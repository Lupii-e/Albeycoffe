import { createClient } from "@supabase/supabase-js";
import { Menu, Ticket, Line } from "./model";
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
export async function menus(): Promise<Menu[]> {
  return db
    ? unwrap(await db.from("menus").select("*").order("created_at"))
    : local("menus");
}
export async function orders(): Promise<Ticket[]> {
  return db
    ? unwrap(
        await db
          .from("orders")
          .select("*,order_items(*)")
          .or(
            "status.neq.done,updated_at.gte." +
              new Date(Date.now() - 86400000).toISOString(),
          )
          .order("created_at"),
      )
    : local("orders");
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
export async function save(menu: Menu, file?: File) {
  const { id, ...fields } = menu;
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
      fields.image_url = bucket.getPublicUrl(uploaded.path).data.publicUrl;
    } else fields.image_url = canvas.toDataURL("image/webp", 0.8);
  }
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
