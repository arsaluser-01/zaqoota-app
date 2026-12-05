/** Accept the newest result seen so far; never let a delayed result roll the view back. */
export function createOrderQueueRefreshGate() {
  let started = 0;
  let applied = 0;
  return {
    begin() {
      const id = ++started;
      return () => {
        if (id <= applied) return false;
        applied = id;
        return true;
      };
    },
    invalidate() {
      applied = started;
    },
  };
}
