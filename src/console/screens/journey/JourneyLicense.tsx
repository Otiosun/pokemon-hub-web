import { type KeyboardEvent, type MouseEvent, useRef } from 'react';
import type {
  JourneyBadgePreview,
  JourneyProfilePreview,
} from '../../../features/journey/journeyProfilePreview';
import { PlateText } from '../../PlateText';
import { plateFont } from '../../plateFont';
import { sfx } from '../../sfx';
import { cursorItems, focusCursor, stepCursor } from '../../useConsoleInput';
import { OwnedSprite } from '../collection/OwnedSprite';
import { useFoldClip } from './foldClip';
import { displayValue, type JourneyTab } from './journeyView';
import { type BadgeInk, badgeLayerPath, badgePixels } from './kantoBadges';

/** As linhas da licença que a dobra pode cortar (fatos, ficha do verso, rotas): só linhas inteiras à vista (r3). */
const LICENSE_FOLD_ITEMS = '.journey-panel dl > div, .journey-sheet-title, .journey-routes li';

/** O que o LCD diz de cada aba da licença (o cursor numa aba). */
const TAB_LCD: Record<JourneyTab, string> = {
  CARD: 'Sua licença: nome, título, parceiro e insígnias.',
  SOBRE: 'Idade, altura, aparência e descrição.',
  REGISTRO: 'Região, local, time e rotas próximas.',
};

export type JourneyRoute = { id: string; name: string; available: boolean };

/** Poké Bola em pixel (8 × 8): a foto de quem ainda não pôs foto. */
export function BallMark() {
  return (
    <svg
      className="journey-ball"
      viewBox="0 0 8 8"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <path className="ball-line" d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z" />
      <path className="ball-top" d="M2 1h4v1h1v2H1V2h1z" />
      <path className="ball-bottom" d="M1 5h6v1H6v1H2V6H1z" />
      <path className="ball-line" d="M0 3h8v2H0z" />
      <path className="ball-button" d="M3 3h2v2H3z" />
    </svg>
  );
}

const BADGE_INKS: readonly BadgeInk[] = ['o', 'f', 'd', 'h'];

/**
 * Uma insígnia de Kanto em pixel 16 × 16 (G10): contorno ink, a cor dela, a sombra e o brilho. A que falta: só o
 * contorno, tracejado, sobre o papel (forma, não só opacidade).
 */
function BadgeArt({ badgeKey, earned }: { badgeKey: string; earned: boolean }) {
  const rows = badgePixels(badgeKey);
  const inks: readonly BadgeInk[] = earned ? BADGE_INKS : ['o'];
  return (
    <svg
      className={`journey-badge-art badge-${badgeKey}`}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      {inks.map((ink) => {
        const d = badgeLayerPath(rows, ink, !earned);
        return d ? <path key={ink} className={`ink-${ink}`} d={d} /> : null;
      })}
    </svg>
  );
}

function Badges({ badges }: { badges: readonly JourneyBadgePreview[] }) {
  const earned = badges.filter((badge) => badge.earned).length;
  return (
    <section className="journey-badges" aria-labelledby="journey-badges-title">
      <h2 className="journey-badges-title" id="journey-badges-title">
        Insígnias <b>{`${earned}/${badges.length}`}</b>
      </h2>
      <ul className="journey-badge-row">
        {badges.map((badge) => (
          <li key={badge.key} className={`journey-badge${badge.earned ? ' is-earned' : ''}`}>
            <span
              className="journey-badge-mark"
              role="img"
              aria-label={`${badge.name}: ${badge.earned ? 'conquistada' : 'não conquistada'}`}
              title={badge.name}
            >
              {badge.assetUrl ? (
                <img src={badge.assetUrl} alt="" width={28} height={28} decoding="async" />
              ) : (
                <BadgeArt badgeKey={badge.key} earned={badge.earned} />
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * A licença do treinador (protótipo SCREENS.journey `.card`) com três páginas: CARD (o cartão), SOBRE (dados
 * pessoais) e REGISTRO (registro oficial e rotas). As abas são um tablist: a aba aberta é o item do cursor e ◀ ▶
 * trocam a página (`data-cursor-adjust="x"`). Os painéis fechados ficam no documento (`hidden`), então todo
 * `aria-controls` aponta para um id que existe — e o nome (`h1#journey-trainer-name`) nomeia a licença sempre.
 */
export function JourneyLicense({
  profile,
  tabs,
  tab,
  onTab,
  coverUrl,
  avatarUrl,
  profession,
  authenticated,
  locationDisplay,
  routes,
  onPartner,
  onTabFocus,
}: {
  profile: JourneyProfilePreview;
  tabs: readonly JourneyTab[];
  tab: JourneyTab;
  onTab(tab: JourneyTab, focus: boolean): void;
  coverUrl: string | null;
  avatarUrl: string | null;
  profession: string | null;
  authenticated: boolean;
  locationDisplay: string;
  routes: readonly JourneyRoute[] | null;
  onPartner(event: MouseEvent<HTMLAnchorElement>): void;
  onTabFocus(on: boolean): void;
}) {
  // virar a página da licença tem o som de página (G12): ◀ ▶ do teclado e do direcional, as setas e o toque na aba
  const step = (delta: 1 | -1) => {
    const at = tabs.indexOf(tab);
    const next = tabs[(at + delta + tabs.length) % tabs.length];
    if (next && next !== tab) {
      sfx.play('page');
      onTab(next, true);
    }
  };
  const pickTab = (next: JourneyTab) => {
    if (next !== tab) sfx.play('page');
    onTab(next, true);
  };

  // A aba aberta fica com ◀ ▶ (data-cursor-adjust): a tecla troca a página, não anda o cursor.
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    // ▲▼ andam o cursor (para a linha-resumo, o parceiro): a aba é tablist, e o console deixa as setas dela com
    // ela — sem isto o teclado ficava preso na aba (o direcional da tela já andava; r3)
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const current = event.currentTarget;
      const screen = current.closest<HTMLElement>('#console-screen');
      if (!screen) return;
      event.preventDefault();
      const next = stepCursor(
        screen,
        cursorItems(screen),
        current,
        event.key === 'ArrowUp' ? 'up' : 'down',
      );
      if (next === current) return;
      sfx.play('cursor');
      focusCursor(screen, next);
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    step(event.key === 'ArrowRight' ? 1 : -1);
  };

  const lead = profile.leadPokemon;
  const registry = profile.trainerId ?? (authenticated ? 'REGISTRO AUTENTICADO' : 'SEM SESSÃO');
  const counts = [
    ['Espécies', profile.registeredSpeciesCount],
    ['Pokémon', profile.ownedPokemonCount],
    ['Time', profile.teamSize],
  ].filter((entry): entry is [string, number] => entry[1] !== null);
  const personal = profile.personal;
  const licenseRef = useRef<HTMLElement>(null);
  useFoldClip(licenseRef, LICENSE_FOLD_ITEMS);

  return (
    <section
      ref={licenseRef}
      className="journey-license"
      data-profile-accent={profile.accent}
      aria-labelledby="journey-trainer-name"
    >
      <div className="journey-tabs">
        <button
          type="button"
          className="journey-tab-arrow"
          tabIndex={-1}
          aria-label="Página anterior da licença"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => step(-1)}
        >
          ◀
        </button>
        <div
          className="journey-tab-strip"
          role="tablist"
          aria-label="Páginas da licença"
          onFocus={() => onTabFocus(true)}
          onBlur={() => onTabFocus(false)}
        >
          {tabs.map((item) => {
            const active = item === tab;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                id={`journey-tab-${item.toLowerCase()}`}
                aria-selected={active}
                aria-controls={`journey-panel-${item.toLowerCase()}`}
                className={`journey-tab${active ? ' is-active' : ''}`}
                data-journey-tab={item}
                data-cursor={active ? '' : undefined}
                // o som da aba é o de página (pickTab), nunca o select da casca junto
                data-sfx=""
                data-cursor-adjust="x"
                data-lcd-title={item}
                data-lcd={TAB_LCD[item]}
                tabIndex={active ? 0 : -1}
                onKeyDown={onTabKeyDown}
                onClick={() => pickTab(item)}
              >
                {item}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="journey-tab-arrow"
          tabIndex={-1}
          aria-label="Próxima página da licença"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => step(1)}
        >
          ▶
        </button>
      </div>

      <div className="journey-card">
        <header className="journey-card-top">
          <span className="journey-card-pkm" aria-hidden="true">
            PKM
          </span>
          <b>POKéMON LEAGUE</b>
          <small>TRAINER REGISTRATION LICENSE</small>
        </header>

        {/* ===== CARD ===== */}
        <div
          className="journey-panel is-card"
          id="journey-panel-card"
          role="tabpanel"
          aria-labelledby="journey-tab-card"
          hidden={tab !== 'CARD'}
        >
          <div className={`journey-cover${coverUrl ? ' has-image' : ''}`}>
            {coverUrl ? <img src={coverUrl} alt="Capa personalizada do treinador" /> : null}
          </div>

          <div className="journey-identity">
            <div
              className={`journey-photo${avatarUrl ? ' has-image' : ''}`}
              role="img"
              aria-label={
                avatarUrl ? 'Foto de perfil personalizada' : 'Perfil sem foto personalizada'
              }
            >
              {avatarUrl ? <img src={avatarUrl} alt="" /> : <BallMark />}
            </div>
            <div className="journey-identity-copy">
              {/* o h1 da tela é JORNADA (G20): o nome do treinador nomeia a licença */}
              <h2 className="journey-name" id="journey-trainer-name">
                {profile.trainerName}
              </h2>
              <p className="journey-title">— {profile.trainerTitle}</p>
              {profession ? (
                <p className="journey-profession">
                  <span>Profissão</span> {profession}
                </p>
              ) : null}
              {profile.trainerId ? (
                <p className="journey-id">
                  <span>ID público</span> <b>{profile.trainerId}</b>
                </p>
              ) : null}
            </div>
          </div>

          <dl className="journey-facts">
            <div>
              <dt>Região</dt>
              <dd>{displayValue(profile.originRegion, '—')}</dd>
            </div>
            <div>
              <dt>Local</dt>
              <dd>{locationDisplay}</dd>
            </div>
            <div>
              <dt>Pontos</dt>
              <dd>{profile.progressionPoints ?? '—'}</dd>
            </div>
          </dl>

          <div className="journey-card-row">
            {lead ? (
              <a
                className="journey-partner"
                href={`/pokemon/${lead.instanceId}?origin=journey-lead`}
                aria-label={`Parceiro: ${lead.nickname}, Nv ${lead.level}. Abre a ficha do primeiro Pokémon do Time`}
                data-cursor=""
                data-item="partner"
                data-lcd-title={lead.nickname}
                data-lcd={`Parceiro · Nv. ${lead.level} · A abre a ficha.`}
                onClick={onPartner}
              >
                <span className="journey-partner-art" aria-hidden="true">
                  <OwnedSprite pokemon={lead} max={2} eager />
                </span>
                <span className="journey-partner-copy">
                  <small>Parceiro</small>
                  <b>{lead.nickname}</b>
                </span>
                <span className="journey-partner-lv" aria-hidden="true">
                  Nv{lead.level}
                </span>
              </a>
            ) : null}

            {profile.badges.length > 0 ? <Badges badges={profile.badges} /> : null}
          </div>

          <footer className="journey-card-foot">
            {counts.length > 0 ? (
              <dl className="journey-counts">
                {counts.map(([term, value]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            <p className="journey-registry">
              <span>POKéMON TRAINER REGISTRY</span>{' '}
              <b className={plateFont(registry) === 'game' ? 'is-game' : undefined}>
                <PlateText text={registry} />
              </b>
            </p>
          </footer>
        </div>

        {/* ===== SOBRE ===== */}
        {tabs.includes('SOBRE') ? (
          <div
            className="journey-panel is-sheet"
            id="journey-panel-sobre"
            role="tabpanel"
            aria-labelledby="journey-tab-sobre"
            hidden={tab !== 'SOBRE'}
          >
            <h2 className="journey-sheet-title">Sobre o treinador</h2>
            <dl className="journey-sheet is-about">
              <div>
                <dt>Idade</dt>
                <dd>{personal.age === null ? 'Não informada' : `${personal.age} anos`}</dd>
              </div>
              <div>
                <dt>Altura</dt>
                <dd>{displayValue(personal.height, 'Não informada')}</dd>
              </div>
              <div className="is-wide">
                <dt>Aparência atual</dt>
                <dd>{displayValue(personal.appearance, 'Nenhuma aparência descrita ainda.')}</dd>
              </div>
              <div className="is-wide">
                <dt>Descrição</dt>
                <dd>{displayValue(personal.bio, 'Nenhuma descrição adicionada ainda.')}</dd>
              </div>
            </dl>
          </div>
        ) : null}

        {/* ===== REGISTRO ===== */}
        <div
          className="journey-panel is-sheet"
          id="journey-panel-registro"
          role="tabpanel"
          aria-labelledby="journey-tab-registro"
          hidden={tab !== 'REGISTRO'}
        >
          <h2 className="journey-sheet-title">Registro oficial da Liga</h2>
          <dl className="journey-sheet is-register">
            <div>
              <dt>Região de origem</dt>
              <dd>{displayValue(profile.originRegion, 'Não disponível')}</dd>
            </div>
            <div>
              <dt>Localização atual</dt>
              <dd>{locationDisplay}</dd>
            </div>
            <div>
              <dt>Time ativo</dt>
              <dd>{profile.teamSize ?? '—'}</dd>
            </div>
            {profile.ownedPokemonCount !== null ? (
              <div>
                <dt>Pokémon possuídos</dt>
                <dd>{profile.ownedPokemonCount}</dd>
              </div>
            ) : null}
            {profile.registeredSpeciesCount !== null ? (
              <div>
                <dt>Espécies registradas</dt>
                <dd>{profile.registeredSpeciesCount}</dd>
              </div>
            ) : null}
            <div>
              <dt>Pontos de progressão</dt>
              <dd>{profile.progressionPoints ?? '—'}</dd>
            </div>
          </dl>
          {routes && routes.length > 0 ? (
            <section className="journey-routes" aria-labelledby="journey-routes-title">
              <h3 className="journey-routes-title" id="journey-routes-title">
                Rotas próximas
              </h3>
              <ul>
                {routes.map((route) => (
                  <li key={route.id}>
                    <span className="journey-route-arrow" aria-hidden="true">
                      ▶
                    </span>
                    <b>{route.name}</b>
                    <span className={`journey-route-pill${route.available ? ' is-on' : ''}`}>
                      <PlateText text={route.available ? 'DISPONÍVEL' : 'BLOQUEADA'} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}
