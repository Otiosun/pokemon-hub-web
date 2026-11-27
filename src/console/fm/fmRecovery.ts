/**
 * O link de recuperação (`?fm-library=recovery`) abre o MENU na BEYOND FM, onde mora o bloco de recuperação: só com a
 * recuperação ligada, uma vez por carga, depois da tela-título e nunca por cima de um MENU já aberto.
 */
export function fmRecoveryOpen(input: {
  recovery: boolean;
  alreadyOpened: boolean;
  titleOn: boolean;
  menuOpen: boolean;
}): boolean {
  return input.recovery && !input.alreadyOpened && !input.titleOn && !input.menuOpen;
}
