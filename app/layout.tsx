import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./operations.css";
export const metadata = {
  title: "Albey Coffe",
  description: "Menu dan pemesanan meja Albey Coffe",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
