/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Só a variável de ambiente do processo: nada aqui lê os arquivos .env.
declare const process: { env: Record<string, string | undefined> };

export default defineConfig(({ command }) => {
  // Servidor falso do portal (spec 5.7): só no `vite` de desenvolvimento e só com MOCK_PORTAL=1 — o build não o vê.
  const mockPortal = command === 'serve' && process.env.MOCK_PORTAL === '1';
  return {
    plugins: [react()],
    ...(mockPortal
      ? {
          server: {
            proxy: {
              '/api/hub/player/benefits': `http://127.0.0.1:${process.env.MOCK_PORTAL_PORT ?? '8788'}`,
              // Trava da loja: o servidor falso responde 503 a qualquer pedido premium (e os conta).
              '/api/hub/player/premium': `http://127.0.0.1:${process.env.MOCK_PORTAL_PORT ?? '8788'}`,
              // ADM falso: leituras fictícias; toda escrita responde 503 e é contada (exceto a prévia de lote).
              '/api/hub/admin': `http://127.0.0.1:${process.env.MOCK_PORTAL_PORT ?? '8788'}`,
            },
          },
        }
      : {}),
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
          /src\/professor\/.+\.css/,
          /src\/pokedex-qa-fixes\.css/,
          /src\/features\/collection\/owned-pokemon-detail-menu\.css/,
          /src\/features\/journey\/journey-trainer-card-[^/]*\.css/,
        ],
      },
    },
  };
});
