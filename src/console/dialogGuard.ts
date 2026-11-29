/**
 * Regras dos diálogos desenhados na tela (menu de escolha, SIM/NÃO), sem React (testáveis em node).
 */

/** Toque duplo no A: a resposta que chega nos primeiros 180ms depois de abrir é o mesmo toque que abriu (M1). */
export const DIALOG_GUARD_MS = 180;

export function dialogAccepts(openedAt: number, now: number): boolean {
  return now - openedAt >= DIALOG_GUARD_MS;
}

/** Tab preso dentro do diálogo: do último volta ao primeiro (Shift+Tab: do primeiro ao último). */
export function trapTab(input: { count: number; index: number; shift: boolean }): number | null {
  if (input.count < 1) return null;
  if (input.index < 0) return input.shift ? input.count - 1 : 0;
  if (input.shift && input.index === 0) return input.count - 1;
  if (!input.shift && input.index === input.count - 1) return 0;
  return null;
}
