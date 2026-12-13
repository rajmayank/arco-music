import { INSTRUMENTS } from './music.js';

const origin = 'https://arco.apps.mayankraj.com';

// The release build provides the ID. A copy of that build must stay silent elsewhere.
export function startAnalytics(browser, id) {
  const { document, location, navigator } = browser;
  if (location.origin !== origin || !['/', '/index.html'].includes(location.pathname)) return;
  if (!/^G-[A-Z0-9]{10}$/.test(id) || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  if (browser['ga-disable-' + id]) return;

  browser.dataLayer ??= [];
  function gtag() {
    browser.dataLayer.push(arguments);
  }

  // Deny storage before loading the tag. No subsequent consent upgrades.
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('set', 'url_passthrough', false);
  gtag('js', new Date());
  gtag('config', id, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    send_page_view: false,
    page_location: origin + '/',
    page_referrer: '',
    page_title: 'Arco',
  });
  gtag('event', 'page_view', { send_to: id });

  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.append(script);

  return function practiceStarted(instrument) {
    if (typeof instrument === 'string' && Object.hasOwn(INSTRUMENTS, instrument)) {
      gtag('event', 'practice_start', { send_to: id, instrument });
    }
  };
}
