import type { ReactNode } from 'react';
import type {
  AdminPlayer360,
  AdminPlayerPokemon,
} from '../../player-api/playerPortalAdminPlayersClient';
import { DeskPanel } from '../DeskPanel';
import { battleTypeLabel, liveStateLabel, majorStatusLabel, slugLabel } from '../deskLabels';
import { monName } from './pokemonConfirm';

type Battle = NonNullable<AdminPlayer360['activeBattle']>;
type Participant = Battle['participants'][number];
type BattleMove = Participant['moves'][number];

/** Os estados da correção: o código só como valor da opção; o texto pelo `majorStatusLabel`. */
export const CORRECTION_STATUSES = [
  'BURN',
  'POISON',
  'BAD_POISON',
  'PARALYSIS',
  'SLEEP',
  'FREEZE',
] as const;

export type CorrectionStatus = 'UNCHANGED' | 'CLEAR' | (typeof CORRECTION_STATUSES)[number];

export function CorrectionStatusOptions() {
  return (
    <>
      <option value="UNCHANGED">Não alterar</option>
      <option value="CLEAR">Limpar estado</option>
      {CORRECTION_STATUSES.map((key) => (
        <option key={key} value={key}>
          {majorStatusLabel(key)}
        </option>
      ))}
    </>
  );
}

/** `Folha · Nv. 25 · PS 48/60` (o participante sem ficha de Pokémon aparece como "Pokémon", como hoje). */
export function participantLine(
  participant: Participant,
  owned: AdminPlayerPokemon | undefined,
): string {
  const name = owned ? monName(owned) : 'Pokémon';
  return `${name} · Nv. ${participant.level} · PS ${participant.currentHp}/${participant.maxHp}`;
}

/** O nome do golpe vem da ficha do Pokémon (pelo espaço); sem ele, `Golpe {n}`. */
export function moveName(move: BattleMove, owned: AdminPlayerPokemon | undefined): string {
  const known = owned?.moves.find((entry) => entry.slotNo === move.slotNo);
  return known ? slugLabel(known.slug) : `Golpe ${move.slotNo}`;
}

export function moveLine(move: BattleMove, owned: AdminPlayerPokemon | undefined): string {
  return `${moveName(move, owned)} · PP ${move.ppCurrent ?? '—'}/${move.maxPp ?? '—'}`;
}

const statusText = (status: { key: string; counter: number | null } | null) => {
  if (!status) return 'Sem estado';
  const label = majorStatusLabel(status.key);
  return status.counter === null ? label : `${label} (contador ${status.counter})`;
};

/** O resumo da confirmação: o participante e cada correção como antes → depois. */
export function correctionSummary(input: {
  participant: string;
  currentHp: number;
  currentStatus: { key: string; counter: number | null } | null;
  move: { name: string; ppCurrent: number | null } | null;
  correction: Record<string, unknown>;
}): { term: string; value: string }[] {
  const lines = [{ term: 'Participante', value: input.participant }];
  const { correction } = input;
  if (typeof correction.currentHp === 'number') {
    lines.push({ term: 'PS', value: `${input.currentHp} → ${correction.currentHp}` });
  }
  if ('majorStatus' in correction) {
    const next = correction.majorStatus as { key: string; counter: number | null } | null;
    lines.push({
      term: 'Estado',
      value: `${statusText(input.currentStatus)} → ${statusText(next)}`,
    });
  }
  const movePp = correction.movePp as { ppCurrent: number } | undefined;
  if (movePp && input.move) {
    lines.push({
      term: 'PP',
      value: `${input.move.name}: ${input.move.ppCurrent ?? '—'} → ${movePp.ppCurrent}`,
    });
  }
  return lines;
}

/**
 * A aba Batalha da ficha: o painel AGORA (situação, tipo da batalha, turno e o encontro) e, embaixo, a correção que a
 * página passa como filho.
 */
export function BattleTab({ player, children }: { player: AdminPlayer360; children: ReactNode }) {
  const battle = player.activeBattle;
  const encounter = player.activeEncounter;
  return (
    <>
      <DeskPanel title="AGORA">
        {battle ? null : <p className="pd-empty">Nenhuma batalha agora.</p>}
        {battle || encounter ? (
          <dl className="pd-facts">
            <div className="pd-fact">
              <dt>Situação</dt>
              <dd>{liveStateLabel(battle, encounter)}</dd>
            </div>
            {battle ? (
              <>
                <div className="pd-fact">
                  <dt>Batalha</dt>
                  <dd>{battleTypeLabel(battle.battleType)}</dd>
                </div>
                <div className="pd-fact">
                  <dt>Turno</dt>
                  <dd>{battle.turnNumber}</dd>
                </div>
              </>
            ) : null}
            {encounter ? (
              <div className="pd-fact">
                <dt>Encontro</dt>
                <dd>Em andamento</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </DeskPanel>
      {children}
    </>
  );
}
