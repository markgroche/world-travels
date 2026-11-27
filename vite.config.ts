import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: "./",
  server: {
    host: '127.0.0.1',
    port: 3130,
    strictPort: true,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx}', '**/.git/**', '**/private/**'] },
  },
  preview: { host: '127.0.0.1' },
  resolve: {
    alias: {
      "@": "/src",
    },
  },
});