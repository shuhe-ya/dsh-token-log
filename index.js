import { Config, normalizeConfig, profileDirectory } from './src/config.js';
import { observeStream, sessionMetadata } from './src/collector.js';
import { EventHub, registerRoutes } from './src/http.js';
import { TokenLedger } from './src/ledger.js';

export { Config };
export const name = 'local-token-log';
export const inject = ['connection', 'llm'];

export async function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig);
  let hub;
  const profile = ctx.get('profileContext')?.name;
  const ledger = new TokenLedger({ ...config, directory: profileDirectory(config.directory, profile), onChange: () => hub?.changed() });
  let registered = false;
  try {
    await ledger.open();
    ctx.effect(() => () => ledger.close());
    registered = true;
    hub = new EventHub(() => ledger.health());
    ctx.effect(() => () => hub.close());
    registerRoutes(ctx, ledger, hub);

    // global crosses this Host's isolated LLM scopes, not processes or remote providers.
    ctx.on('llm/stream', (options, next) => observeStream(options, next, {
      record: record => ledger.enqueue(record),
      metadata: request => sessionMetadata(ctx, request),
    }), { global: true, prepend: true });
  } catch (error) {
    if (!registered) await ledger.close().catch(() => {});
    throw error;
  }
}
