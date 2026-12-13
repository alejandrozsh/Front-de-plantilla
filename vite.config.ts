import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "AURA_");
  return {
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: env.AURA_BACKEND || "http://127.0.0.1:8000",
          changeOrigin: true,
        },
      },
    },
    esbuild: { jsx: "automatic" },
  };
});
