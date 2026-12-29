// Anonymous visit counts for the pages on skulitom.github.io that load this file.
// stats.html tells visitors what is sent and lets them turn it off. Keep the two in step.
//
// The events go to PostHog's EU cloud in its cookieless mode: PostHog counts visitors with a hash
// that changes every day. Nothing is loaded from PostHog. The address is sent without its query and
// fragment, because pages here keep private things there (Kuznechnoe's invites, Pixelbolt's recipes).
(() => {
  const token = 'phc_nKuTQnLsjqLfZcQ2k5ukQG3iqsp3MCedCaVY5RLWngk7'; // PostHog's public, write-only project token
  const nav = navigator;
  const off = () => { try { return localStorage.getItem('stats') === 'off'; } catch { return false; } };
  if (location.hostname !== 'skulitom.github.io' || nav.webdriver || nav.globalPrivacyControl || nav.doNotTrack === '1' || off()) return;

  const ua = nav.userAgent;
  if (/bot|crawl|spider|lighthouse/i.test(ua)) return; // PostHog cannot filter bots in cookieless mode
  const first = pairs => (pairs.find(([, pattern]) => pattern.test(ua)) || ['Other'])[0];
  const from = (() => { try { return new URL(document.referrer); } catch { return null; } })();
  const ownPage = from && from.origin === location.origin;
  const page = {
    distinct_id: '$posthog_cookieless',
    $cookieless_mode: true,
    $device_id: null,
    $process_person_profile: false,
    $lib: 'skulitom-stats',
    $host: location.host,
    $pathname: location.pathname,
    $current_url: location.origin + location.pathname,
    $raw_user_agent: ua,
    $browser: first([['Microsoft Edge', /Edg/], ['Opera', /OPR/], ['Samsung Internet', /SamsungBrowser/],
      ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]]),
    $os: first([['iOS', /iPhone|iPad/], ['Android', /Android/], ['Windows', /Windows/], ['Mac OS X', /Mac OS X/], ['Linux', /Linux|CrOS/]]),
    $device_type: /iPad|Tablet|Android(?!.*Mobi)/.test(ua) ? 'Tablet' : /Mobi/.test(ua) ? 'Mobile' : 'Desktop',
    $browser_language: nav.language,
    $timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    // The first folder names the project: Nestbolt, Kuznechnoe. The portfolio has none.
    project: location.pathname.split('/').length > 2 ? location.pathname.split('/')[1] : 'portfolio',
  };
  const send = (event, more) => {
    if (off()) return; // turned off since this page opened
    fetch('https://eu.i.posthog.com/i/v0/e/', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'text/plain' }, // plain text needs no CORS preflight
      body: JSON.stringify({ api_key: token, event, timestamp: new Date().toISOString(), properties: { ...page, ...more } }),
    }).catch(() => { });
  };

  const arrival = {
    title: document.title,
    $referrer: from ? from.protocol + '//' + from.host + (ownPage ? from.pathname : '') : '$direct',
    $referring_domain: from ? from.host : '$direct',
  };
  const query = new URLSearchParams(location.search);
  for (const name of ['utm_source', 'utm_medium', 'utm_campaign']) if (query.get(name)) arrival[name] = query.get(name);
  // Nestbolt's app says when one of these happens. Only the names here are sent, so nothing about a drawing can be.
  const steps = ['drawing_opened', 'example_opened', 'nest_finished', 'file_downloaded'];
  const start = view => {
    const opened = performance.now();
    send('$pageview', view);
    window.countStep = step => { if (steps.includes(step)) send(step); };
    addEventListener('pagehide', () => send('$pageleave', {
      $prev_pageview_pathname: page.$pathname,
      $prev_pageview_duration: Math.round((performance.now() - opened) / 1000),
    }), { once: true });
  };
  // Chrome can load a page before anyone asks for it. That is a visit only once it is shown.
  if (document.prerendering) document.addEventListener('prerenderingchange', () => start(arrival), { once: true });
  else start(arrival);
  // Back and Forward can show the page again without running this file. That is a new view, with no new arrival.
  addEventListener('pageshow', event => { if (event.persisted) start({ title: document.title }); });
})();
