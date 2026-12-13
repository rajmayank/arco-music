import test from 'node:test';
import assert from 'node:assert/strict';
import { startAnalytics } from '../web/js/analytics.js';

const origin = 'https://arco.apps.mayankraj.com';
const id = 'G-1234567890';

function fixture(url = origin) {
  const scripts = [];
  const browser = {
    location: new URL(url),
    navigator: {},
    document: {
      referrer: 'https://example.org/private-link',
      createElement: (name) => ({ name }),
      head: { append: (script) => scripts.push(script) },
    },
  };
  const commands = () => (browser.dataLayer ?? []).map((args) => Array.from(args));
  return { browser, scripts, commands };
}

test('a production build stays silent on copies, previews, alternate paths and local servers', () => {
  for (const url of [
    'http://localhost:5173', 'http://127.0.0.1:4173', 'https://rajmayank.github.io/arco-music/',
    'https://arco.apps.mayankraj.com.example.org/', origin + ':8443/', origin + '/preview/',
    origin.replace('https:', 'http:'),
  ]) {
    const { browser, scripts, commands } = fixture(url);
    assert.equal(startAnalytics(browser, id), undefined);
    assert.deepEqual(scripts, []);
    assert.deepEqual(commands(), []);
  }
});

test('no tag without a release ID, with Global Privacy Control or with the GA opt-out', () => {
  for (const value of [undefined, '', 'G-invalid', id + '&extra=1']) {
    const { browser, scripts } = fixture();
    assert.equal(startAnalytics(browser, value), undefined);
    assert.equal(scripts.length, 0);
  }
  for (const signal of [{ globalPrivacyControl: true }, { ['ga-disable-' + id]: true }]) {
    const { browser, scripts, commands } = fixture();
    Object.assign(browser.navigator, signal);
    Object.assign(browser, signal);
    assert.equal(startAnalytics(browser, id), undefined);
    assert.deepEqual(scripts, []);
    assert.deepEqual(commands(), []);
  }
});

test('legacy DNT still enables a cookieless page view and respects Global Privacy Control', () => {
  const { browser, scripts, commands } = fixture();
  browser.navigator.doNotTrack = '1';
  browser.navigator.globalPrivacyControl = true;
  assert.equal(startAnalytics(browser, id), undefined);
  assert.deepEqual(scripts, []);
  assert.deepEqual(commands(), []);

  browser.navigator.globalPrivacyControl = false;
  startAnalytics(browser, id);
  assert.equal(scripts.length, 1);
  assert.equal(commands()[0][2].analytics_storage, 'denied');
  assert.equal(commands().find(([cmd]) => cmd === 'config')[2].send_page_view, true);
});

test('repeated initialization uses one tag and one automatic page view per document', () => {
  const { browser, scripts, commands } = fixture(origin + '/?key=private-token#private-note');
  const practice = startAnalytics(browser, id);
  assert.equal(typeof practice, 'function');
  browser.location.hash = '#tuner';
  assert.equal(startAnalytics(browser, id), practice);
  const messages = commands();
  assert.deepEqual(messages[0], ['consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  }]);
  assert.deepEqual(messages.filter(([cmd]) => cmd === 'config'), [['config', id, {
    allow_google_signals: false, allow_ad_personalization_signals: false, send_page_view: true,
    page_location: origin + '/', page_referrer: '', page_title: 'Arco',
  }]]);
  assert.deepEqual(messages.filter(([cmd]) => cmd === 'event'), []);
  assert.doesNotMatch(JSON.stringify(messages), /private|granted|user_id|client_id/);
  assert.deepEqual(scripts, [{
    name: 'script', async: true, referrerPolicy: 'no-referrer',
    src: 'https://www.googletagmanager.com/gtag/js?id=' + id,
  }]);
});

test('practice sends only a known instrument even when the external tag never loads', () => {
  const { browser, commands } = fixture(origin + '/index.html');
  const practice = startAnalytics(browser, id);
  for (const name of ['violin', 'viola', 'cello']) practice(name, { midi: 62, accuracy: 98 });
  for (const unknown of ['D4', '__proto__', 'violin?midi=62', ['cello'], null, { midi: 62 }]) practice(unknown);
  assert.deepEqual(commands().filter(([cmd]) => cmd === 'event'), [
    ...['violin', 'viola', 'cello'].map((instrument) => ['event', 'practice_start', { send_to: id, instrument }]),
  ]);
});
