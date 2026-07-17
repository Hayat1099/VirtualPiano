import { defineConfig } from "vite";

// GitHub Pages serves project sites from
// https://hayat1099.github.io/VirtualPiano/, so the build needs every
// asset path prefixed with /VirtualPiano/. The dev server keeps using "/"
// so local development is unaffected.
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/VirtualPiano/" : "/",
}));
