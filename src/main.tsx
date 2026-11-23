import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { safeStorage } from './console/consolePrefs';
import { isTitlePending, readTitleSeen, setTitlePending, TITLE_ART, TITLE_ART_SRCSET } from './console/titleBoot';
import { shouldShowTitle } from './console/titleGate';
import { BeyondMusicPlayer } from './features/music/BeyondMusicPlayer';
import { ChampionStoreCanonicalDisplaySync } from './features/store/ChampionStoreCanonicalDisplaySync';
import { ChampionStoreCartBridge } from './features/store/ChampionStoreCartBridge';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles.css';
import './form-control-reset.css';
import './pokedex-qa-fixes.css';
import './features/asset-lab/generations-viewer.css';
import './features/pokedex/pokedex-index-discovery.css';
import './features/pokedex/pokemon-asset-integration.css';
import './features/pokedex/pokedex-progress-readout.css';
import './features/pokedex/pokedex-species-review-polish.css';
import './features/collection/owned-pokemon-context-filter.css';
import './features/collection/owned-pokemon-collection-dex-scale.css';
import './features/collection/owned-pokemon-detail-review-polish.css';
import './features/store/champion-store-cart-layer.css';

// Tela-título: decidida antes do React montar, porque o hook de sessão limpa o #hub_ticket
// e o App troca "/" por "/jornada" logo depois. Admin, rotas fundas e links com ticket vão direto.
setTitlePending(
  shouldShowTitle({
    pathname: window.location.pathname,
    hash: window.location.hash,
    alreadySeen: readTitleSeen(safeStorage('session')),
  }),
);

// A arte do título só é pré-carregada quando o título vai mesmo aparecer.
if (isTitlePending()) {
  const preload = document.createElement('link');
  preload.rel = 'preload';
  preload.as = 'image';
  preload.href = TITLE_ART;
  preload.setAttribute('imagesrcset', TITLE_ART_SRCSET);
  preload.setAttribute('fetchpriority', 'high');
  document.head.append(preload);
}

const root = document.getElementById('root');

if (!root) {
  throw new Error('Root element #root was not found.');
}

createRoot(root).render(
  <StrictMode>
    <App />
    <BeyondMusicPlayer />
    <ChampionStoreCanonicalDisplaySync />
    <ChampionStoreCartBridge />
  </StrictMode>,
);
