import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4183";
export default defineConfig({
  testDir: "e2e",
  reporter: "list",
  workers: 3,
  use: { baseURL },
  projects: (["chromium", "firefox", "webkit"] as const).map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4183 --strictPort",
    url: baseURL,
  },
});
