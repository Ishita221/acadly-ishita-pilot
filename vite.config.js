import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: { "/api": "http://127.0.0.1:4000" } },
  build: {
    outDir: "dist",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (
              /react-markdown|remark-|rehype-|micromark|mdast-|hast-|unist-|unified|vfile|markdown|parse-entities|property-information|comma-separated-tokens|space-separated-tokens|decode-named|character-entities/.test(
                id,
              )
            )
              return "markdown";
            if (/recharts|d3-|victory-vendor/.test(id)) return "charts";
            if (/framer-motion|motion-dom|motion-utils/.test(id))
              return "motion";
            if (/react-dom|react\/|scheduler/.test(id)) return "react";
          }
        },
      },
    },
  },
});
