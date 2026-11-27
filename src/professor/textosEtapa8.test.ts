import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import consoleCss from '../console/console.css?raw';
import { PlateText } from '../console/PlateText';
import plateCss from '../console/plate-text.css?raw';
import { storeCards, storeLcdCategory } from '../console/screens/store/storeView';
import { SYSTEMS_GUIDES } from '../console/screens/systems/systemsContent';
import workflowSource from '../features/admin/adminPokemonOperationWorkflow.ts?raw';
import { workflowText } from './deskLabels';
import { teamSaveProblem } from './deskRules';

const sources = import.meta.glob(['./**/*.tsx', '../features/admin/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** As mensagens de erro do motor, lidas do próprio arquivo (o motor não muda). */
const ENGINE_MESSAGES = [...workflowSource.matchAll(/'((?:O slot|Informe um slot)[^']*)'/g)].map(
  (match) => match[1] ?? '',
);

describe('D11: workflowText troca "slot" por "espaço"', () => {
  it('as duas mensagens reais do motor', () => {
    expect(ENGINE_MESSAGES).toHaveLength(2);
    for (const message of ENGINE_MESSAGES) {
      const text = workflowText(message);
      expect(text).not.toMatch(/slot/i);
      expect(text).toMatch(/espaço/);
    }
    expect(workflowText('O slot do time deve estar entre 1 e 6.')).toBe(
      'O espaço do Time deve estar entre 1 e 6.',
    );
    expect(workflowText('Informe um slot válido da Box.')).toBe('Informe um espaço válido da Box.');
  });
  it('mensagem desconhecida volta como veio', () => {
    expect(workflowText('O nível deve estar entre 1 e 100.')).toBe(
      'O nível deve estar entre 1 e 100.',
    );
  });
  it('todo .message mostrado na mesa passa por um mapa ou vem de um texto humano da própria mesa', () => {
    // mapas: o texto do motor vira texto humano; humanos: `deskRules` (escrito na mesa) e `premiumErrorText`
    const MAPPED = /(workflowText|batchProblemText|repairMessage|premiumErrorText)\(/;
    // `checked.message` (battleCorrection) e `problem.message` (contentDraftProblem) saem de `deskRules.ts`, que a
    // mesa escreve; `state.message` do painel Premium é guardado já passado por `premiumErrorText`
    const HUMAN = /\b(checked|problem|state)\.message\b/;
    const offenders: string[] = [];
    let seen = 0;
    for (const [file, source] of Object.entries(sources)) {
      if (/\.test\./.test(file)) continue;
      source.split('\n').forEach((line, index, lines) => {
        if (!/\.message\b/.test(line)) return;
        seen += 1;
        // o mapa pode abrir na linha de cima (`premiumErrorText(\n error instanceof Error ? error.message : ''`)
        const context = `${lines[index - 1] ?? ''}\n${line}`;
        if (MAPPED.test(context) || HUMAN.test(line)) return;
        offenders.push(`${file}:${index + 1}: ${line.trim()}`);
      });
    }
    expect(seen).toBeGreaterThan(8);
    expect(offenders).toEqual([]);
    expect(sources['../features/admin/AdminPokemonOperations.tsx'] ?? '').toContain(
      'workflowText(built.message)',
    );
  });
});

describe('C1: Poké Balls no LCD da loja', () => {
  it('a categoria das bolas leva a caixa certa', () => {
    expect(storeLcdCategory('POKÉ BALLS')).toBe('Poké Balls');
    expect(storeLcdCategory('MECÂNICA')).toBe('Mecânica');
    const ball = storeCards([]).find((card) => card.category === 'POKÉ BALLS');
    expect(ball?.lcd.text).toMatch(/ · Poké Balls$/);
    for (const card of storeCards([])) expect(card.lcd.text).not.toMatch(/Poké balls/);
  });
});

describe('C49: LCD "OPÇÕES"', () => {
  it('pelo PlateText: acento desenhado e a palavra inteira no texto escondido', () => {
    const html = renderToStaticMarkup(createElement(PlateText, { text: 'OPÇÕES' }));
    expect(html).toContain('data-mark="cedilla"');
    expect(html).toContain('data-mark="tilde"');
    expect(html).toContain('<span class="pt-sr">OPÇÕES</span>');
  });
  it('as marcas do LCD em pixels inteiros e a cedilha cabe no recorte da placa', () => {
    expect(plateCss).toMatch(
      /\.cs-info b \.pt-mark\s*\{\s*--pt-u: round\(nearest, 0\.125em, 1px\);/,
    );
    for (const mark of ['acute', 'grave', 'circ', 'tilde', 'cedilla']) {
      expect(plateCss).toContain(`.cs-info b .pt-mark[data-mark="${mark}"]::before`);
    }
    const rule = consoleCss.match(/\.cs-info b \{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toMatch(/padding-bottom:\s*0\.3em/);
    expect(rule).toMatch(/margin-bottom:\s*-0\.3em/);
  });
});

describe('C50: Treinamentos sem a palavra repetida', () => {
  it('a placa da abertura não repete o nome do guia', () => {
    const guide = SYSTEMS_GUIDES.find((item) => item.key === 'treinamentos');
    const opening = guide?.pages[0];
    expect(guide?.title).toBe('TREINAMENTOS');
    expect(opening?.plate).toBe('GUIA DO TREINADOR');
    expect(opening?.plate).not.toContain('TREINAMENTOS');
    expect(opening?.title).not.toContain('TREINAMENTOS');
  });
});

describe('D8: teamSaveProblem sem ninguém escolhido', () => {
  it('pede para escolher, em português, sem null/undefined', () => {
    const text = teamSaveProblem({ selectedOwner: null, reason: 'x' });
    expect(text).toMatch(/^Selecione/);
    expect(text).not.toMatch(/null|undefined/i);
    expect(teamSaveProblem({ selectedOwner: null, reason: '' })).toBe(text);
  });
});

describe('D22: caixa da Master Ball', () => {
  it('frase completa e do mesmo jeito das outras caixas', () => {
    const panel = sources['../features/admin/AdminPremiumMasterBallPanel.tsx'] ?? '';
    expect(panel.replace(/\s+/g, ' ')).toContain(
      'Conferi o treinador, a Master Ball, a quantidade e a justificativa. Autorizo esta entrega individual.',
    );
  });
});
