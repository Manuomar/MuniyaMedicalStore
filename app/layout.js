import { Plus_Jakarta_Sans, Noto_Sans_Devanagari } from "next/font/google";
import { LanguageProvider } from "./components/LanguageProvider";
import { CustomerProvider } from "./components/CustomerProvider";
import "./globals.css";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Muniya Medical Store — Licensed Retail Pharmacy",
    template: "%s | Muniya Medical Store",
  },
  description:
    "Genuine medicines, everyday healthcare essentials, registered pharmacist prescription verification, and transparent pharmacy compliance disclosures.",
  keywords: [
    "Muniya Medical Store",
    "medical store Bharuwa Sumerpur",
    "pharmacy Pailani Bus Stop",
    "licensed pharmacy Hamirpur UP",
    "online medicine order Bharuwa Sumerpur",
    "OTC medicines",
    "prescription verification",
    "local pharmacy delivery",
  ],
  alternates: {
    canonical: "/",
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION.trim() } }
    : {}),
  openGraph: {
    type: "website",
    siteName: "Muniya Medical Store",
    locale: "en_IN",
    url: SITE_URL,
    title: "Muniya Medical Store — Licensed Retail Pharmacy",
    description:
      "Genuine medicines dispensed under a registered pharmacist with transparent MRP pricing and Rule 65 billing.",
    images: [{ url: "/store-front.jpg", width: 1080, height: 1080, alt: "Muniya Medical Store" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Muniya Medical Store — Licensed Retail Pharmacy",
    description:
      "Genuine medicines, registered pharmacist verification, and transparent pharmacy compliance.",
    images: ["/store-front.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${devanagari.variable}`}>
      <body className="flex min-h-screen flex-col bg-white text-ink antialiased">
        <LanguageProvider>
          <CustomerProvider>{children}</CustomerProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
