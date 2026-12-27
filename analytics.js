// Tag management, loaded on every page and disclosed in privacy.html /
// for-schools-privacy.html. To disable a provider, empty its ID below.
// ── Inside the iOS / Android app ─────────────────────────────────────────────────────
// This file is in every page's <head>, ahead of the Google tags, so it is where the app
// differs from the website: no Google analytics, and nothing about pricing or paying.
// Apple rejects apps that point people to the web to pay, and restricts third-party
// analytics in apps for children. The website is unaffected.
(function () {
  var cap = window.Capacitor;
  window.KV_IN_APP = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  if (!window.KV_IN_APP) return;

  // Pricing, checkout and gift pages have nothing to show in the app.
  if (/^\/(pricing|checkout|gift)(\.html)?$/.test(location.pathname)) location.replace("/");

  window["ga-disable-G-HZ95TLLKPL"] = true;
  // ga-disable alone would still download Google's tag, which tells Google the app was
  // opened. This policy stops the request; it only narrows the one the server sends.
  var csp = document.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";
  csp.content = "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:";
  document.head.appendChild(csp);

  var style = document.createElement("style");
  style.textContent =
    'a[href*="pricing"], a[href*="checkout.html"], a[href*="gift.html"], ' +
    '[onclick="quizSeePlans()"], #pricingTeaser, #pricingModal, #upgradePricing, ' +
    '#teacherUpgrade, #lockScreen p, #lockScreen h2, .pro-pill, .kv-web-only { display: none !important; } ' +
    // The locked-game screen keeps its padlock, without the "Pro game" wording.
    '#lockScreen::after { content: "Log in to play this game."; font-size: 1.2rem; font-weight: 800; display: block; }';
  document.head.appendChild(style);
})();

(function () {
  if (window.KV_IN_APP) return;
  var GTM_ID = "GTM-5CJQ52WX";         // Google Tag Manager container
  // Google Analytics (G-HZ95TLLKPL) is not loaded here — its standard snippet is inline in
  // every page's <head>, right after this file loads. Google's tag detector reads the raw
  // page HTML and does not execute JavaScript, so a tag injected from here is invisible to
  // it. Loading it here too would call gtag('config', ...) twice and double-count pageviews.
  //
  // Microsoft Clarity was removed: no session recording on a children's site.

  // Shared Google dataLayer + gtag shim (used by Consent Mode, GA, and GTM).
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  // ── Consent Mode default — MUST run before any Google tag (GTM/GA) loads. ──
  // There is no cookie banner. Analytics storage is granted so plain visit counting works;
  // every advertising signal is denied explicitly, because Consent Mode treats any type you
  // DON'T declare as granted, and privacy.html promises no advertising cookies and no ad
  // personalization. Denying them here is what makes that promise true at runtime.
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied"
  });

  // ── Google Tag Manager (head loader; the <noscript> fallback lives after <body>) ──
  if (GTM_ID) {
    (function (w, d, s, l, i) {
      w[l] = w[l] || [];
      w[l].push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
      var f = d.getElementsByTagName(s)[0],
          j = d.createElement(s), dl = l != "dataLayer" ? "&l=" + l : "";
      j.async = true; j.src = "https://www.googletagmanager.com/gtm.js?id=" + i + dl;
      f.parentNode.insertBefore(j, f);
    })(window, document, "script", "dataLayer", GTM_ID);
  }
})();
