import type { Metadata } from "next";
import "./globals.css";
import { loadSettings } from "@/lib/public-page-loader";
import { normalizeLanguage } from "@/render/i18n";

export const metadata: Metadata = {
    title: "blox-hub",
};

export default async function RootLayout({
    children,
}: Readonly<{ children: React.ReactNode }>) {
    // Tenant-aware <html lang>; falls back to "en" for unknown hosts (e.g. API routes).
    let lang = "en";
    try {
        lang = normalizeLanguage((await loadSettings())?.language);
    } catch {
        /* no request host / settings -> default */
    }
    return (
        <html lang={lang}>
            <body>{children}</body>
        </html>
    );
}
