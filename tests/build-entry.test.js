import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../vite.config.js';

test('HTML entry and lazy chunk resolve the shared module to the same URL', () => {
  const html = '<head><script type="module" src="/assets/index-example.js"></script></head>';
  const transform = config.plugins.find(plugin => plugin.name === 'app-assets').transformIndexHtml.handler;
  const result = transform(html);
  const output = typeof result === 'string' ? result : result?.html || html;
  const entry = new URL(output.match(/src="([^"]+)"/)[1], 'http://127.0.0.1:18765/index.html');
  const sharedImport = new URL('./index-example.js', 'http://127.0.0.1:18765/assets/Achievements-example.js');
  assert.equal(entry.href, sharedImport.href, 'entry version queries must not create another React module instance');
});
