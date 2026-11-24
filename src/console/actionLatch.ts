/**
 * Trava de uma ação que fala com o servidor (mover, trazer, enviar, desfazer): A, clique e Enter podem chegar no
 * mesmo tick, antes de o estado "salvando" do React existir — só o primeiro entra; os outros esperam o `leave`.
 * Fica num ref (não no estado), para valer já no mesmo tick.
 */
export type ActionLatch = {
  readonly busy: boolean;
  /** true se a ação pode começar agora (e a trava fecha); false se outra já está em andamento. */
  enter(): boolean;
  leave(): void;
};

export function createActionLatch(): ActionLatch {
  let busy = false;
  return {
    get busy() {
      return busy;
    },
    enter() {
      if (busy) return false;
      busy = true;
      return true;
    },
    leave() {
      busy = false;
    },
  };
}
