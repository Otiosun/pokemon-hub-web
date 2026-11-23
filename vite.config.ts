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
    // Deixa `?raw` ler o texto dos CSS que os testes de contrato inspecionam.
    // (todos os CSS de src: o contrato da ficha prova que ninguém importa os CSS apagados da Pokédex)
    css: { include: [/src\/.+\.css/] },
  },
});
