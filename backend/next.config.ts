import type { NextConfig } from "next";
//Import on startup to validate config and throw early if invalid
import "./src/lib/config";

const nextConfig: NextConfig = {
    /* config options here */
};

export default nextConfig;
