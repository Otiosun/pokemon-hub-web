/** Rótulos do cartão do índice da Pokédex (LCD e leitor de tela). Desconhecido nunca revela o nome. */
export type PokedexCardInput = {
  dex: number;
  name: string;
  discovery: 'unknown' | 'seen' | 'caught';
  seenCount: string;
  caughtCount: string;
  shiny: boolean;
};

function padDex(dex: number): string {
  return String(dex).padStart(3, '0');
}

function plural(count: string, one: string, many: string): string {
  return `${count} ${count === '1' ? one : many}`;
}

export function cardLcd(input: PokedexCardInput): { title: string; text: string } {
  const number = `Nº ${padDex(input.dex)}`;
  if (input.discovery === 'unknown') return { title: `${number} ???`, text: 'Ainda não encontrado.' };
  const title = input.name ? `${number} ${input.name.toUpperCase()}` : number;
  const seen = plural(input.seenCount, 'avistamento', 'avistamentos');
  const caught =
    input.discovery === 'caught' ? plural(input.caughtCount, 'captura', 'capturas') : 'nenhuma captura';
  return { title, text: `${seen} · ${caught}${input.shiny ? ' · ✦ shiny' : ''}` };
}

export function cardAriaLabel(input: PokedexCardInput): string {
  if (input.discovery === 'unknown') return `Abrir registro desconhecido número ${input.dex}`;
  const name = input.name || `#${padDex(input.dex)}`;
  const state = input.discovery === 'caught' ? 'capturado' : 'avistado';
  return `Abrir registro de ${name}, número ${input.dex}, ${state}${input.shiny ? ', shiny registrado' : ''}`;
}

/** Placeholder da busca: curto quando a tela é estreita (P9). */
export function searchPlaceholder(screenWidth: number): string {
  return screenWidth < 720 ? 'Nome ou nº' : 'Nome ou número';
}


export type IndexLcdInput = {
  session: 'loading' | 'authenticated' | 'unauthenticated' | 'unavailable';
  /** O catálogo de nomes falhou e não há cópia em memória (a tela mostra o estado de erro). */
  catalogFailed: boolean;
  /** Catálogo e registro prontos (a tela mostra a grade). */
  ready: boolean;
  seen: number;
  caught: number;
  /** Busca ou filtro ativo: o LCD diz quantos resultados (R8). */
  filtered?: boolean;
  results?: number;
};

/** Texto do LCD do índice: segue o estado da tela (nunca "abrindo" numa tela de erro). */
export function indexLcdText(input: IndexLcdInput): string {
  if (input.session === 'unauthenticated') return 'Abra o seu Hub pelo WhatsApp.';
  if (input.session === 'unavailable') return 'Não foi possível carregar seu registro.';
  if (input.catalogFailed) return 'Não foi possível abrir a Pokédex.';
  if (input.ready && input.filtered && input.results !== undefined) {
    if (input.results === 0) return 'Nenhum resultado.';
    return `${input.results} resultado${input.results === 1 ? '' : 's'}.`;
  }
  if (input.ready) return `${input.seen} avistados · ${input.caught} capturados.`;
  return 'Abrindo o seu registro.';
}

export type IndexHintTuple = readonly [key: string, action: string, only?: 'touch'];

/** Dica do B: na raiz do Hub ele não promete voltar (mesma regra da casca, `backHint`). */
function back(depth: number): IndexHintTuple {
  return depth > 0 ? ['B', 'voltar'] : ['START', 'menu'];
}

/**
 * Dicas do índice por estado (C5, R8, P9): grade com cursor; sub-tela de filtros (◀ ▶ mudam; o A só no celular,
 * onde o direcional some); telas de estado (sem sessão, erro) e nada achado sem "✚ escolher" nem "A abrir".
 */
export function indexHints(input: {
  view: 'grid' | 'filters' | 'state' | 'empty';
  depth: number;
}): IndexHintTuple[] {
  if (input.view === 'filters') return [['◀ ▶', 'mudar'], ['B', 'ver registros'], ['A', 'mudar', 'touch']];
  if (input.view === 'state' || input.view === 'empty') return [back(input.depth)];
  return [['✚', 'escolher'], ['A', 'abrir'], back(input.depth)];
}

/** O que o leitor de tela ouve quando a contagem muda (A6): só "N registros". */
export function recordsAnnouncement(count: number): string {
  if (count === 0) return 'Nenhum registro';
  return `${count} registro${count === 1 ? '' : 's'}`;
}
