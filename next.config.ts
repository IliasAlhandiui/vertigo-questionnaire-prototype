import type { NextConfig } from "next";

const devOrigin = process.env.VERTIGO_DEV_ORIGIN?.trim();

const config: NextConfig = {
  allowedDevOrigins: devOrigin ? [devOrigin] : [],
  poweredByHeader: false,
  outputFileTracingRoot: process.cwd(),
  turbopack: { root: process.cwd() },
};

export default config;
