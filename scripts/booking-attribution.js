(function () {
  'use strict';

  var NAVER_PLACE_ID = '2041312316';
  var NAVER_BIZ_ID = '1663159';
  var ATTR_KEYS = {
    first: 'bareunjari_first_touch_path',
    assist: 'bareunjari_assist_path',
    last: 'bareunjari_last_touch_path'
  };

  var HOME_ROUTE_KEY = 'bareunjari_home_booking_route';
  // These links, and the menu's price link, promise the booking guide itself, so they always open /booking/.
  var HOME_GUIDE_CTAS = ['about_label_booking', 'home_contact_booking'];

  function sessionGet(key) {
    try {
      return window.sessionStorage.getItem(key) || '';
    } catch (e) {
      return '';
    }
  }

  function sessionSet(key, value) {
    if (!value) return;
    try {
      window.sessionStorage.setItem(key, value);
    } catch (e) {
      // Analytics attribution must never block the booking flow.
    }
  }

  function sessionRemove(key) {
    try {
      window.sessionStorage.removeItem(key);
    } catch (e) {
      // Analytics attribution must never block the booking flow.
    }
  }

  function localPath(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    if (raw.charAt(0) === '/') return raw.split(/[?#]/)[0] || '/';
    try {
      var url = new URL(raw, window.location.origin);
      if (url.origin === window.location.origin) return url.pathname || '/';
    } catch (e) {
      return '';
    }
    return '';
  }

  function isExcludedAttributionValue(value) {
    var path = localPath(value);
    return !!path && /^\/admin(?:[-\/.]|$)/.test(path);
  }

  function cleanAttributionValue(value) {
    return isExcludedAttributionValue(value) ? '' : String(value || '').trim();
  }

  function attributionSessionGet(key) {
    var value = sessionGet(key);
    if (isExcludedAttributionValue(value)) {
      sessionRemove(key);
      return '';
    }
    return value;
  }

  function isDebugMode() {
    try {
      var query = new URLSearchParams(window.location.search || '');
      return query.get('ga_debug') === '1' || query.get('debug_mode') === '1';
    } catch (e) {
      return false;
    }
  }

  function initAttribution(path) {
    if (isExcludedAttributionValue(path)) return;

    var firstTouch = attributionSessionGet(ATTR_KEYS.first);
    if (!firstTouch) {
      sessionSet(ATTR_KEYS.first, path);
      return;
    }

    if (path.indexOf('/booking') !== 0 && path !== firstTouch) {
      sessionSet(ATTR_KEYS.assist, path);
    }
  }

  function attributionParams(fallbackLastTouch, queryTouch) {
    queryTouch = queryTouch || {};
    var fallback = cleanAttributionValue(fallbackLastTouch);
    return {
      first_touch_path: attributionSessionGet(ATTR_KEYS.first) || cleanAttributionValue(queryTouch.first) || fallback || '',
      assist_path: attributionSessionGet(ATTR_KEYS.assist) || cleanAttributionValue(queryTouch.assist) || '',
      last_touch_path: attributionSessionGet(ATTR_KEYS.last) || cleanAttributionValue(queryTouch.last) || fallback || ''
    };
  }

  function interviewAuthParams() {
    return {
      interview_login_status: sessionGet('bareunjari_interview_login_status') || 'unknown',
      interview_auth_provider: sessionGet('bareunjari_interview_auth_provider') || sessionGet('bareunjari_interview_selected_provider') || 'unknown',
      interview_completed_count: Number(sessionGet('bareunjari_interview_completed_count') || 0),
      interview_resume_seen: sessionGet('bareunjari_interview_resume_seen') === '1'
    };
  }

  function inferPurpose() {
    var path = window.location.pathname || '/';
    var body = document.body;
    var pageId = body && body.getAttribute('data-page-id');
    if (pageId === 'study' || /(^|\/)study(\/|\.|$)/.test(path)) return 'study_group';
    if (pageId === 'interview' || pageId === 'ai_ready_check' || /(^|\/)interview(\/|\.|$)/.test(path) || /ai-interview/.test(path) || /ai-ready-check/.test(path)) return 'interview';
    if (pageId === 'meeting' || /(^|\/)meeting(\/|\.|$)/.test(path)) return 'meeting_work';
    if (pageId === 'private' || /(^|\/)private(\/|\.|$)/.test(path)) return 'private_time';

    var category = document.querySelector('meta[property="article:section"]');
    var value = category ? category.getAttribute('content') || '' : '';
    if (/스터디|소모임/.test(value)) return 'study_group';
    if (/면접/.test(value)) return 'interview';
    if (/미팅|업무|상담/.test(value)) return 'meeting_work';
    if (/프라이빗/.test(value)) return 'private_time';
    return 'unspecified';
  }

  function inferPurposeFromLink(link) {
    var explicit = (link.getAttribute('data-booking-purpose') || '').trim();
    if (explicit) return explicit;

    var text = (link.textContent || '').replace(/\s+/g, ' ').trim();
    if (/면접|발표/.test(text)) return 'interview';
    if (/스터디|팀\s*프로젝트|팀플|소모임/.test(text)) return 'study_group';
    if (/미팅|업무|상담|회의/.test(text)) return 'meeting_work';
    if (/개인\s*작업|집중|프라이빗|개인시간/.test(text)) return 'private_time';
    return '';
  }

  function trackClarity(eventName, params) {
    if (typeof window.clarity !== 'function') return;

    try {
      window.clarity('event', eventName);
      if (params && params.purpose) {
        window.clarity('set', 'purpose', String(params.purpose));
      }
      if (params && params.source_path) {
        window.clarity('set', 'source_path', String(params.source_path));
      }
    } catch (e) {
      // Clarity tracking must never block the booking flow.
    }
  }

  function track(eventName, params, callback) {
    trackClarity(eventName, params);

    if (typeof window.gtag !== 'function') {
      if (callback) callback();
      return;
    }
    var finished = false;
    var done = function () {
      if (finished) return;
      finished = true;
      if (callback) callback();
    };
    var payload = Object.assign({}, params || {});
    if (isDebugMode()) payload.debug_mode = true;
    if (callback) {
      payload.event_callback = done;
      payload.event_timeout = 800;
    }
    window.gtag('event', eventName, payload);
    if (callback) window.setTimeout(done, 900);
  }

  function bookingUrl(purpose, href, ctaPosition) {
    var currentPath = cleanAttributionValue(window.location.pathname || '/') || '/';
    var attribution = attributionParams(currentPath);
    // Preserve existing campaign/source parameters on internal booking links.
    var url = new URL(href || '/booking/', window.location.origin);
    var params = url.origin === window.location.origin && url.pathname.replace(/\/+$/, '') === '/booking'
      ? url.searchParams : new URLSearchParams();
    params.set('purpose', purpose || 'unspecified');
    // The ranking importer reads source from the URL as a page path.
    // Keep the original CTA source label separately without breaking that contract.
    if (params.get('source') && params.get('source') !== currentPath && !params.get('entry_source')) {
      params.set('entry_source', params.get('source'));
    }
    params.set('source', currentPath);
    if (ctaPosition) params.set('cta', ctaPosition);
    if (attribution.first_touch_path) params.set('first', attribution.first_touch_path);
    if (attribution.assist_path) params.set('assist', attribution.assist_path);
    params.set('last', currentPath);
    return '/booking/?' + params.toString();
  }

  function getBookingPageMeta(href) {
    if (!href) return null;
    try {
      var url = new URL(href, window.location.origin);
      if (url.origin !== window.location.origin) return null;
      if (url.pathname.replace(/\/+$/, '') !== '/booking') return null;
      return {
        purpose: (url.searchParams.get('purpose') || '').trim()
      };
    } catch (e) {
      return null;
    }
  }

  function getNaverBookingMeta(href) {
    if (!href) return null;

    var url;
    try {
      url = new URL(href, window.location.origin);
    } catch (e) {
      return null;
    }

    var host = url.hostname.toLowerCase();
    var path = url.pathname.replace(/\/+$/, '');

    if (host === 'm.place.naver.com' && path === '/place/' + NAVER_PLACE_ID + '/ticket') {
      return {
        destination: 'naver_place_ticket',
        item_id: 'place_ticket'
      };
    }

    if (host === 'booking.naver.com') {
      var itemMatch = path.match(new RegExp('^/booking/10/bizes/' + NAVER_BIZ_ID + '/items/(\\d+)$'));
      if (itemMatch) {
        return {
          destination: 'naver_booking_item',
          item_id: itemMatch[1]
        };
      }
    }

    return null;
  }

  // Home "straight to Naver" test, driven by <meta name="home-booking-route"> on the homepage:
  // content is the direct percent (0 = off, see _data/experiments.yml), data-booking-url the destination.
  // Returns '' (feature off), 'booking' (current path), 'direct' or 'direct_preview'.
  function homeBookingRoute(path) {
    if (path !== '/' && path !== '/index.html') return '';
    try {
      var meta = document.querySelector('meta[name="home-booking-route"]');
      if (!meta || !getNaverBookingMeta(meta.getAttribute('data-booking-url'))) return '';
      if (new URLSearchParams(window.location.search || '').get('booking_route') === 'direct') return 'direct_preview';
      var percent = Number(meta.getAttribute('content'));
      if (!(percent > 0 && percent <= 100)) return '';
      var saved = window.localStorage.getItem(HOME_ROUTE_KEY);
      if (saved !== 'direct' && saved !== 'booking') {
        saved = Math.random() * 100 < percent ? 'direct' : 'booking';
        window.localStorage.setItem(HOME_ROUTE_KEY, saved);
      }
      return saved;
    } catch (e) {
      // Without storage the visitor could flip between paths, so keep the current one and leave them out.
      return '';
    }
  }

  function isDirectRoute(route) {
    return route === 'direct' || route === 'direct_preview';
  }

  function addDirectRouteNote(selector, className) {
    var anchor = document.querySelector(selector);
    if (!anchor || !anchor.parentNode) return;
    var note = document.createElement('p');
    note.className = className;
    note.textContent = '예약 전 날짜와 오전·오후를 한 번 더 확인해 주세요. 이용 2일 전까지 100%, 전날 50% 환불되며 당일은 환불이 어렵습니다.';
    anchor.parentNode.insertBefore(note, anchor.nextSibling);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var path = window.location.pathname || '/';
    initAttribution(path);

    if (isExcludedAttributionValue(path)) return;

    if (path.indexOf('/booking') === 0) {
      var query = new URLSearchParams(window.location.search);
      var bookingPurpose = query.get('purpose') || 'unspecified';
      var entryCtaPosition = query.get('cta') || 'unknown';
      var entryRoute = /^(booking|direct|direct_preview)$/.test(query.get('route') || '') ? query.get('route') : '';
      var bookingSource = cleanAttributionValue(query.get('source') || document.referrer || '') || 'direct';
      var queryFirst = cleanAttributionValue(query.get('first') || '');
      var queryAssist = cleanAttributionValue(query.get('assist') || '');
      var queryLast = cleanAttributionValue(query.get('last') || '');

      if (queryFirst) sessionSet(ATTR_KEYS.first, queryFirst);
      if (queryAssist) sessionSet(ATTR_KEYS.assist, queryAssist);
      if (queryLast) sessionSet(ATTR_KEYS.last, queryLast);
      if (!attributionSessionGet(ATTR_KEYS.last) && bookingSource !== 'direct') {
        sessionSet(ATTR_KEYS.last, bookingSource);
      }

      document.querySelectorAll('a[href]').forEach(function (link) {
        var href = (link.getAttribute('href') || '').trim();
        var bookingMeta = getNaverBookingMeta(href);
        if (!bookingMeta) return;

        function handleNaverClick(event) {
          if (event.type === 'auxclick' && event.button !== 1) return;
          var nativeNavigation = event.button === 1 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
          var target = link.href;
          var attribution = attributionParams(bookingSource, { first: queryFirst, assist: queryAssist, last: queryLast });
          if (!nativeNavigation) event.preventDefault();
          track('naver_booking_click', {
            purpose: bookingPurpose,
            source_path: bookingSource,
            entry_cta_position: entryCtaPosition,
            entry_source: query.get('entry_source') || '',
            first_touch_path: attribution.first_touch_path,
            assist_path: attribution.assist_path,
            last_touch_path: attribution.last_touch_path,
            cta_position: link.getAttribute('data-cta') || 'unknown',
            page_path: path,
            item_id: bookingMeta.item_id,
            booking_destination: bookingMeta.destination,
            ...(entryRoute ? { booking_route: entryRoute } : {}),
            ...interviewAuthParams()
          }, nativeNavigation ? null : function () {
            window.location.href = target;
          });
        }
        link.addEventListener('click', handleNaverClick);
        link.addEventListener('auxclick', handleNaverClick);
      });
      return;
    }

    var pagePurpose = inferPurpose();
    var homeRoute = homeBookingRoute(path);
    var directUrl = homeRoute ? document.querySelector('meta[name="home-booking-route"]').getAttribute('data-booking-url') : '';
    var directMeta = getNaverBookingMeta(directUrl);
    if (homeRoute) {
      track('home_booking_route_view', { booking_route: homeRoute });
      if (isDirectRoute(homeRoute)) {
        addDirectRouteNote('#home .hero-btns', 'hero-assurance');
        addDirectRouteNote('.home-extra-time-note', 'home-extra-time-note');
      }
    }
    document.querySelectorAll('a[href]').forEach(function (link) {
      var href = (link.getAttribute('href') || '').trim();
      var naverBookingMeta = getNaverBookingMeta(href);
      var bookingPageMeta = getBookingPageMeta(href);
      if (!naverBookingMeta && !bookingPageMeta) return;

      var linkPurpose = (bookingPageMeta && bookingPageMeta.purpose) || inferPurposeFromLink(link) || pagePurpose;

      var ctaPosition = link.getAttribute('data-cta') || '';
      var goDirect = isDirectRoute(homeRoute) && HOME_GUIDE_CTAS.indexOf(ctaPosition) === -1 &&
        !(link.closest && link.closest('#primaryNav'));
      // Label by the visitor's group, even on guide links, so the two groups stay comparable.
      var linkRoute = homeRoute;

      function linkTarget() {
        if (goDirect) return directUrl;
        var url = bookingUrl(linkPurpose, href, ctaPosition);
        return linkRoute ? url + '&route=' + linkRoute : url;
      }

      link.setAttribute('href', linkTarget());
      link.removeAttribute('target');
      link.removeAttribute('rel');
      function handleBookingClick(event) {
        if (event.type === 'auxclick' && event.button !== 1) return;
        var nativeNavigation = event.button === 1 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        var attribution;
        var target;
        sessionSet(ATTR_KEYS.last, path);
        attribution = attributionParams(path);
        target = linkTarget();
        link.setAttribute('href', target);
        if (!nativeNavigation) event.preventDefault();
        var intentUrl = new URL(goDirect ? bookingUrl(linkPurpose, href, ctaPosition) : target, window.location.origin);
        var goToTarget = nativeNavigation ? null : function () {
          window.location.href = target;
        };
        var intent = {
          purpose: linkPurpose,
          source_path: path,
          booking_source: intentUrl.searchParams.get('source'),
          entry_source: intentUrl.searchParams.get('entry_source') || '',
          cta_position: ctaPosition || 'unknown',
          first_touch_path: attribution.first_touch_path,
          assist_path: attribution.assist_path,
          last_touch_path: attribution.last_touch_path,
          link_text: (link.textContent || '').trim().slice(0, 80),
          ...interviewAuthParams()
        };
        if (linkRoute) intent.booking_route = linkRoute;
        if (!goDirect) {
          track('booking_intent', intent, goToTarget);
          return;
        }
        // The daily import reads source, purpose and cta from the page URL, as it does for /booking/.
        track('booking_intent', intent);
        track('naver_booking_click', {
          purpose: linkPurpose,
          source_path: path,
          entry_cta_position: ctaPosition || 'unknown',
          entry_source: intent.entry_source,
          first_touch_path: attribution.first_touch_path,
          assist_path: attribution.assist_path,
          last_touch_path: attribution.last_touch_path,
          cta_position: ctaPosition || 'unknown',
          page_path: path,
          page_location: window.location.origin + '/' + intentUrl.search + '&route=' + linkRoute,
          item_id: directMeta.item_id,
          booking_destination: directMeta.destination,
          booking_route: linkRoute,
          ...interviewAuthParams()
        }, goToTarget);
      }
      link.addEventListener('click', handleBookingClick);
      link.addEventListener('auxclick', handleBookingClick);
    });
  });
})();