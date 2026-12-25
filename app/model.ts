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
export type Banner = {
  id: string;
  title: string;
  caption: string;
  menu_id: string;
  image_url: string;
  position: number;
  enabled: boolean;
};
export type Storefront = { categories: Category[]; banners: Banner[] };
export function initialStore(items: Menu[]): Storefront {
  const promos = [
    ["Kopi Susu Aren", "/aren.webp", "Espresso, susu, dan manisnya gula aren."],
    [
      "Matcha Latte",
      "/matcha.webp",
      "Matcha Jepang berpadu dengan lembutnya susu.",
    ],
    [
      "Butter Croissant",
      "/croissant.webp",
      "Lapisan pastry renyah untuk teman ngopi.",
    ],
  ];
  return {
    categories: categories.map((name, i) => ({
      name,
      id: String(i),
      image_url: "/category-" + (i + 1) + ".webp",
    })),
    banners: promos.flatMap(([title, image_url, caption], i) => {
      const menu = items.find((m) => m.name === title);
      return menu
        ? [
            {
              id: String(i),
              title,
              caption,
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
