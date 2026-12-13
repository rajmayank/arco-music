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

test('legacy DNT alone does not disable analytics, but Global Privacy Control does', () => {
  const { browser, scripts, commands } = fixture();
  browser.navigator.doNotTrack = '1';
  browser.navigator.globalPrivacyControl = true;
  startAnalytics(browser, id);
  assert.deepEqual(scripts, []);
  assert.deepEqual(commands(), []);

  browser.navigator.globalPrivacyControl = false;
  startAnalytics(browser, id);
  assert.equal(scripts.length, 1);
  assert.equal(commands().find(([cmd]) => cmd === 'config')[2].send_page_view, true);
});

test('one page view per production document with advertising off and no practice hook', () => {
  const { browser, scripts, commands } = fixture(origin + '/?key=private-token#private-note');
  assert.equal(startAnalytics(browser, id), undefined);
  browser.location.hash = '#tuner';
  startAnalytics(browser, id);
  const messages = commands();
  assert.deepEqual(messages[0], ['consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  }]);
  assert.deepEqual(messages.slice(1, 3), [
    ['set', 'ads_data_redaction', true],
    ['set', 'url_passthrough', false],
  ]);
  // These fields must be set before the tag can send its first request.
  assert.deepEqual(messages[3], ['set', {
    allow_google_signals: false, allow_ad_personalization_signals: false,
    cookie_domain: browser.location.hostname, cookie_prefix: 'arco', cookie_expires: 0,
    page_location: origin + '/', page_referrer: 'https://example.org/',
    page_title: 'Arco',
  }]);
  assert.equal(messages[4][0], 'js');
  assert.deepEqual(messages.slice(5), [['config', id, { send_page_view: true }]]);
  assert.doesNotMatch(JSON.stringify(messages), /private|user_id|client_id|instrument|practice_start/);
  assert.deepEqual(scripts, [{
    name: 'script', async: true, referrerPolicy: 'no-referrer',
    src: 'https://www.googletagmanager.com/gtag/js?id=' + id,
  }]);
});

test('referrals include only external HTTP(S) sites and never source URLs or tokens', () => {
  for (const [referrer, expected] of [
    ['https://example.com:9443/user?token=secret#fragment', 'https://example.com/'],
    ['http://user:pass@news.example.org/story', 'http://news.example.org/'],
    ['https://github.com/rajmayank/arco-music', 'https://github.com/'],
    [origin + '/index.html#tuner', ''],
    ['', ''], ['invalid', ''], ['file:///private', ''], ['android-app://example.org', ''],
  ]) {
    const { browser, commands } = fixture(origin + '/index.html');
    browser.document.referrer = referrer;
    startAnalytics(browser, id);
    const config = commands().find(([cmd, value]) => cmd === 'set' && typeof value === 'object')[1];
    assert.equal(config.page_referrer, expected);
    assert.equal(config.page_location, origin + '/');
  }
});
