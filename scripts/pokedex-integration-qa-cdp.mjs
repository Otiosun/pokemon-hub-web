import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const cdpEndpoint = process.env.CDP_ENDPOINT ?? 'http://127.0.0.1:9223';
const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:4174').replace(/\/$/, '');
const devUrl = (process.env.DEV_URL ?? 'http://127.0.0.1:4173').replace(/\/$/, '');
const outputDir = process.env.OUTPUT_DIR ?? '/tmp/pokedex-qa';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function messageText(data) {
  if (typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('utf8');
  return String(data);
}

async function connectWebSocket(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`CDP WebSocket timeout: ${url}`)), 10_000);
    socket.addEventListener('open', () => {
      clearTimeout(timeout);
      resolve();
    }, { once: true });
    socket.addEventListener('error', () => {
      clearTimeout(timeout);
      reject(new Error(`CDP WebSocket failed: ${url}`));
    }, { once: true });
  });
  return socket;
}

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(messageText(event.data));
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
      else pending.resolve(message.result ?? {});
    });
    socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) {
        pending.reject(new Error(`CDP WebSocket closed during ${pending.method}`));
      }
      this.pending.clear();
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.socket.close();
  }
}

async function runtimeValue(client, expression) {
  const response = await client.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.text ?? 'Runtime.evaluate exception');
  }
  return response.result?.value;
}


async function waitFor(client, expression, label, errorExpression = 'null', timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    let result;
    try {
      result = await runtimeValue(client, `({ ready: Boolean(${expression}), error: ${errorExpression} })`);
    } catch {
      // A navigation may briefly destroy the execution context.
    }
    if (result?.error) throw new Error(`${label}: ${result.error}`);
    if (result?.ready) return;
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function capture(client, name) {
  const dom = await runtimeValue(client, 'document.documentElement.outerHTML');
  await writeFile(join(outputDir, name + '.html'), dom, 'utf8');
  const screenshot = await client.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(outputDir, name + '.png'), Buffer.from(screenshot.data, 'base64'));
}

async function runCase(name, url, expression, errorExpression = 'null', viewport = { width: 1440, height: 1000 }, before = null) {
  const response = await fetch(cdpEndpoint + '/json/new?about:blank', { method: 'PUT' });
  if (!response.ok) throw new Error('Could not create CDP target: ' + response.status);
  const target = await response.json();
  const socket = await connectWebSocket(target.webSocketDebuggerUrl);
  const client = new CdpClient(socket);
  const events = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(messageText(event.data));
    if (['Runtime.exceptionThrown', 'Log.entryAdded', 'Network.loadingFailed'].includes(message.method)) {
      events.push(message);
    }
  });
  try {
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Log.enable');
    await client.send('Network.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      ...viewport, deviceScaleFactor: 1, mobile: viewport.width < 500,
    });
    // Each target has its own sessionStorage. No actual trainer credentials or backend writes.
    await client.send('Page.navigate', { url });
    await waitFor(client, 'location.href === ' + JSON.stringify(url) + ' && document.readyState === "complete"', name + ' document');
    if (before) await before(client);
    await waitFor(client, expression, name, errorExpression);
    console.log('PASS ' + name);
    return true;
  } catch (error) {
    console.error('FAIL ' + name, error);
    return false;
  } finally {
    try {
      await capture(client, name);
    } catch (error) {
      console.error('CAPTURE_FAILED ' + name, error);
    }
    await writeFile(join(outputDir, name + '.events.json'), JSON.stringify(events, null, 2), 'utf8');
    client.close();
    await fetch(cdpEndpoint + '/json/close/' + target.id).catch(() => undefined);
  }
}

const textIncludes = (marker) => 'document.body?.textContent?.includes(' + JSON.stringify(marker) + ')';

async function main() {
  await mkdir(outputDir, { recursive: true });
  const results = [];
  // Unauthenticated direct access must not resurrect the retired Brasa fixture.
  results.push(await runCase('owned-anonymous', baseUrl + '/pokemon/pkm-charmander-a1',
    textIncludes('REGISTRO INDISPONÍVEL') + ' && ' + textIncludes('SEM SESSÃO') + ' && !' + textIncludes('Brasa')));
  // The existing explicit showcase has a deterministic Charizard record, not the retired Brasa fixture.
  const showcaseUrl = baseUrl + '/pokemon/00000000-0000-4000-8000-000000001006?showcase=advanced';
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    results.push(await runCase('owned-showcase-' + viewport.width, showcaseUrl,
      textIncludes('Charizard') + ' && !' + textIncludes('REGISTRO INDISPONÍVEL'), 'null', viewport));
  }
  // Real wall-clock polling rather than virtual-time DOM dumps. Keep all original UAT assertions.
  results.push(await runCase('trainer-card-native', devUrl + '/scripts/trainer-card-visual-uat.html',
    'document.documentElement.dataset.uatReady === "true" && document.documentElement.dataset.uatBadges === "8" && document.documentElement.dataset.uatFresh === "true" && document.querySelector("#card")?.naturalWidth === 1448 && document.querySelector("#card")?.naturalHeight === 1086',
    'document.documentElement.dataset.uatError || null', { width: 1536, height: 1250 }));
  for (const [width, height] of [[360, 800], [390, 844]]) {
    results.push(await runCase('trainer-card-mobile-' + width, devUrl + '/scripts/trainer-card-mobile-viewport-uat.html?width=' + width + '&height=' + height,
      'document.documentElement.dataset.viewportReady === "true" && document.documentElement.dataset.viewportFresh === "true" && document.documentElement.dataset.viewportChild === ' + JSON.stringify(width + 'x' + height),
      'document.documentElement.dataset.viewportError || null', { width: 900, height: 1000 }));
  }
  console.log('QA_SUMMARY ' + results.filter(Boolean).length + '/' + results.length);
  if (!results.every(Boolean)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
