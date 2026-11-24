import { type CSSProperties, useRef } from 'react';
import type {
  PlayerPortalBattle,
  PlayerPortalBattleCombatant,
} from '../../../player-api/playerPortalClient';
import { PlateText } from '../../PlateText';
import { RotomDialog } from '../../RotomDialog';
import { hpRatio, hpTone } from '../team/teamView';
import { battleSide, battleStatusLabel, battleTypeLabel } from './journeyView';
import { useRestFit } from './restFit';

/** Uma placa de combatente (o HUD dos jogos de bolso): nome, Nv, barra de PS com a cor do Time, PS e condições. */
function SidePlate({
  combatant,
  mine,
}: {
  combatant: PlayerPortalBattleCombatant | undefined;
  mine: boolean;
}) {
  const side = battleSide(combatant);
  const tone = side.hp ? hpTone(side.hp.current, side.hp.max) : 'none';
  const ratio = side.hp ? hpRatio(side.hp.current, side.hp.max) : 0;
  const conditions =
    combatant && combatant.conditions.length > 0 ? combatant.conditions.join(' · ') : null;
  const who = mine ? 'Seu Pokémon' : 'Oponente';
  // a linha do leitor de tela (X-grave): nome, Nv, PS e condições, como um texto de verdade (o HUD é desenho)
  const spoken = combatant
    ? `${who}: ${side.name}, Nv ${combatant.level}, PS ${combatant.currentHp} de ${combatant.maxHp}, ${conditions ?? 'sem condições'}.`
    : `${who}: sem combatente ativo.`;
  return (
    <section className={`journey-side${mine ? ' is-mine' : ' is-foe'}`} aria-label={who}>
      <p className="cs-sr">{spoken}</p>
      <p className="journey-side-who" aria-hidden="true">
        {who}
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
/** r5 E4: a primeira tela da batalha acaba na borda da tela (não há pé preso). */
function screenFold(screen: HTMLElement): number {
  return screen.clientHeight;
}

export function JourneyBattle({ battle }: { battle: PlayerPortalBattle }) {
  const battleRef = useRef<HTMLElement>(null);
  // r5 E4: os golpes fatiados pela borda na abertura descem para baixo dela (vãos repartidos acima)
  useRestFit(battleRef, screenFold);
  const mine = battle.combatants.find((c) => c.playerSide && c.active);
  const foe = battle.combatants.find((c) => !c.playerSide && c.active);
  const moves = mine?.moves ?? [];
  const head = `TURNO ${battle.turnNumber} · ${battleTypeLabel(battle.battleType)}`;
  return (
    // r5 E7: o cursor anda pela geometria — no pc ▲▼ seguem a coluna da direita (Rotom ↔ golpes) e ◀ leva ao campo;
    // no celular (uma coluna) é a ordem de antes
    <article
      ref={battleRef}
      className="journey-battle"
      aria-label={`Batalha ativa, ${head}`}
      data-cursor-cols="geometry"
    >
      <header className="journey-battle-head">
        <b>{head}</b>
        <span className="journey-battle-status">
          <PlateText text={battleStatusLabel(battle.status)} />
        </span>
      </header>
      {/* a fala logo abaixo do TURNO: o cursor da batalha já nasce à vista no celular (G11) */}
      <div className="journey-battle-talk">
        <RotomDialog
          lines={['Continue a batalha pelo WhatsApp.']}
          lcd={{ title: 'BATALHA', text: head }}
        />
      </div>
      {/* o campo e os golpes são itens de leitura do cursor (r4b): ▲▼ andam por eles e a tela rola com o cursor, que
          nunca sai da vista (antes o Rotom era o único item e a rolagem de reserva o tirava da tela) */}
      <section
        className="journey-field"
        aria-label="Campo de batalha"
        tabIndex={-1}
        data-cursor=""
        data-lcd-title="CAMPO"
        data-lcd="Os dois Pokémon em campo: nível, PS e condições."
      >
        <SidePlate combatant={foe} mine={false} />
        <SidePlate combatant={mine} mine />
        {/* o VS entre os dois (marcação, não conteúdo gerado: o leitor não o lê) */}
        <i className="journey-vs" aria-hidden="true">
          VS
        </i>
      </section>
      {moves.length > 0 ? (
        // os golpes são placas de leitura (a batalha continua no WhatsApp): sem cara de botão
        <section
          className="journey-moves"
          aria-label="Movimentos do Pokémon ativo"
          tabIndex={-1}
          data-cursor=""
          data-lcd-title="GOLPES"
          data-lcd="Os golpes do seu Pokémon e os PP de cada um."
        >
          <ul>
            {moves.map((move) => (
              <li key={move.slotNo}>
                <b>{move.displayName ?? '—'}</b>
                <small>
                  {move.ppCurrent === null || move.maxPp === null
                    ? 'PP —'
                    : `PP ${move.ppCurrent}/${move.maxPp}`}
                </small>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
