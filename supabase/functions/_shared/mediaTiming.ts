/** Staging-only measurements. Never record arguments, paths, tokens or signed URLs. */
export function withMediaTiming(db: any, factory: (database: any) => (request: Request) => Promise<Response>, enabled: boolean) {
  if (!enabled) return factory(db);
  return async (request: Request) => {
    const start = performance.now();
    const samples: { name: string; ms: number }[] = [];
    const measure = async (name: string, work: () => any) => {
      const at = performance.now();
      try { return await work(); } finally { samples.push({ name, ms: performance.now() - at }); }
    };
    const query = (builder: any, name: string): any => new Proxy(builder, {
      get(target, key) {
        if (key === 'then') return (resolve: any, reject: any) => measure(name, () => target).then(resolve, reject);
        const value = Reflect.get(target, key);
        return typeof value === 'function' ? (...args: any[]) => query(value.apply(target, args), name) : value;
      },
    });
    const observed = {
      from: (table: string) => query(db.from(table), ['restaurants', 'menu_items', 'models', 'item_photos'].includes(table) ? `db_${table}` : 'db_lookup'),
      rpc: (name: string, args: any) => measure('admission_rpc', () => db.rpc(name, args)),
      storage: { from: (bucket: string) => ({ createSignedUrls: (...args: any[]) => measure('storage_sign', () => db.storage.from(bucket).createSignedUrls(...args)) }) },
    };
    const response = await factory(observed)(request);
    const total = performance.now() - start;
    const headers = new Headers(response.headers);
    headers.set('Server-Timing', [...samples.map(s => `${s.name};dur=${s.ms.toFixed(2)}`), `edge_total;dur=${total.toFixed(2)}`,
      `edge_other;dur=${Math.max(0, total - samples.reduce((n, s) => n + s.ms, 0)).toFixed(2)}`].join(', '));
    headers.set('Access-Control-Expose-Headers', 'Server-Timing');
    return new Response(response.body, { status: response.status, headers });
  };
}
