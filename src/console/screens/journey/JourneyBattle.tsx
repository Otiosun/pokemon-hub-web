import type { CSSProperties } from 'react';
import type { PlayerPortalBattle, PlayerPortalBattleCombatant } from '../../../player-api/playerPortalClient';
import { RotomDialog } from '../../RotomDialog';
import { hpRatio, hpTone } from '../team/teamView';
import { battleSide, battleStatusLabel, battleTypeLabel } from './journeyView';

/** Uma placa de combatente (o HUD dos jogos de bolso): nome, Nv, barra de PS com a cor do Time, PS e condições. */
function SidePlate({ combatant, mine }: { combatant: PlayerPortalBattleCombatant | undefined; mine: boolean }) {
  const side = battleSide(combatant);
  const tone = side.hp ? hpTone(side.hp.current, side.hp.max) : 'none';
  const ratio = side.hp ? hpRatio(side.hp.current, side.hp.max) : 0;
  const conditions = combatant && combatant.conditions.length > 0 ? combatant.conditions.join(' · ') : null;
  return (
    <section
      className={`journey-side${mine ? ' is-mine' : ' is-foe'}`}
      aria-label={`${mine ? 'Seu Pokémon' : 'Oponente'}: ${side.name}, ${side.line}`}
    >
      <p className="journey-side-who" aria-hidden="true">
        {mine ? 'Seu Pokémon' : 'Oponente'}
      </p>
      <div className="journey-side-plate" aria-hidden="true">
        <b className="journey-side-name">{side.name}</b>
        {combatant ? <span className="journey-side-lv">Nv{combatant.level}</span> : null}
        {side.hp ? (
          <>
            <span className={`journey-hp is-${tone}`}>
              <em>PS</em>
              <span className="journey-hp-bar">
                <i style={{ '--k': ratio } as CSSProperties} />
              </span>
            </span>
            <span className="journey-side-hp">
              {side.hp.current}/{side.hp.max}
            </span>
          </>
        ) : (
          <span className="journey-side-none">Sem combatente ativo</span>
        )}
        {combatant ? <span className="journey-side-state">{conditions ?? 'OK'}</span> : null}
      </div>
    </section>
  );
}

/**
 * A batalha ativa como sub-tela do console (protótipo de batalha dos jogos de bolso): oponente em cima à direita,
 * o seu Pokémon embaixo à esquerda, os golpes 2 × 2 com PP e o Rotom lembrando que a batalha continua no WhatsApp.
 * Sem sprites (Decisão 6): o motor manda só nome, nível, PS, condições e golpes.
 */
export function JourneyBattle({ battle }: { battle: PlayerPortalBattle }) {
  const mine = battle.combatants.find((c) => c.playerSide && c.active);
  const foe = battle.combatants.find((c) => !c.playerSide && c.active);
  const moves = mine?.moves ?? [];
  const head = `TURNO ${battle.turnNumber} · ${battleTypeLabel(battle.battleType)}`;
  return (
    <article className="journey-battle" aria-label={`Batalha ativa, ${head}`}>
      <header className="journey-battle-head">
        <b>{head}</b>
        <span className="journey-battle-status">{battleStatusLabel(battle.status)}</span>
      </header>
      <div className="journey-field">
        <SidePlate combatant={foe} mine={false} />
        <SidePlate combatant={mine} mine />
      </div>
      {moves.length > 0 ? (
        <section className="journey-moves" aria-label="Movimentos do Pokémon ativo">
          <ul>
            {moves.map((move) => (
              <li key={move.slotNo}>
                <b>{move.displayName ?? '—'}</b>
                <small>
                  {move.ppCurrent === null || move.maxPp === null ? 'PP —' : `PP ${move.ppCurrent}/${move.maxPp}`}
                </small>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="journey-battle-talk">
        <RotomDialog lines={['Continue a batalha pelo WhatsApp.']} lcd={{ title: 'BATALHA', text: head }} />
      </div>
    </article>
  );
}
