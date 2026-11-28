import { describe, expect, it } from 'vitest';
import boxPage from '../features/collection/OwnedPokemonCollectionPageReal.tsx?raw';
import detailPage from '../features/collection/OwnedPokemonDetailPageReal.tsx?raw';
import pokedexIndex from '../features/pokedex/PokedexIndexPage.tsx?raw';
import teamPage from '../features/team/TeamPage.tsx?raw';
import shellSource from './ConsoleShell.tsx?raw';
import {
  knownDexMini,
  knownLevelMini,
  learnFromMinis,
  opensHere,
  readScreenItem,
  readScreenScroll,
  rememberScreenItem,
  rememberScreenScroll,
  rememberTrainerLevel,
  syncMiniOwner,
} from './screenMemory';
import screenMemorySource from './screenMemory.ts?raw';
import pokedexScroll from './screens/pokedex/pokedexScreenScroll.ts?raw';

describe('memória de tela (rolagem + item por tela, só de view)', () => {
  it('cada tela tem a sua rolagem: começa em 0, arredonda e nunca fica negativa', () => {
    expect(readScreenScroll('box')).toBe(0);
    rememberScreenScroll('box', 900);
    expect(readScreenScroll('box')).toBe(900);
    expect(readScreenScroll('pokedex')).toBe(0);
    rememberScreenScroll('pokedex', 120.6);
    expect(readScreenScroll('pokedex')).toBe(121);
    expect(readScreenScroll('box')).toBe(900);
    rememberScreenScroll('box', -5);
    expect(readScreenScroll('box')).toBe(0);
    rememberScreenScroll('box', Number.NaN);
    expect(readScreenScroll('box')).toBe(0);
  });

  it('cada tela lembra o seu item; null apaga', () => {
    expect(readScreenItem('box')).toBeNull();
    rememberScreenItem('box', 'abc-123');
    expect(readScreenItem('box')).toBe('abc-123');
    expect(readScreenItem('team')).toBeNull();
    rememberScreenItem('box', null);
    expect(readScreenItem('box')).toBeNull();
  });

  it('a memória da Pokédex passa a usar a memória de tela (mesma API exportada)', () => {
    expect(pokedexScroll).toContain("from '../../screenMemory'");
    for (const name of [
      'rememberPokedexScreenScroll',
      'readPokedexScreenScroll',
      'rememberPokedexScreenCard',
      'readPokedexScreenCard',
    ]) {
      expect(pokedexScroll).toContain(`export function ${name}(`);
    }
  });
});

describe('nível conhecido nos minis (G8)', () => {
  it('sem nível lido: nada; com nível: Nv{n}', () => {
    syncMiniOwner('jogador-teste');
    rememberTrainerLevel(null);
    expect(knownLevelMini()).toBe('');
    rememberTrainerLevel(73);
    expect(knownLevelMini()).toBe('Nv73');
    rememberTrainerLevel(null);
  });
});

// Portão final, arte 2: os minis do LCD não alternam entre "---/386" e "386/386 · Nv73" conforme a tela. O console
// guarda o que já recebeu na sessão (contagem X/386 e nível Nv{n}) e mostra isso nas telas que não declaram minis.
describe('minis lembrados pelo console (portão final, arte 2)', () => {
  it('aprende a contagem X/386 e o nível Nv{n} dos minis que uma tela declarou', () => {
    syncMiniOwner('jogador-teste');
    rememberTrainerLevel(null);
    learnFromMinis({ left: '386/386', right: 'Nv73' });
    expect(knownDexMini()).toBe('386/386');
    expect(knownLevelMini()).toBe('Nv73');
    rememberTrainerLevel(null);
  });

  it('não aprende o que não é contagem da Pokédex nem nível (TIME 3/6, ATIVOS 2, Nº 004)', () => {
    learnFromMinis({ left: '386/386' });
    learnFromMinis({ left: 'TIME 3/6', right: 'TOTAL 5' });
    learnFromMinis({ left: 'Nº 004' });
    expect(knownDexMini()).toBe('386/386');
    rememberTrainerLevel(null);
    learnFromMinis({ right: 'TOTAL 5' });
    expect(knownLevelMini()).toBe('');
  });

  it('a memória vale para a sessão do navegador (sessionStorage), com try/catch', () => {
    expect(screenMemorySource).toContain('sessionStorage');
    expect(screenMemorySource).toMatch(/try \{[\s\S]*sessionStorage[\s\S]*\} catch/);
  });
});

// Etapa 8, polimento final (código r2): o Nv e a contagem X/386 lembrados são do jogador da sessão. Quando a
// sessão deixa de ser autenticada ou passa a ser de outro jogador, a memória some — outro jogador na mesma aba
// nunca vê o Nv nem a contagem do anterior. Enquanto a sessão carrega, nada lembrado aparece.
describe('minis lembrados pertencem ao jogador da sessão (polimento final)', () => {
  it('sessão que sai de autenticada apaga o Nv e a contagem', () => {
    syncMiniOwner('jogador-a');
    learnFromMinis({ left: '120/386', right: 'Nv12' });
    expect(knownDexMini()).toBe('120/386');
    expect(knownLevelMini()).toBe('Nv12');
    syncMiniOwner(null);
    expect(knownDexMini()).toBe('');
    expect(knownLevelMini()).toBe('');
    expect(screenMemorySource).toContain('removeItem');
  });

  it('outro jogador autenticado começa sem a memória do anterior; o mesmo jogador a mantém', () => {
    syncMiniOwner('jogador-a');
    learnFromMinis({ left: '120/386', right: 'Nv12' });
    syncMiniOwner('jogador-a');
    expect(knownLevelMini()).toBe('Nv12');
    syncMiniOwner('jogador-b');
    expect(knownDexMini()).toBe('');
    expect(knownLevelMini()).toBe('');
    learnFromMinis({ right: 'Nv3' });
    expect(knownLevelMini()).toBe('Nv3');
  });

  it('enquanto a sessão carrega, nada lembrado aparece (e nada é apagado)', () => {
    syncMiniOwner('jogador-b');
    learnFromMinis({ left: '7/386', right: 'Nv3' });
    syncMiniOwner(undefined);
    expect(knownDexMini()).toBe('');
    expect(knownLevelMini()).toBe('');
    syncMiniOwner('jogador-b');
    expect(knownDexMini()).toBe('7/386');
    expect(knownLevelMini()).toBe('Nv3');
    syncMiniOwner(null);
  });

  it('a casca lê a sessão do portal e sincroniza o dono antes de ler os minis', () => {
    expect(shellSource).toContain('usePlayerPortalBrowserSession()');
    expect(shellSource).toMatch(/syncMiniOwner\(miniOwner\(portalSession\)\)/);
  });
});

// Etapa 8, A18 (e3 L29): o clique que abre em outra aba do navegador (Ctrl/⌘, Shift, Alt ou o botão do meio) não
// mexe na memória desta tela — ela continua onde estava.
describe('opensHere: só o clique que abre aqui grava a memória (A18)', () => {
  const plain = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };

  it('o clique primário sem modificador abre aqui', () => {
    expect(opensHere(plain)).toBe(true);
  });

  it('Ctrl, ⌘, Shift, Alt e o botão do meio abrem fora: não gravam', () => {
    expect(opensHere({ ...plain, ctrlKey: true })).toBe(false);
    expect(opensHere({ ...plain, metaKey: true })).toBe(false);
    expect(opensHere({ ...plain, shiftKey: true })).toBe(false);
    expect(opensHere({ ...plain, altKey: true })).toBe(false);
    expect(opensHere({ ...plain, button: 1 })).toBe(false);
  });

  it('a Pokédex, a Box e o Time perguntam ao opensHere antes de gravar', () => {
    expect(pokedexIndex).toMatch(
      /if \(!opensHere\(event\)\) return;\s+rememberPokedexScreenCard\(dex\)/,
    );
    expect(boxPage).toContain('opensHere(event)');
    expect(teamPage).toContain('opensHere(event)');
    for (const source of [boxPage, teamPage, detailPage])
      expect(source).not.toContain('function isPlainClick');
  });
});
