import {
  SystemsGuideScreen,
  SystemsIndexScreen,
} from '../../console/screens/systems/SystemsGuideScreen';

// Superfície pública e compartilhável dos Sistemas: independe da sessão do treinador. As 4 rotas de sempre viram
// telas do console (o conteúdo mora em `src/console/screens/systems/`).

/** `/sistemas`: SOBRE O BEYOND e os 3 guias. */
export function SystemsPage() {
  return <SystemsIndexScreen />;
}

/** `/sistemas/profissoes`. */
export function ProfessionsPage() {
  return <SystemsGuideScreen guideKey="profissoes" />;
}

/** `/sistemas/progressao`. */
export function ProgressionPage() {
  return <SystemsGuideScreen guideKey="progressao" />;
}

/** `/sistemas/treinamentos`. */
export function TrainingPage() {
  return <SystemsGuideScreen guideKey="treinamentos" />;
}
