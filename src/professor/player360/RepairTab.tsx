import type { ReactNode } from 'react';
import type { AdminRepairAction } from '../../features/admin/adminRepairOperationWorkflow';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { battleTypeLabel } from '../deskLabels';

type Battle = AdminPlayer360['activeBattle'];
type Encounter = AdminPlayer360['activeEncounter'];

/** O que o botão e a placa dizem (os dois reparos terminam algo: vão de `--red-ui`). */
export const REPAIR_LABEL: Record<AdminRepairAction, string> = {
  BATTLE_CANCEL: 'CANCELAR BATALHA',
  ENCOUNTER_CLOSE: 'ENCERRAR ENCONTRO',
};

const REPAIR_NAME: Record<AdminRepairAction, string> = {
  BATTLE_CANCEL: 'Cancelar a batalha',
  ENCOUNTER_CLOSE: 'Encerrar o encontro',
};

/** O alvo em texto humano: `Batalha contra o jogo · turno 4`, `Encontro em andamento`. */
export function repairTarget(
  action: AdminRepairAction,
  battle: Battle,
  encounter: Encounter,
): string {
  if (action === 'BATTLE_CANCEL') {
    if (!battle) return 'Sem batalha agora';
    return `Batalha ${battleTypeLabel(battle.battleType).toLocaleLowerCase('pt-BR')} · turno ${battle.turnNumber}`;
  }
  if (!encounter) return 'Sem encontro agora';
  return encounter.status === 'IN_BATTLE' ? 'Encontro em batalha' : 'Encontro em andamento';
}

/** Os dois bloqueios de hoje, como aviso: o botão fica desabilitado e o motivo aparece em `--gold-ui`. */
export function repairBlock(
  action: AdminRepairAction,
  battle: Battle,
  encounter: Encounter,
): string | null {
  if (action === 'BATTLE_CANCEL' && battle?.battleType === 'PVP') {
    return 'Batalha contra jogador: o cancelamento por aqui não é permitido.';
  }
  if (action === 'ENCOUNTER_CLOSE' && encounter?.status === 'IN_BATTLE' && battle !== null) {
    return 'Cancele ou resolva a batalha antes de encerrar este encontro.';
  }
  return null;
}

/** O título da confirmação em placa (o nome do jogador vai na linha de baixo, em Atkinson). */
export function repairTitle(action: AdminRepairAction): string {
  return action === 'BATTLE_CANCEL' ? 'CANCELAR BATALHA' : 'ENCERRAR ENCONTRO';
}

export function repairSummary(
  action: AdminRepairAction,
  battle: Battle,
  encounter: Encounter,
): { term: string; value: string }[] {
  return [
    { term: 'Reparo', value: REPAIR_NAME[action] },
    { term: 'Alvo', value: repairTarget(action, battle, encounter) },
  ];
}

/*
 * As recusas do montador de reparos (`adminRepairOperationWorkflow.ts`, motor intocado) trazem palavras de máquina
 * (`ACTIVE`, `PVP`, o estado cru da batalha). Aqui cada uma vira texto humano; uma mensagem nova com cara de código
 * vira uma frase neutra.
 */
const REPAIR_MESSAGES: readonly [RegExp, string][] = [
  [
    /^Cancelamento administrativo por jogador não é permitido para batalha PVP\.$/,
    'Batalha contra jogador: o cancelamento por aqui não é permitido.',
  ],
  [
    /^A batalha está em .*; somente ACTIVE pode ser cancelada\.$/,
    'Só uma batalha em andamento pode ser cancelada.',
  ],
  [/^Não há batalha ativa para cancelar\.$/, 'Não há batalha em andamento para cancelar.'],
  [/^Não há encontro ativo para encerrar\.$/, 'Não há encontro em andamento para encerrar.'],
  [
    /^Cancele ou resolva a batalha ativa antes de encerrar este encontro\.$/,
    'Cancele ou resolva a batalha antes de encerrar este encontro.',
  ],
  [/^O motivo administrativo é obrigatório\.$/, 'O motivo administrativo é obrigatório.'],
];

const MACHINE_LIKE = /[A-Z]{2,}|_|subject|[0-9a-f]{8}-/;

export function repairMessage(message: string): string {
  for (const [pattern, text] of REPAIR_MESSAGES) if (pattern.test(message)) return text;
  return MACHINE_LIKE.test(message)
    ? 'Não foi possível montar este reparo. Confira a ficha.'
    : message;
}

/** A aba Reparos da ficha: o painel de reparos que a página passa como filho. */
export function RepairTab({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
