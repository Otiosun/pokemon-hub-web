/**
 * Regras de formulário do ADM extraídas dos .tsx de hoje (src/features/admin/*).
 * Mesmas mensagens, mesmos limites, mesma ordem de checagem.
 */

export function nextRequestId(
  previous: string | null,
  outcome: 'success' | 'rejected' | 'denied' | 'network',
): string | null {
  return outcome === 'network' ? previous : null;
}

const SIGNED_DELTA = /^-?[1-9][0-9]*$/;

export function adjustmentProblem(input: {
  kind: 'PROGRESSION' | 'WALLET' | 'INVENTORY';
  delta: string;
  reason: string;
  itemId: string;
  currencyId: string;
}): string | null {
  if (!SIGNED_DELTA.test(input.delta.trim())) return 'Informe um delta inteiro diferente de zero.';
  if (!input.reason.trim()) return 'O motivo administrativo é obrigatório.';
  if (input.kind === 'INVENTORY' && !input.itemId) {
    return 'O jogador não possui item selecionável nesta ficha.';
  }
  if (input.kind === 'WALLET' && !input.currencyId) {
    return 'O jogador não possui carteira selecionável nesta ficha.';
  }
  return null;
}

export function grantPokemonProblem(input: {
  formId: string;
  level: string;
  placementKind: 'TEAM' | 'BOX';
  boxNo: string;
  slotNo: string;
  reason: string;
  occupied: readonly { kind: 'TEAM' | 'BOX'; boxNo: number | null; slotNo: number }[];
}): string | null {
  const level = Number(input.level);
  if (!input.formId) return 'Escolha o Pokémon.';
  if (!Number.isInteger(level) || level < 1 || level > 100) {
    return 'O nível deve estar entre 1 e 100.';
  }
  const slotNo = Number(input.slotNo);
  const boxNo = Number(input.boxNo);
  if (!Number.isInteger(slotNo) || slotNo < 1) return 'Informe um espaço válido.';
  if (input.placementKind === 'TEAM' && slotNo > 6) return 'O Time tem espaços de 1 a 6.';
  if (input.placementKind === 'BOX' && (!Number.isInteger(boxNo) || boxNo < 1)) {
    return 'Informe uma Box válida.';
  }
  const taken = input.occupied.some((entry) => {
    if (entry.kind !== input.placementKind || entry.slotNo !== slotNo) return false;
    return input.placementKind === 'TEAM' || entry.boxNo === boxNo;
  });
  if (taken) return 'Esse espaço já está ocupado.';
  if (!input.reason.trim()) return 'Informe o motivo da entrega.';
  return null;
}

export function effectProblem(input: {
  pokemonId: string;
  effectId: string;
  reason: string;
  mode: 'apply' | 'remove';
}): string | null {
  if (!input.pokemonId || !input.effectId) {
    return input.mode === 'apply'
      ? 'Escolha um Pokémon e um efeito.'
      : 'Este Pokémon não possui efeito ativo selecionado.';
  }
  if (!input.reason.trim()) return 'Informe o motivo da alteração.';
  return null;
}

export function battleCorrection(input: {
  battleType: string;
  participant:
    | {
        participantId: string;
        maxHp: number;
        moves: readonly { slotNo: number; maxPp: number | null }[];
      }
    | undefined;
  hp: string;
  status: string;
  statusCounter: string;
  moveSlot: string;
  movePp: string;
  reason: string;
}): { ok: true; correction: Record<string, unknown> } | { ok: false; message: string } {
  const fail = (message: string) => ({ ok: false as const, message });
  if (input.battleType === 'PVP') {
    return fail('Correção não é permitida em batalha contra jogador.');
  }
  const selected = input.participant;
  if (!selected) return fail('Escolha um participante da batalha.');
  if (!input.reason.trim()) return fail('Informe o motivo da correção.');

  const correction: Record<string, unknown> = { participantId: selected.participantId };
  if (input.hp.trim()) {
    const parsed = Number(input.hp);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > selected.maxHp) {
      return fail(`O PS deve ficar entre 1 e ${selected.maxHp}.`);
    }
    correction.currentHp = parsed;
  }

  if (input.status !== 'UNCHANGED') {
    if (input.status === 'CLEAR') {
      correction.majorStatus = null;
    } else {
      const counter = input.statusCounter.trim() ? Number(input.statusCounter) : null;
      if (counter !== null && (!Number.isInteger(counter) || counter < 0 || counter > 15)) {
        return fail('O contador do estado deve ficar entre 0 e 15.');
      }
      correction.majorStatus = { key: input.status, counter };
    }
  }

  if (input.moveSlot) {
    const slotNo = Number(input.moveSlot);
    const ppCurrent = Number(input.movePp);
    const move = selected.moves.find((entry) => entry.slotNo === slotNo);
    if (!move || !Number.isInteger(ppCurrent) || ppCurrent < 0 || ppCurrent > (move.maxPp ?? 99)) {
      return fail('Informe um PP válido para o golpe selecionado.');
    }
    correction.movePp = { slotNo, ppCurrent };
  }

  if (Object.keys(correction).length === 1) {
    return fail('Escolha pelo menos uma correção: PS, estado ou PP.');
  }
  return { ok: true, correction };
}

export function contentDraftProblem(input: {
  releaseStatus: string;
  action: 'CREATE' | 'REPLACE' | 'DEACTIVATE';
  resourceId: string;
  json: string;
  reason: string;
}): { ok: true; body: Record<string, unknown> } | { ok: false; message: string } {
  const fail = (message: string) => ({ ok: false as const, message });
  if (input.releaseStatus !== 'DRAFT') return fail('Só é possível editar uma versão em rascunho.');
  if (!input.reason.trim()) return fail('Informe o motivo da alteração.');
  if (input.action !== 'CREATE' && !/^[0-9a-f-]{36}$/i.test(input.resourceId.trim())) {
    return fail('Selecione/informe um ID de recurso válido.');
  }
  let body: Record<string, unknown> = {};
  if (input.action !== 'DEACTIVATE') {
    try {
      const parsed = JSON.parse(input.json) as unknown;
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('not-object');
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return fail('Os campos avançados não formam um objeto JSON válido.');
    }
  }
  return { ok: true, body };
}

export function teamSaveProblem(input: {
  selectedOwner: boolean | null;
  reason: string;
}): string | null {
  if (input.selectedOwner === true) return 'Donos são protegidos.';
  if (input.selectedOwner === null) return 'Selecione uma pessoa da equipe.';
  if (!input.reason.trim()) return 'Informe o motivo da alteração.';
  return null;
}

export function reasonHint(reason: string, min: number, max: number): string {
  const length = reason.trim().length;
  const unit = min === 1 ? 'caractere' : 'caracteres';
  // com mínimo 1 o contador já basta ("0/2000"); com mais, diz quanto falta
  if (min <= 1 || length >= min) return `${length}/${max}`;
  return `Mínimo de ${min} ${unit} · ${length}/${min}`;
}
