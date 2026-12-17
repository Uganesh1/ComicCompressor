// vite.config.js — Tailwind CSS v4 via the Vite plugin (no tailwind.config needed)
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
});