import { describe, expect, it } from 'vitest';
import teamPage from '../../../features/team/TeamPage.tsx?raw';
import dialogHook from '../../useConsoleDialog.ts?raw';
import stripSource from './StatusStrip.tsx?raw';

// Etapa 8, Task 3: os menores visuais da Box, do Time, da ficha e dos diálogos (A2–A17), presos no CSS.
const css = import.meta.glob(
  [
    './owned-parts.css',
    './owned-detail.css',
    './box-screen.css',
    '../team/team-screen.css',
    '../states.css',
    '../pokedex/pokedex-species.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const parts = css['./owned-parts.css'] ?? '';
const detail = css['./owned-detail.css'] ?? '';
const box = css['./box-screen.css'] ?? '';
const team = css['../team/team-screen.css'] ?? '';
const states = css['../states.css'] ?? '';
const species = css['../pokedex/pokedex-species.css'] ?? '';

/** O corpo da primeira regra com exatamente este seletor. */
function rule(source: string, selector: string): string {
  const at = source.indexOf(`${selector} {`);
  if (at < 0) return '';
  return source.slice(at, source.indexOf('}', at) + 1);
}

describe('menores visuais da casca e das etapas 1–3 (Task 3 da etapa 8)', () => {
  it('os CSS foram lidos', () => {
    for (const source of [parts, detail, box, team, states, species])
      expect(source.length).toBeGreaterThan(0);
  });

  it('A2: o segmento da faixa baixa afunda ao toque (sombra interna, sem mexer em nada)', () => {
    const active = rule(parts, '#console-screen[data-short] .strip-aside > :active');
    expect(active).toContain('translate: none');
    expect(active).toContain('box-shadow: inset 0 0 0 2px var(--ink)');
  });

  it('A3: véu sólido (sem opacity) acima do menu do pé; a faixa presa segue sem véu', () => {
    // o véu sob a faixa presa foi testado e saiu: parada, ele comia a borda de cima do 1º cartão (ver relatório)
    expect(stripSource).not.toContain('data-sticky-veil');
    // o menu do pé: 10px de creme acima dele
    for (const dock of [
      rule(box, '.box-choose-dock > .cs-choose'),
      rule(team, '.team-choose-dock > .cs-choose'),
    ]) {
      expect(dock).toMatch(/box-shadow:\s+3px 3px 0 var\(--cream-2\),\s+0 -10px 0 var\(--cream\)/);
    }
    for (const source of [parts, box, team]) expect(source).not.toMatch(/opacity:\s*0\.\d/);
  });

  it('A6: as abas presas da Box cobrem a lasca de 4px da faixa que passa embaixo delas', () => {
    expect(rule(box, '.box-tabs')).toContain('box-shadow: 0 4px 0 var(--cream)');
  });

  it('A4: o rodapé do cartão TROCAR/TODOS nunca quebra pela metade — na tela estreita, sempre em duas linhas', () => {
    expect(parts).toMatch(
      /@container \(max-width: 439px\) \{\s+\.mon-card-foot \{\s+flex-direction: column;/,
    );
  });

  it('A7: a opção do diálogo com o cursor não ganha a moldura do cursor (nenhuma linha vermelha solta)', () => {
    expect(states).toContain(
      '#console-screen .cs-choose-option[data-cursor]:not(.cs-rotom)[data-cursor-on]:focus,',
    );
    expect(states).toContain(
      '#console-screen .cs-confirm-choices button[data-cursor]:not(.cs-rotom)[data-cursor-on]:focus {',
    );
  });

  it('A8: o chip 2D/3D e a pílula alinham pela borda direita do ▶', () => {
    expect(detail).not.toContain('right: calc(-1 * (var(--side-w) + 10px) + 3px);');
    expect(rule(detail, '  #console-screen[data-short] .odt-screen .pds-tog-chip')).toContain(
      'right: calc(-1 * (var(--side-w) + 10px));',
    );
  });

  it('A9: a contagem no fim da faixa baixa não encosta na borda direita', () => {
    // fix 1: só a Box e o Time — a Bolsa e a Jornada (etapa 4) também terminam num status e ficam como aprovadas
    expect(parts).not.toContain('#console-screen[data-short] .cs-strip > .strip-status:last-child');
    expect(
      rule(parts, '#console-screen[data-short] .team-strip > .strip-status:last-child'),
    ).toContain('padding-right: 6px');
    expect(parts).toContain('#console-screen[data-short] .box-strip > .strip-status:last-child,');
  });

  it('A11: a seta de ABRIR A BOX / VER TIME é o ícone de pixel, não o glifo miúdo', () => {
    expect(stripSource).not.toContain('<span aria-hidden="true">→</span>');
    expect(stripSource).toContain('<GoIcon className="strip-link-arrow" />');
    expect(teamPage).toContain('ABRIR A BOX');
  });

  it('A12: nada morto na ficha e na Pokédex (sem .pds-more, @keyframes sem uso, linhas em branco duplas)', () => {
    expect(species).not.toContain('.pds-more');
    for (const source of [species, detail, parts]) {
      for (const [, name] of source.matchAll(/@keyframes ([\w-]+)/g)) {
        expect(source.split(String(name)).length - 1, `@keyframes ${name}`).toBeGreaterThan(1);
      }
      expect(source).not.toMatch(/\n[ \t]*\n[ \t]*\n/);
    }
  });

  it('A17: o SIM/NÃO cabe na altura do diálogo — a pergunta longa rola por dentro, os botões ficam à vista', () => {
    expect(states).toMatch(
      /\.cs-confirm-question \{\s+max-height: calc\(var\(--dialog-room\) - var\(--confirm-choices-room\)\);\s+overflow-y: auto;/,
    );
    expect(states).toContain('--confirm-choices-room: 116px;');
    expect(states).toContain('--confirm-choices-room: 72px;');
  });
});

// A1: cobrindo a faixa na tela baixa, o menu do Time vai do alto da tela até a doca (nenhuma fatia da faixa na borda)
describe('A1: o menu do Time que cobre a faixa', () => {
  it('a doca marca data-over-ceiling e o CSS estica o menu até --dialog-room', () => {
    expect(dialogHook).toContain("dialog.toggleAttribute('data-over-ceiling', overCeiling);");
    expect(rule(team, '.team-choose-dock > .cs-choose[data-over-ceiling]')).toContain(
      'min-height: var(--dialog-room);',
    );
  });
});

describe('A1: data-over-ceiling só na tela baixa (fix 1)', () => {
  it('a tela alta com o teto no mínimo de 100px não marca o menu', () => {
    expect(dialogHook).toContain(
      'overCeiling = short && room > view.bottom - DOCK_BOTTOM_PX - ceilingBottom - CEILING_GAP_PX;',
    );
  });
});
