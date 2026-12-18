'use strict';
const { assertProvider } = require('./MediaProvider');
const { MockProvider } = require('./MockProvider');

/**
 * Sağlayıcı kayıt noktası. Yeni kaynak eklemek için:
 *   1) src/providers/BenimProvider.js içinde MediaProvider'ı uygula
 *   2) aşağıya kaydet:  benim: () => new BenimProvider(process.env)
 *   3) .env içinde MEDIA_PROVIDER=benim
 */
const registry = {
  mock: () => new MockProvider(),
};

function createProvider(name = process.env.MEDIA_PROVIDER || 'mock') {
  const make = registry[name];
  if (!make) throw new Error('Bilinmeyen MEDIA_PROVIDER: ' + name + ' (kayıtlı: ' + Object.keys(registry).join(', ') + ')');
  const p = make();
  p.name = p.name || name;
  return assertProvider(p, name);
}

module.exports = { createProvider, registry };
