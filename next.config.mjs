const config = { distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next", experimental: { cpus: 2 } };
export default config;
