import {defineConfig,devices} from "@playwright/test";
export default defineConfig({
 testDir:"./tests",testMatch:"**/*.spec.ts",fullyParallel:false,
 use:{baseURL:"http://127.0.0.1:3100",...devices["Desktop Chrome"]},
 webServer:{command:"LLM_PROVIDER=offline npm run dev -- --port 3100",url:"http://127.0.0.1:3100",reuseExistingServer:!process.env.CI,timeout:120000},
});
