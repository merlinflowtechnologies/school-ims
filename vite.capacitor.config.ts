import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: path.resolve(__dirname, "mobile-web"),
  publicDir: path.resolve(__dirname, "public"),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "/src": path.resolve(__dirname, "src"),
    },
  },
  define: {
    "import.meta.env.VITE_CAPACITOR_SPA": JSON.stringify("1"),
  },
  build: {
    outDir: path.resolve(__dirname, "dist/client"),
    emptyOutDir: true,
  },
});
