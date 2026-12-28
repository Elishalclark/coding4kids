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

  // Pricing and gift pages have nothing to show in the app. The only way to pay here is
  // Apple's in-app purchase, so checkout goes to that screen (upgrade.html), which says
  // there is nothing to buy while everything is free.
  if (/^\/(pricing|gift)(\.html)?$/.test(location.pathname)) location.replace("/");
  if (/^\/checkout(\.html)?$/.test(location.pathname)) location.replace("/upgrade.html");

  window["ga-disable-G-HZ95TLLKPL"] = true;
  // ga-disable alone would still download Google's tag, which tells Google the app was
  // opened. This policy stops the request; it only narrows the one the server sends.
  var csp = document.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";
  csp.content = "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:";
  document.head.appendChild(csp);

  // ── Parental gate ──────────────────────────────────────────────────────────────
  // Apple's Kids Category: anything that leaves the app (web links, email, sharing) has
  // to be passed by a grown-up first. The sum changes every time and is written in words.
  var WORDS = ["three", "four", "five", "six", "seven", "eight", "nine"];
  function askGrownUp(onPass) {
    if (document.getElementById("kvGate")) return;
    var a = 3 + Math.floor(Math.random() * 7), b = 6 + Math.floor(Math.random() * 4);
    var box = document.createElement("div");
    box.id = "kvGate";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;padding:24px;";
    box.innerHTML =
      '<form style="background:#0e131d;border:1px solid #177cba;border-radius:18px;padding:24px;max-width:340px;width:100%;text-align:center;color:#fff;">' +
      '<h2 style="margin:0 0 8px;font-size:1.25rem;">Ask a grown-up</h2>' +
      '<p style="margin:0 0 14px;color:#b0bdcc;">This leaves KidVibers. Grown-ups: what is ' + WORDS[a - 3] + ' times ' + WORDS[b - 3] + '?</p>' +
      '<input inputmode="numeric" autocomplete="off" aria-label="Answer" style="width:120px;font-size:1.4rem;text-align:center;padding:8px;border-radius:10px;border:1px solid #177cba;background:#000000;color:#fff;" />' +
      '<div style="display:flex;gap:10px;margin-top:16px;">' +
      '<button type="button" style="flex:1;padding:12px;border-radius:50px;border:1px solid #e3bb45;background:none;color:#fff;font-weight:800;">Cancel</button>' +
      '<button type="submit" style="flex:1;padding:12px;border-radius:50px;border:0;background:#177cba;color:#fff;font-weight:800;">Continue</button></div></form>';
    box.querySelector('button[type="button"]').onclick = function () { box.remove(); };
    box.querySelector("form").onsubmit = function (e) {
      e.preventDefault();
      var right = Number(box.querySelector("input").value) === a * b;
      box.remove();
      if (right) onPass();
    };
    document.body.appendChild(box);
  }
  function leavesApp(url) {
    try {
      var u = new URL(url, location.href);
      if (u.protocol === "mailto:" || u.protocol === "tel:" || u.protocol === "sms:") return true;
      return /^https?:$/.test(u.protocol) && u.origin !== location.origin && !/(^|\.)kidvibers\.com$/.test(u.hostname);
    } catch (e) { return false; }
  }
  var openWindow = window.open.bind(window);
  function go(url) {
    var plugin = cap.Plugins && cap.Plugins.Browser;
    if (plugin && /^https?:/i.test(url)) plugin.open({ url: url }).catch(function () {});
    else location.href = url;
  }
  // On window, so it runs before any handler on the page.
  window.addEventListener("click", function (e) {
    var link = e.target.closest && e.target.closest("a[href]");
    if (!link || !leavesApp(link.href)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    askGrownUp(function () { go(link.href); });
  }, true);
  window.open = function (url, target, features) {
    if (!url || !leavesApp(url)) return openWindow(url, target, features);
    askGrownUp(function () { go(new URL(url, location.href).href); });
    return null;
  };
  if (navigator.share) {
    var share = navigator.share.bind(navigator);
    navigator.share = function (data) {
      return new Promise(function (resolve, reject) {
        askGrownUp(function () { share(data).then(resolve, reject); });
      });
    };
  }

  // The app doesn't collect a child's email address.
  document.addEventListener("DOMContentLoaded", function () {
    var kidEmail = document.getElementById("suKidEmail");
    if (kidEmail) kidEmail.remove();
    // Nothing is for sale, so the arcade doesn't call any game a paid one.
    var proGames = document.querySelector(".pro-heading");
    if (proGames) proGames.textContent = "✨ More Games";
  });

  var style = document.createElement("style");
  style.textContent =
    'a[href*="pricing"], a[href*="checkout.html"], a[href*="gift.html"], ' +
    '[onclick="quizSeePlans()"], #pricingTeaser, #pricingModal, #upgradePricing, ' +
    '#teacherUpgrade, #lockScreen p, #lockScreen h2, .pro-pill, .pro-badge, .kv-web-only { display: none !important; } ' +
    // The locked-game screen keeps its padlock, without the "Pro game" wording.
    '#lockScreen::after { content: "Log in to play this game."; font-size: 1.2rem; font-weight: 800; display: block; } ' +
    // The app sends nothing to other companies, so their images are not requested
    // (MainViewController.swift) and the system's rounded font stands in for Google Fonts.
    'img[src*="api.qrserver.com"], img[src*="api.dicebear.com"] { display: none !important; } ' +
    'body, button, input, select, textarea, h1, h2, h3, h4 { font-family: ui-rounded, -apple-system, sans-serif !important; } ' +
    // iOS zooms the whole page into a field with smaller text than this, and leaves it zoomed.
    'input, select, textarea { font-size: 16px !important; }';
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
