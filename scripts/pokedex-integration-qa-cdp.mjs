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

async function runCase(name, url, expression, errorExpression = 'null', viewport = { width: 1440, height: 1000 }, options = {}) {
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
    if (options.script) await client.send('Page.addScriptToEvaluateOnNewDocument', { source: options.script });
    await client.send('Page.navigate', { url });
    const expectedUrl = options.expectedUrl ?? url;
    await waitFor(client, 'location.href === ' + JSON.stringify(expectedUrl) + ' && document.readyState === "complete"', name + ' document');
    await waitFor(client, expression, name, errorExpression);
    if (options.reload) {
      const previousDocument = await runtimeValue(client, 'window.__qaDocumentId');
      await client.send('Page.reload', { ignoreCache: true });
      await waitFor(client, 'window.__qaDocumentId && window.__qaDocumentId !== ' + JSON.stringify(previousDocument)
        + ' && location.href === ' + JSON.stringify(expectedUrl) + ' && document.readyState === "complete"', name + ' reload');
      await waitFor(client, options.reload, name + ' authenticated after reload', errorExpression);
    }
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


const ownId = '66666666-6666-4666-8666-666666666666';
const otherId = '88888888-8888-4888-8888-888888888888';
const fakeTicket = 'A'.repeat(43);

// Installed only in disposable Chrome targets on the loopback preview. No production
// mock, credentials or actual backend mutations. Exercise the real frontend API parser.
function portalFixture(origin) {
  const nativeFetch = window.fetch.bind(window);
  const key = 'pokedex-qa-auth';
  const ownId = '66666666-6666-4666-8666-666666666666';
  const formId = '77777777-7777-4777-8777-777777777777';
  const teamMember = {
    pokemonInstanceId: ownId, formId, formSlug: 'charmander', speciesSlug: 'charmander',
    displayName: 'Charmander', nationalDex: 4, typeNames: ['Fire'],
    level: 12, currentHp: 31, shiny: false, slotNo: 1,
  };
  const profile = {
    playerId: '11111111-1111-4111-8111-111111111111', playerStatus: 'ACTIVE',
    trainerName: 'Treinador QA', originRegionId: '22222222-2222-4222-8222-222222222222',
    originRegionName: 'Kanto', locale: 'pt-BR', trainerLevel: 7, progressionPoints: '1234',
    onboardingState: 'COMPLETE', contentReleaseId: '33333333-3333-4333-8333-333333333333',
    rulesetId: '44444444-4444-4444-8444-444444444444', starterPokemonInstanceId: ownId,
    team: [teamMember],
  };
  const pokemon = {
    ...teamMember, nickname: 'Brasa QA', xp: '12', xpToNextLevel: 100,
    maxHp: 40, natureDisplayName: null, abilityDisplayName: null,
    ivs: { hp: 15, attack: 15, defense: 15, spAttack: 15, spDefense: 15, speed: 15 },
    gender: 'M', placementKind: 'TEAM', boxNo: null, conditions: [], moves: [],
  };
  const response = (body, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json' },
  });
  window.__qaDocumentId = crypto.randomUUID();
  window.__qaPortalCalls = [];
  window.fetch = async (input, init) => {
    const requestUrl = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    if (location.origin !== origin || requestUrl.origin !== origin || !requestUrl.pathname.startsWith('/api/hub/')) {
      return nativeFetch(input, init);
    }
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const path = requestUrl.pathname;
    window.__qaPortalCalls.push(method + ' ' + path);
    if (path === '/api/hub/auth/exchange' && method === 'POST') {
      const ticket = JSON.parse(init?.body ?? '{}').ticket;
      if (ticket !== 'A'.repeat(43)) {
        sessionStorage.removeItem(key);
        return response({ error: 'UNAUTHENTICATED' }, 401);
      }
      sessionStorage.setItem(key, '1');
      return response({ profile, sessionExpiresAt: new Date(Date.now() + 3600000).toISOString() });
    }
    if (method !== 'GET' || sessionStorage.getItem(key) !== '1') return response({ error: 'UNAUTHENTICATED' }, 401);
    if (path === '/api/hub/player/self') return response({ profile });
    if (path === '/api/hub/player/pokemon') return response({ pokemon: [pokemon] });
    if (path === '/api/hub/player/move-choices') return response({ choices: [] });
    return response({ error: 'FORBIDDEN' }, 403);
  };
}

function localPortalScript() {
  const origin = new URL(baseUrl);
  if (origin.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(origin.hostname)) {
    throw new Error('QA session fixture requires a loopback HTTP preview');
  }
  return '(' + portalFixture.toString() + ')(' + JSON.stringify(origin.origin) + ');';
}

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
  // Real frontend session flow with isolated API fixture, not the showcase.
  const script = localPortalScript();
  const ownUrl = baseUrl + '/pokemon/' + ownId;
  const unknownUrl = baseUrl + '/pokemon/' + otherId;
  const ticketReady = 'window.__qaPortalCalls?.includes("POST /api/hub/auth/exchange")';
  const ownedReady = textIncludes('Brasa QA') + ' && !' + textIncludes('REGISTRO INDISPONÍVEL')
    + ' && window.__qaPortalCalls?.includes("GET /api/hub/player/pokemon")';
  results.push(await runCase('ticket-own-record-reload', ownUrl + '#hub_ticket=' + fakeTicket,
    ownedReady + ' && ' + ticketReady, 'null', { width: 390, height: 844 },
    { script, expectedUrl: ownUrl, reload: ownedReady + ' && window.__qaPortalCalls?.includes("GET /api/hub/player/self")' }));
  results.push(await runCase('ticket-invalid', ownUrl + '#hub_ticket=' + 'B'.repeat(43),
    textIncludes('SEM SESSÃO') + ' && !' + textIncludes('Brasa QA') + ' && ' + ticketReady,
    'null', { width: 390, height: 844 }, { script, expectedUrl: ownUrl }));
  results.push(await runCase('ticket-other-record', unknownUrl + '#hub_ticket=' + fakeTicket,
    textIncludes('NADA ACHADO') + ' && !' + textIncludes('Brasa QA') + ' && ' + ticketReady,
    'null', { width: 1440, height: 1000 }, { script, expectedUrl: unknownUrl }));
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
