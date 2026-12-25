import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  transpilePackages: ["@smms/shared", "@smms/platforms", "@smms/engine"],
  outputFileTracingRoot: path.join(currentDir, "../../"),
  poweredByHeader: false,
  reactStrictMode: true,
};

export default nextConfig;
