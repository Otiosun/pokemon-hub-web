// @vitest-environment node
import { describe, expect, it } from 'vitest';
import consoleShell from './ConsoleShell.tsx?raw';
import hubNavigation from '../components/HubNavigation.tsx?raw';

const files = import.meta.glob('/public/assets/console/icons/*.png', {
  query: '?url',
  import: 'default',
  eager: true,
});
const available = new Set<string>(Object.keys(files).map((key) => key.split('/').pop() ?? ''));

const toFile = (path: string) => `${path.replace(/\//g, '-')}.png`;

describe('ícones do pokesprite servidos localmente', () => {
  it('ConsoleShell e HubNavigation não carregam mais do GitHub', () => {
    expect(consoleShell).not.toContain('raw.githubusercontent.com/msikma/pokesprite');
    expect(hubNavigation).not.toContain('raw.githubusercontent.com/msikma/pokesprite');
  });

  it('todo ícone do ConsoleShell existe em public/assets/console/icons', () => {
    const icons = [...consoleShell.matchAll(/icon: '([^']+)'/g)].map((m) => m[1] ?? '');
    expect(icons.length).toBeGreaterThan(0);
    for (const icon of icons) expect(available, icon).toContain(toFile(icon));
  });

  it('todo ícone do HubNavigation existe em public/assets/console/icons', () => {
    const refs = [...hubNavigation.matchAll(/\/assets\/console\/icons\/([\w-]+\.png)/g)].map((m) => m[1] ?? '');
    expect(refs.length).toBeGreaterThanOrEqual(8);
    for (const ref of refs) expect(available, ref).toContain(ref);
  });
});
