import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Request hay delivery | Farmers Direct Hay and Feed",
  description:
    "Request hay delivery from Farmers Direct Hay and Feed in Williston, FL and see your delivery fee.",
  // A test project with sample data. Keep it out of search results if it is ever deployed.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
