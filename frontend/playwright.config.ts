import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  timeout: 90000,
  use: {
    baseURL: process.env.CELLCYCLE_TEST_URL ?? 'http://127.0.0.1:5173',
    viewport: { width: 1366, height: 768 },
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
});
