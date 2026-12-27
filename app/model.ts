export const categories = ["Coffee", "Non-Coffee", "Makanan", "Snack"];
export type Group = {
  group: string;
  options: { label: string; extra_price: number }[];
};
export type Menu = {
  id: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  gallery_urls?: string[];
  category: string;
  variants: Group[] | null;
  is_available: boolean;
};
export type Line = {
  menu_id: string;
  selected_variant: string[];
  qty: number;
  unit_price: number;
  menu_name: string;
};
export type Ticket = {
  id: string;
  status: "new" | "cooking" | "done";
  table_number: string;
  note: string;
  created_at: string;
  updated_at: string;
  order_items: Line[];
};
export const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
export const statusText = {
  new: "Pesanan Diterima Dapur",
  cooking: "Sedang Dibuat",
  done: "Pesanan Selesai / Diantar!",
};
export function lineFor(menu: Menu, choices: string[], qty = 1): Line {
  if (!menu?.is_available) throw Error("Menu sudah habis atau dihapus.");
  const groups = menu.variants ?? [];
  if (
    !Array.isArray(choices) ||
    choices.length !== groups.length ||
    !Number.isInteger(qty) ||
    qty < 1 ||
    qty > 99
  )
    throw Error("Periksa varian dan jumlah.");
  let price = menu.price;
  groups.forEach((group, i) => {
    const option = group.options.find((o) => o.label === choices[i]);
    if (!option) throw Error("Pilih ulang varian.");
    price += option.extra_price;
  });
  return {
    menu_id: menu.id,
    menu_name: menu.name,
    selected_variant: choices,
    qty,
    unit_price: price,
  };
}

export type Category = { id: string; name: string; image_url: string };
export function menuLink(id: string) {
  return location.origin + "/?menu=" + encodeURIComponent(id);
}

export type Banner = {
  id: string;
  menu_id: string;
  image_url: string;
  position: number;
  enabled: boolean;
};
export type Storefront = { categories: Category[]; banners: Banner[] };
export function initialStore(items: Menu[]): Storefront {
  const promos = [
    ["Kopi Susu Aren", "/aren.webp"],
    ["Matcha Latte", "/matcha.webp"],
    ["Butter Croissant", "/croissant.webp"],
  ];
  return {
    categories: categories.map((name, i) => ({
      name,
      id: String(i),
      image_url: "/category-" + (i + 1) + ".webp",
    })),
    banners: promos.flatMap(([title, image_url], i) => {
      const menu = items.find((m) => m.name === title);
      return menu
        ? [
            {
              id: String(i),
              image_url,
              menu_id: menu.id,
              position: i + 1,
              enabled: true,
            },
          ]
        : [];
    }),
  };
}

export type DiningTable = { id: number; name: string };

export function tableLabel(number: string, tables: DiningTable[]) {
  return tables.find((t) => t.id === Number(number))?.name ?? "Meja " + number;
}
