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
  return `Abrir registro de ${name}, número ${input.dex}${input.shiny ? ', shiny registrado' : ''}`;
}


export type IndexLcdInput = {
  session: 'loading' | 'authenticated' | 'unauthenticated' | 'unavailable';
  /** O catálogo de nomes falhou e não há cópia em memória (a tela mostra o estado de erro). */
  catalogFailed: boolean;
  /** Catálogo e registro prontos (a tela mostra a grade). */
  ready: boolean;
  seen: number;
  caught: number;
};

/** Texto do LCD do índice: segue o estado da tela (nunca "abrindo" numa tela de erro). */
export function indexLcdText(input: IndexLcdInput): string {
  if (input.session === 'unauthenticated') return 'Abra o seu Hub pelo WhatsApp.';
  if (input.session === 'unavailable') return 'Não foi possível carregar seu registro.';
  if (input.catalogFailed) return 'Não foi possível abrir a Pokédex.';
  if (input.ready) return `${input.seen} avistados · ${input.caught} capturados.`;
  return 'Abrindo o seu registro.';
}
