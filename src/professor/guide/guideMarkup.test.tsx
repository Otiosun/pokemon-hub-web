import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  COPY_FAILED,
  COPY_OK,
  copyCommand,
  GuideCommands,
  type GuideCommandsProps,
  GuideIntro,
  GuideModules,
  guideCommands,
  guideModules,
} from '../../features/admin/AdminGuidePage';

const sources = import.meta.glob(
  [
    '/src/features/admin/AdminGuidePage.tsx',
    '/src/features/admin/*.css',
    '/src/professor/admin.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const source = sources['/src/features/admin/AdminGuidePage.tsx'] ?? '';
const css = sources['/src/professor/admin.css'] ?? '';

const noop = () => undefined;
/** o texto visível sem o que está dentro de <code> (os comandos do bot são a exceção permitida) */
const prose = (html: string) =>
  html
    .replace(/<code[^>]*>[\s\S]*?<\/code>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

const ALL = [
  'wallet.adjust',
  'economy.read',
  'player.read',
  'batch.preview',
  'batch.execute.low_risk',
  'progression.adjust',
  'inventory.adjust',
  'inventory.read',
  'pokedex.seen.grant',
  'pokedex.read',
  'player.registration.read',
  'encounter.support',
  'community.group.manage',
  'content.validate',
  'audit.read',
  'pokemon.create',
];

function commands(over: Partial<GuideCommandsProps> = {}) {
  const list = guideCommands({ capabilities: ALL, query: '', section: 'TODOS', onlyMine: false });
  return renderToStaticMarkup(
    <GuideCommands
      commands={list}
      capabilities={ALL}
      query=""
      section="TODOS"
      onlyMine={false}
      copied={null}
      onQuery={noop}
      onSection={noop}
      onOnlyMine={noop}
      onCopy={noop}
      {...over}
    />,
  );
}

describe('manual · filtros (os de hoje)', () => {
  it('só os meus esconde o que falta poder; os de jogador ficam sempre', () => {
    const all = guideCommands({ capabilities: [], query: '', section: 'TODOS', onlyMine: false });
    const mine = guideCommands({ capabilities: [], query: '', section: 'TODOS', onlyMine: true });
    expect(mine.length).toBeLessThan(all.length);
    expect(mine.every((entry) => entry.section === 'JOGADOR' || entry.required === undefined)).toBe(
      true,
    );
    const money = guideCommands({
      capabilities: ALL,
      query: 'dinheiro',
      section: 'TODOS',
      onlyMine: true,
    });
    expect(money.some((entry) => entry.command.startsWith('/adm dinheiro'))).toBe(true);
    const reception = guideCommands({
      capabilities: ALL,
      query: '',
      section: 'RECEPÇÃO',
      onlyMine: false,
    });
    expect(reception.every((entry) => entry.section === 'RECEPÇÃO')).toBe(true);
  });

  it('módulos por prefixo; Equipe só para dono', () => {
    expect(guideModules({ owner: false, capabilities: ['audit.read'] }).map((m) => m.href)).toEqual(
      ['/admin/audit'],
    );
    expect(guideModules({ owner: true, capabilities: [] }).map((m) => m.href)).toEqual([
      '/admin/team',
    ]);
  });
});

describe('manual · marcação', () => {
  it('kicker novo, módulos e passos; nada de UUID, JSON ou enum fora dos comandos', () => {
    const html =
      renderToStaticMarkup(<GuideIntro powers={ALL.length} />) +
      renderToStaticMarkup(
        <GuideModules modules={guideModules({ owner: true, capabilities: ALL })} />,
      ) +
      commands();
    const text = prose(html);
    expect(text).toContain('SEM CÓDIGO NEM ID');
    expect(text).not.toContain('SEM UUID');
    expect(text).not.toMatch(/UUID|JSON/);
    expect(text).not.toMatch(/\b(DRAFT|PVP|PVE|UAT|release|preview|roster|party)\b/i);
    expect(text).toContain('Como usar o site'.toUpperCase());
    expect(text).toContain('POKéMON');
    expect(text).toContain('16 poderes administrativos ativos');
    expect(text).not.toMatch(/(^|\s)0\d/);
  });

  it('comandos: busca, seção, SÓ OS MEUS, código e COPIAR', () => {
    const html = commands();
    expect(html).toContain('type="search"');
    expect(html).toContain('maxLength="80"');
    expect(html).toContain('SÓ OS MEUS');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain(
      '<code class="pd-guide-code">/adm dinheiro +500 para @jogador | motivo</code>',
    );
    expect(html).toContain('COPIAR');
    expect(html).toContain('DISPONÍVEL');
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain('aria-live');
  });

  it('o resultado do COPIAR aparece no cartão do comando copiado', () => {
    const ok = commands({ copied: { command: '/menu', ok: true } });
    expect(ok).toContain(COPY_OK);
    const fail = commands({ copied: { command: '/menu', ok: false } });
    expect(fail).toContain(COPY_FAILED);
    expect(COPY_OK).toBe('Comando copiado.');
    expect(COPY_FAILED).toBe('Não deu para copiar; selecione o texto.');
  });

  it('nenhum comando com esse filtro: uma frase', () => {
    expect(prose(commands({ commands: [] }))).toContain('Nenhum comando com esse filtro.');
  });
});

describe('manual · fix 1', () => {
  it('números dos passos pelo PlateText e selo da seção com o nome do filtro', () => {
    expect(source).toContain('<PlateText text={String(index + 1)} />');
    const html = commands();
    expect(html).toContain('ADMINISTRAÇÃO');
    expect(html).toContain('CONFIGURAÇÃO E TESTES');
    expect(html).toContain('COMANDOS DE JOGADOR');
    expect(html).not.toMatch(/>ADM</);
    expect(html).not.toMatch(/>CONFIGURAÇÃO</);
  });

  it('o diagnóstico diz contra quem batalha', () => {
    expect(prose(commands())).toContain(
      'se está pronto para batalhar contra selvagens e contra jogadores',
    );
  });
});

describe('manual · COPIAR', () => {
  it('diz se deu certo ou não (sem área de transferência, falha)', async () => {
    expect(await copyCommand('/menu')).toBe(false);
  });
});

describe('manual · contrato com o código', () => {
  it('hasCapabilities e matchesPrefixes como hoje', () => {
    expect(source).toContain(
      'return required === undefined || required.every((capability) => current.includes(capability));',
    );
    expect(source).toContain(
      'return current.some((capability) => prefixes.some((prefix) => capability.startsWith(prefix)));',
    );
    expect(source).toContain(
      "if (onlyMine && entry.section !== 'JOGADOR' && !hasCapabilities(capabilities, entry.required)) {",
    );
    expect(source).toContain(
      'module.ownerOnly ? owner : matchesPrefixes(capabilities, module.prefixes)',
    );
    expect(source).toMatch(/<DeskGate[\s\S]*allowed=\{admin\.status === 'admin'\}/);
    expect(source).not.toContain('HiddenAdminRoute');
  });

  it('o COPIAR anuncia uma vez pela região da mesa', () => {
    expect(source).toContain('navigator.clipboard.writeText(command)');
    expect(source).toContain('announce(ok ? COPY_OK : COPY_FAILED)');
  });

  it('o CSS antigo foi apagado e a seção nova existe', () => {
    expect(Object.keys(sources)).not.toContain('/src/features/admin/admin-guide.css');
    expect(source).not.toContain('admin-guide.css');
    expect(css).toContain('manual (/admin/guia)');
  });
});
