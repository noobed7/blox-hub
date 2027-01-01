import type { NextConfig } from "next";
//Import on startup to validate config and throw early if invalid
import "./src/lib/config";

const nextConfig: NextConfig = {
    async headers() {
        return [
            {
                // Owner-only draft previews: never cached, indexed or leaked via Referer.
                source: "/entry-preview/:path*",
                headers: [
                    { key: "Cache-Control", value: "private, no-store, max-age=0" },
                    { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
                    { key: "Referrer-Policy", value: "no-referrer" },
                ],
            },
        ];
    },
};

export default nextConfig;
