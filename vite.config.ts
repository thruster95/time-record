import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // GitHub Pages 배포 시 워크플로가 VITE_BASE=/<저장소이름>/ 을 넣어 준다. 로컬은 '/'.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), tailwindcss()],
  test: { include: ['src/**/*.test.ts'] },
});
