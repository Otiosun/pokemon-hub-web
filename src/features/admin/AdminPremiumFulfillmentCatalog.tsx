import { DeskPanel } from '../../professor/DeskPanel';
import { CHAMPION_STORE_PRODUCTS } from '../store/championStoreCatalog';

export type FulfillmentReadiness = 'AUTOMATED' | 'NOT_CONFIGURED' | 'UNAVAILABLE' | 'CONDITIONAL';

/** Readiness is NOT payment status or a promise that a product was delivered. */
export function getStoreFulfillmentReadiness(code: string): FulfillmentReadiness {
  const product = CHAMPION_STORE_PRODUCTS.find((entry) => entry.code === code);
  if (!product || product.available === false) return 'UNAVAILABLE';
  if (product.code === '2XP' || product.code === 'LUCK') return 'AUTOMATED';
  return product.code === 'MASTER' ? 'CONDITIONAL' : 'NOT_CONFIGURED';
}

const READINESS_TEXT: Record<FulfillmentReadiness, string> = {
  AUTOMATED: 'Entrega automática pronta',
  UNAVAILABLE: 'Fora da loja',
  CONDITIONAL: 'Depende do catálogo publicado',
  NOT_CONFIGURED: 'Entrega ainda por definir',
};

export function AdminPremiumFulfillmentCatalog() {
  const ready = CHAMPION_STORE_PRODUCTS.filter(
    (product) => getStoreFulfillmentReadiness(product.code) === 'AUTOMATED',
  ).length;
  const pending = CHAMPION_STORE_PRODUCTS.filter(
    (product) => getStoreFulfillmentReadiness(product.code) === 'NOT_CONFIGURED',
  ).length;
  const conditional = CHAMPION_STORE_PRODUCTS.filter(
    (product) => getStoreFulfillmentReadiness(product.code) === 'CONDITIONAL',
  ).length;
  return (
    <DeskPanel
      title="GAMEPASSES DA LOJA"
      note={
        ready === 1
          ? '1 pronto para entrega automática'
          : `${ready} prontos para entrega automática`
      }
    >
      <p className="pd-premium-intro">
        {ready} com entrega própria; {conditional} dependendo do item publicado no catálogo ativo;{' '}
        {pending} aguardando a definição de como entregar.{' '}
        <strong>A lista abaixo não autoriza concessões nem confirma pagamentos.</strong>
      </p>
      <ul className="pd-list pd-premium-readiness">
        {CHAMPION_STORE_PRODUCTS.map((product) => {
          const state = getStoreFulfillmentReadiness(product.code);
          return (
            <li key={product.code} className="pd-list-item pd-list-pair">
              <strong className="pd-wrap">{product.title}</strong>
              <span className="pd-premium-ready-state" data-status={state}>
                {READINESS_TEXT[state]}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="pd-hint">
        Para itens publicados, use a aba Itens. Para Pokémon, ovos e packs, a receita precisa ser
        definida antes de existir um botão de entrega automática.
      </p>
    </DeskPanel>
  );
}
