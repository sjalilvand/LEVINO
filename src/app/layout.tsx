import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "LEVINO | فروشگاه هوشمند لوازم خانگی",
    template: "%s | LEVINO",
  },
  description:
    "LEVINO — فروشگاه آنلاین لوازم خانگی با فروش نقدی، اعتباری و اقساطی؛ یخچال، تلویزیون، لباسشویی، کولر، فرش و...",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        {/* فونت وزیرمتن از CDN — در تولید بهتر است فونت لوکال سرو شود */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
