import type { CSSProperties } from 'react';
import type { OwnedPokemonView } from '../../../features/collection/ownedPokemonView';
import { OwnedSprite } from '../collection/OwnedSprite';
import { hpRatio, hpTone } from './teamView';
import './team-screen.css';

/**
 * A cápsula de membro do Time (protótipo .mon): número do slot, sprite assentado, apelido e espécie, Nv, a barra de
 * PS e o PS x/y. Um só desenho no Time e na aba TIME da Box (A4); tudo aria-hidden — o nome lido fica no link.
 */
export function TeamMonBody({ pokemon, slot }: { pokemon: OwnedPokemonView; slot: number }) {
  const tone = hpTone(pokemon.currentHp, pokemon.maxHp);
  return (
    <>
      <span className="team-mon-no" aria-hidden="true">
        {slot}
      </span>
      <span className="team-mon-art" aria-hidden="true">
        <OwnedSprite pokemon={pokemon} eager />
      </span>
      <span className="team-mon-main" aria-hidden="true">
        <b>{pokemon.nickname}</b>
        {pokemon.nickname !== pokemon.species ? <small>{pokemon.species}</small> : null}
        {pokemon.shiny ? <i className="team-mon-shiny">✦</i> : null}
      </span>
      <span className="team-mon-lv" aria-hidden="true">
        Nv{pokemon.level}
      </span>
      <span className={`team-hp is-${tone}`} aria-hidden="true">
        <em>PS</em>
        <span className="team-hp-bar">
          <i style={{ '--k': hpRatio(pokemon.currentHp, pokemon.maxHp) } as CSSProperties} />
        </span>
      </span>
      <span className="team-mon-hp" aria-hidden="true">
        {pokemon.currentHp}/{pokemon.maxHp ?? '—'}
      </span>
    </>
  );
}

/** Slot vazio: o número e VAZIO; no modo mover, o ▼ diz "pode pôr aqui" (A12). */
export function TeamEmptyBody({ slot, target = false }: { slot: number; target?: boolean }) {
  return (
    <>
      <span className="team-mon-no" aria-hidden="true">
        {slot}
      </span>
      <span className="team-mon-empty" aria-hidden="true">
        {target ? <i className="team-mon-drop">▼</i> : null}
        VAZIO
      </span>
    </>
  );
}
