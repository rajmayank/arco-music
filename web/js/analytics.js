const origin = 'https://arco.apps.mayankraj.com';
const initialized = new WeakSet();

function referringSite(referrer) {
  if (!referrer) return '';
  try {
    const url = new URL(referrer);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin === origin) return '';
    // Exclude credentials, ports, paths, query strings and fragments.
    return url.protocol + '//' + url.hostname + '/';
  } catch {
    return '';
  }
}

// The release build provides the ID. A copy of that build must stay silent elsewhere.
export function startAnalytics(browser, id) {
  const { document, location, navigator } = browser;
  if (location.origin !== origin || !['/', '/index.html'].includes(location.pathname)) return;
  if (!/^G-[A-Z0-9]{10}$/.test(id) || navigator.globalPrivacyControl) return;
  if (browser['ga-disable-' + id]) return;
  if (initialized.has(document)) return;
  initialized.add(document);

  browser.dataLayer ??= [];
  function gtag() {
    browser.dataLayer.push(arguments);
  }

  // Use standard analytics defaults and disable advertising before the tag loads.
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('set', 'url_passthrough', false);
  // The tag can send its initial view during 'js', before 'config' is processed.
  gtag('set', {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // Keep GA cookies scoped to Arco and the current browser session.
    cookie_domain: location.hostname,
    cookie_prefix: 'arco',
    cookie_expires: 0,
    page_location: origin + '/',
    page_referrer: referringSite(document.referrer),
    page_title: 'Arco',
  });
  gtag('js', new Date());
  gtag('config', id, { send_page_view: true });

  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.append(script);
}
