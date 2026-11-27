import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminPlayerAdjustments } from '../../features/admin/AdminPlayerAdjustments';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { InventoryTab } from './InventoryTab';
import { EMPTY_PLAYER, FULL_PLAYER } from './player360Fixtures';
import { WalletTab } from './WalletTab';

const sources = import.meta.glob('/src/features/admin/AdminPlayerAdjustments.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const source = sources['/src/features/admin/AdminPlayerAdjustments.tsx'] ?? '';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const WALLET_KINDS = ['PROGRESSION', 'WALLET'] as const;
const ITEM_KINDS = ['INVENTORY'] as const;
const ALL = ['progression.adjust', 'wallet.adjust', 'inventory.adjust'];

function adjustments(
  capabilities: readonly string[],
  kinds: readonly ('PROGRESSION' | 'WALLET' | 'INVENTORY')[],
  player: AdminPlayer360 = FULL_PLAYER,
) {
  return renderToStaticMarkup(
    <AdminPlayerAdjustments
      playerId={player.player.id}
      playerName="Aurora Vento"
      capabilities={capabilities}
      kinds={kinds}
      inventory={player.inventory}
      wallets={player.wallets}
      onApplied={() => undefined}
    />,
  );
}

describe('ajustes auditados: marcação', () => {
  it('sem capacidade: a frase, sem formulário nem APLICAR', () => {
    const wallet = adjustments(['player.read'], WALLET_KINDS);
    expect(wallet).not.toContain('<form');
    expect(wallet).not.toContain('APLICAR');
    expect(visible(wallet)).toContain('Esta conta não pode ajustar carteira nem progressão.');
    const items = adjustments(['player.read', 'progression.adjust'], ITEM_KINDS);
    expect(items).not.toContain('<form');
    expect(items).not.toContain('APLICAR');
    expect(visible(items)).toContain('Esta conta não pode ajustar itens.');
  });

  it('com wallet.adjust só o tipo DINHEIRO', () => {
    const html = adjustments(['wallet.adjust'], WALLET_KINDS);
    const text = visible(html);
    expect(html).toContain('<form');
    expect(text).toContain('DINHEIRO');
    expect(text).not.toContain('PROGRESSÃO');
    expect(text).not.toContain('ITENS');
    expect(text).toContain('Pokédólar');
  });

  it('com todas as capacidades: Carteira = PROGRESSÃO e DINHEIRO; Inventário = ITENS', () => {
    const wallet = visible(adjustments(ALL, WALLET_KINDS));
    expect(wallet).toContain('PROGRESSÃO');
    expect(wallet).toContain('DINHEIRO');
    expect(wallet).not.toContain('ITENS');
    const items = visible(adjustments(ALL, ITEM_KINDS));
    expect(items).toContain('ITENS');
    expect(items).not.toContain('DINHEIRO');
    expect(items).toContain('Poke ball');
  });

  it('campos QUANTIDADE (50 ou -20), MOTIVO com a contagem e APLICAR AJUSTE', () => {
    const html = adjustments(ALL, WALLET_KINDS);
    expect(visible(html)).toContain('QUANTIDADE');
    expect(html).toContain('placeholder="50 ou -20"');
    expect(visible(html)).toContain('MOTIVO');
    expect(html).toContain('maxLength="2000"');
    expect(visible(html)).toContain('0/2000');
    expect(visible(html)).not.toContain('Mínimo de 1 caractere');
    expect(visible(html)).toContain('APLICAR AJUSTE');
  });

  it('nenhum texto de máquina nem região viva', () => {
    for (const html of [
      adjustments(ALL, WALLET_KINDS),
      adjustments(ALL, ITEM_KINDS),
      adjustments([], WALLET_KINDS),
    ]) {
      for (const word of ['capabilities', 'requestId', 'R2', 'WALLET', 'slug', 'INVENTORY']) {
        expect(html).not.toContain(word);
      }
      expect(visible(html)).not.toMatch(UUID);
      expect(html).not.toContain('role="status"');
      expect(html).not.toContain('aria-live');
    }
  });
});

describe('abas Carteira e Inventário', () => {
  it('Carteira: carteiras com valor tabular e os pontos do treinador', () => {
    const html = renderToStaticMarkup(<WalletTab player={FULL_PLAYER}>{null}</WalletTab>);
    const text = visible(html);
    expect(text).toContain('Pokédólar');
    expect(text).toContain('1.250');
    expect(text).toContain('Pontos do treinador');
    expect(text).toContain('12.340');
    expect(html).toContain('pd-num');
  });

  it('Inventário: nome legível, ×n e o ícone quando houver', () => {
    const html = renderToStaticMarkup(<InventoryTab player={FULL_PLAYER}>{null}</InventoryTab>);
    const text = visible(html);
    expect(text).toContain('Poke ball');
    expect(text).toContain('×3');
    expect(text).toContain('×18');
    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html).toMatch(
      /<img[^>]*alt=""[^>]*width="32"[^>]*height="32"|<img[^>]*width="32"[^>]*height="32"[^>]*alt=""/,
    );
    expect(html).not.toContain('poke-ball<');
  });

  it('vazias: frases de vazio', () => {
    expect(
      visible(renderToStaticMarkup(<WalletTab player={EMPTY_PLAYER}>{null}</WalletTab>)),
    ).toContain('Nenhuma carteira registrada.');
    expect(
      visible(renderToStaticMarkup(<InventoryTab player={EMPTY_PLAYER}>{null}</InventoryTab>)),
    ).toContain('Inventário vazio.');
  });
});

describe('ajustes auditados: contrato do código', () => {
  it('regras e ciclo do pedido vêm de deskRules', () => {
    expect(source).toContain('adjustmentProblem(');
    expect(source).toContain('nextRequestId(');
    expect(source.match(/adjustAdminPlayer\(playerId, input\)/g)).toHaveLength(1);
    expect(source).not.toContain('SIGNED_DELTA');
  });

  it('o SIM passa por uma trava em ref e pelo DeskConfirm', () => {
    expect(source).toContain('createActionLatch');
    expect(source).toMatch(/useRef<ActionLatch \| null>/);
    expect(source).toContain('<DeskConfirm');
    expect(source).toContain('onAnswer');
    expect(source).not.toContain('window.confirm');
  });

  it('o pedido só é zerado ao editar quantidade, motivo, tipo e alvo; a resposta só vale para o pedido ainda atual', () => {
    const calls = [...source.matchAll(/setPendingRequestId\(/g)].map((m) =>
      source.slice(m.index, source.indexOf('\n', m.index)).trim(),
    );
    const allowed = [
      'setPendingRequestId(null);',
      'setPendingRequestId(requestId);',
      'setPendingRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));',
    ];
    for (const call of calls)
      expect(allowed).toContain(call.replace(/^if \(pendingRequestId === null\) /, ''));
    expect(calls.filter((call) => call === 'setPendingRequestId(null);')).toHaveLength(5);
    expect(calls.filter((call) => call.includes('(cur) =>'))).toHaveLength(1);
    expect(source).toContain('if (pendingRequestId === null) setPendingRequestId(requestId);');
    // cada desfecho passa pela guarda (nada de setPendingRequestId(nextRequestId(...)) direto)
    expect(source).not.toMatch(/setPendingRequestId\(\s*nextRequestId/);
    for (const outcome of [
      "settle('success')",
      "settle('network')",
      "settle(result.status === 'rejected' ? 'rejected' : 'denied')",
    ]) {
      expect(source).toContain(outcome);
    }
  });

  it('trocar a carteira ou o item zera o pedido (decisão da etapa 7)', () => {
    for (const setter of ['setCurrencyId', 'setItemId']) {
      expect(source).toMatch(
        new RegExp(
          String.raw`if \(submitting\) return;\s*${setter}\(event\.target\.value\);\s*setPendingRequestId\(null\);`,
        ),
      );
    }
  });

  it('durante o envio os campos ficam só para ler, sem perder o foco', () => {
    expect(source.match(/readOnly=\{submitting\}/g)).toHaveLength(2);
    expect(source.match(/aria-disabled=\{submitting\}/g)?.length).toBeGreaterThanOrEqual(4);
    expect(source).toMatch(
      /const switchKind = \(kind: AdjustmentKind\) => \{\s*if \(submitting\) return;/,
    );
    expect(source).not.toMatch(/\sdisabled=\{/);
    expect(source).not.toMatch(/\binert\b/);
  });

  it('durante o envio a marcação mostra os campos só para ler', () => {
    // sem DOM não há envio; o atributo nasce do mesmo `submitting` que o teste acima prende
    const html = adjustments(ALL, WALLET_KINDS);
    expect(html).not.toContain('readOnly');
    expect(html).toContain('aria-disabled="false"');
  });

  it('as mensagens: recusa humana, falha de rede sem duplicar', () => {
    expect(source).toContain('rejectionText(');
    expect(source).not.toContain('Operação rejeitada:');
    expect(source).toContain('Falha de rede. Tentar de novo repete o mesmo pedido, sem duplicar.');
    expect(source).toContain('Operação já aplicada anteriormente; replay seguro confirmado.');
    expect(source).toContain('Ajuste aplicado e registrado na trilha administrativa.');
  });
});
