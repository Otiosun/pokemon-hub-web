/**
 * O link de recuperação (`?fm-library=recovery`) abre o MENU na BEYOND FM, onde mora o bloco de recuperação: só com a
 * recuperação ligada, uma vez por carga, depois da tela-título e nunca por cima de um MENU já aberto.
 *
 * O passo a cada mudança da casca: `open` abre a FM agora; `consume` dá a recuperação por usada
 * sem abrir (o MENU já estava aberto quando a tela-título saiu: abrir depois, no B que o fecha, seria uma surpresa,
 * C32); `wait` espera (a tela-título, a trava da troca de tela ou a peça andando, C33); `none`, nada a fazer.
 */
export function fmRecoveryStep(input: {
  recovery: boolean;
  alreadyOpened: boolean;
  titleOn: boolean;
  menuOpen: boolean;
  held: boolean;
}): 'open' | 'consume' | 'wait' | 'none' {
  if (!input.recovery || input.alreadyOpened) return 'none';
  if (input.titleOn || input.held) return 'wait';
  return input.menuOpen ? 'consume' : 'open';
}
