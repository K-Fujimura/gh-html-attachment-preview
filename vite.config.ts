import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crx } from "@crxjs/vite-plugin";
import { defineConfig } from "vite";
import manifest from "./manifest.json";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  plugins: [crx({ manifest })],
  build: {
    // The sandbox page runs under a strict CSP (`connect-src 'none'`). Vite's
    // module-preload polyfill can trip that CSP and adds no value for these
    // tiny single-file bundles, so disable preloading entirely.
    modulePreload: false,
    // These pages are opened programmatically (preview via chrome.tabs.create,
    // sandbox as an iframe), so they are not auto-discovered from the manifest
    // and must be declared as explicit Rollup inputs.
    rollupOptions: {
      input: {
        preview: resolve(rootDir, "src/preview.html"),
        sandbox: resolve(rootDir, "src/sandbox.html"),
      },
    },
  },
});
