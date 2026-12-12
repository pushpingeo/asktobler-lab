import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://asktobler.ai",
  trailingSlash: "ignore",
  markdown: {
    // Light theme to match the page; long lines wrap instead of scrolling sideways.
    shikiConfig: { theme: "github-light", wrap: true },
  },
});
