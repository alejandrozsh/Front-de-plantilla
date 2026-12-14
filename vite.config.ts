import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", ["AURA_", "VITE_"]);
  // Prefijo que usa el navegador (VITE_API_BASE) y, si el backend usa otro, el que espera el backend (AURA_BACKEND_PATH).
  const prefix = (env.VITE_API_BASE || "/api/").replace(/\/$/, "");
  const target = env.AURA_BACKEND_PATH?.replace(/\/$/, "");
  return {
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        [prefix]: {
          target: env.AURA_BACKEND || "http://127.0.0.1:8000",
          changeOrigin: true,
          ...(target !== undefined && { rewrite: (path: string) => target + path.slice(prefix.length) }),
        },
      },
    },
    esbuild: { jsx: "automatic" },
  };
});
