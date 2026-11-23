/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    sourcemap: false,
    target: 'es2022',
  },
  test: {
    // Deixa `?raw` ler o texto dos CSS que os testes de contrato inspecionam (só esses).
    css: {
      include: [
        /src\/styles\/(fonts|tokens)\.css/,
        /src\/console\/.+\.css/,
        /src\/pokedex-qa-fixes\.css/,
        /src\/styles\/player-portal-uat-polish\.css/,
        /src\/features\/collection\/owned-pokemon-detail-menu\.css/,
      ],
    },
  },
});
