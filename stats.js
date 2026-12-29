// Anonymous visit counts and error reports for the pages on skulitom.github.io that load this file.
// stats.html tells visitors what is sent and lets them turn it off. Keep the two in step.
//
// The events go to PostHog's EU cloud in its cookieless mode: PostHog counts visitors with a hash
// that changes every day. Nothing is loaded from PostHog. The address is sent without its query and
// fragment, because pages here keep private things there (Kuznechnoe's invites, Pixelbolt's recipes).
(() => {
  const token = 'phc_nKuTQnLsjqLfZcQ2k5ukQG3iqsp3MCedCaVY5RLWngk7'; // PostHog's public, write-only project token
  const version = document.currentScript?.dataset.version;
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
    $referrer: from ? from.protocol + '//' + from.host + (ownPage ? from.pathname : '') : '$direct',
    $referring_domain: from ? from.host : '$direct',
  };
  const query = new URLSearchParams(location.search);
  for (const name of ['utm_source', 'utm_medium', 'utm_campaign']) if (query.get(name)) arrival[name] = query.get(name);
  // Nestbolt's app says when one of these happens. Only the names here are sent, so nothing about a drawing can be.
  const steps = ['drawing_opened', 'example_opened', 'nest_finished', 'file_downloaded'];
  const fileTypes = ['dxf', 'svg', 'lbrn', 'lbrn2'];

  // Error reports, from the projects whose pages.yml collects errors in window.pageErrors: Nestbolt and Kuznechnoe.
  // An error's message can quote a file's name, so it is never sent: only the kind of error, and where in this site's
  // own scripts it happened. Errors from anywhere else, such as a browser extension, are left out.
  const reported = new Set();
  const report = (type, value, handled, frames = []) => {
    const fingerprint = [page.project, type, value].join(' ');
    // Once a visit is enough: an error in a game's loop comes back 60 times a second.
    if (reported.size > 9 || reported.has(fingerprint)) return;
    reported.add(fingerprint);
    send('$exception', {
      $exception_list: [{ type, value, mechanism: { handled, synthetic: false }, stacktrace: { type: 'raw', frames } }],
      $exception_fingerprint: fingerprint,
      $app_version: version,
    });
  };
  const place = /([^\s@(]*)(?: \(|@|^|\s)https:\/\/skulitom\.github\.io\/([\w./-]+\.(?:js|wasm))(?:\?[^\s:()]*)?:(?:(\d+):(\d+)|wasm-function\[(\d+)\]:0x([\da-f]+))\)?$/;
  const placesIn = stack => stack.split('\n').map(line => place.exec(line)).filter(Boolean).slice(0, 20)
    .map(([, name, filename, line, column, wasmFunction, wasmOffset]) => ({
      platform: 'custom', lang: 'javascript', in_app: true, resolved: false, filename,
      function: wasmFunction && name || '?', // the engine's own names; a script's could be made from anything
      lineno: Number(line ?? wasmFunction),
      colno: column ? Number(column) : parseInt(wasmOffset, 16),
    }));
  const hear = event => {
    try {
      // One of this site's scripts did not load, for example after a new version replaced it.
      const [, missing] = event.target instanceof HTMLScriptElement && /^https:\/\/skulitom\.github\.io\/([\w./-]+\.js)$/.exec(event.target.src) || [];
      if (missing) return report('LoadError', missing, false);
      const error = event.reason ?? event.error;
      const isError = error instanceof Error || error instanceof DOMException;
      // An error in a worker arrives without its object, as "Uncaught TypeError: ...".
      const name = isError ? error.name : error == null && /^(?:Uncaught )?((?:Type|Range|Reference|Syntax|Runtime)?Error):/.exec(event.message)?.[1];
      if (error == null && !name) return; // a browser's notice, such as "ResizeObserver loop limit exceeded"
      if (name === 'AbortError' || name === 'NotAllowedError') return; // cancelled, or refused by the visitor or browser
      let stack = isError ? String(error.stack ?? '') : `at ${event.filename}:${event.lineno}:${event.colno}`;
      // Chrome starts a stack with the message. One that names this site and cannot be cut off hides the places too.
      if (isError && stack.startsWith(String(error))) stack = stack.slice(String(error).length);
      else if (isError && error.message.includes('skulitom.github.io')) stack = '';
      const places = placesIn(stack);
      if (!places.length && (!isError || stack.trim())) return; // not from this site's scripts
      const [at] = places;
      report(/^[A-Za-z]{0,40}Error$/.test(name) ? name : 'Error',
        at ? `${at.filename}:${at.lineno}:${at.colno}` : 'place unknown', false, places.reverse()); // PostHog wants the crash last
    } catch { /* a report never causes an error of its own */ }
  };

  const start = view => {
    const opened = performance.now();
    send('$pageview', view);
    window.countStep = (step, fileType) => {
      if (steps.includes(step)) send(step);
      if (step === 'drawing_unreadable') report('UnreadableDrawing', fileTypes.includes(fileType) ? fileType : 'other', true);
    };
    // Errors so far, then each new one as it happens.
    if (Array.isArray(window.pageErrors)) {
      const early = window.pageErrors;
      window.pageErrors = { push: hear };
      early.forEach(hear);
    }
    addEventListener('pagehide', () => send('$pageleave', {
      $prev_pageview_pathname: page.$pathname,
      $prev_pageview_duration: Math.round((performance.now() - opened) / 1000),
    }), { once: true });
  };
  // Chrome can load a page before anyone asks for it. That is a visit only once it is shown.
  if (document.prerendering) document.addEventListener('prerenderingchange', () => start(arrival), { once: true });
  else start(arrival);
  // Back and Forward can show the page again without running this file. That is a new view, with no new arrival.
  addEventListener('pageshow', event => { if (event.persisted) start({}); });
})();
