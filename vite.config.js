import { defineConfig } from "vite";

// Relative base so the build works on GitHub Pages project URLs and custom domains alike.
export default defineConfig({
  base: "./",
  build: { target: "es2020" },
});
