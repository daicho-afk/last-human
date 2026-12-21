/* LAST HUMAN — Playgama Bridge glue
   build.py がこのファイルを index.html に埋め込み、ゲーム本体は Bridge の準備ができてから実行する。
   役割: Bridge の初期化 / 保存データの読み込み / 言語・端末 / ポーズと消音 / 広告 / game_ready */
(function () {
  'use strict';
  var B = window.bridge;
  var KEYS = ['lastHumanBest', 'lastHumanLang', 'lastHumanOpt', 'lastHumanAudio', 'lastHumanGfx'];
  var cache = {};
  var started = false;

  function runGame() {
    if (started) return; started = true;
    var src = document.getElementById('lh-game');
    var s = document.createElement('script');
    s.textContent = src ? src.textContent : '';
    document.body.appendChild(s);
  }

  if (!B) { runGame(); return; }

  var adOpen = false, hostPaused = false, audioOn = true;
  function apply() {
    var L = window.__LH; if (!L || !L.platform) return;
    L.platform({ paused: hostPaused || adOpen, muted: !audioOn || hostPaused || adOpen });
  }

  // 広告: 全画面（interstitial）と報酬つき（rewarded）
  var iDone = null, rDone = null, rGot = false;
  function finishI(ok) { if (iDone) { var f = iDone; iDone = null; f(ok); } }
  function finishR() { if (rDone) { var f = rDone, got = rGot; rDone = null; rGot = false; setTimeout(function () { f(got); }, 0); } }

  var ADS = {
    interstitial: function (place) {
      return new Promise(function (res) {
        try { if (!B.advertisement.isInterstitialSupported) { res(false); return; } } catch (e) { res(false); return; }
        if (iDone || adOpen) { res(false); return; }
        iDone = res;
        // 一定時間たっても広告が開かなければ、待たずにゲームへ戻す（間隔待ちのときは Bridge がすぐ failed にする）
        setTimeout(function () { if (iDone === res && !adOpen) finishI(false); }, 6000);
        try { B.advertisement.showInterstitial(place); } catch (e) { finishI(false); }
      });
    },
    rewardedOK: function () { try { return !!B.advertisement.isRewardedSupported; } catch (e) { return false; } },
    rewarded: function (place) {
      return new Promise(function (res) {
        if (rDone || adOpen) { res(false); return; }
        rDone = res; rGot = false;
        setTimeout(function () { if (rDone === res && !adOpen) { rDone = null; res(false); } }, 15000);
        try { B.advertisement.showRewarded(place); } catch (e) { rDone = null; res(false); }
      });
    }
  };

  var MSG = { start: 'level_started', end_lose: 'level_failed', end_win: 'level_completed', pause: 'level_paused', resume: 'level_resumed', revive: 'level_resumed' };
  function hook(n) { var m = MSG[n]; if (m) { try { B.platform.sendMessage(m); } catch (e) {} } }

  function setup() {
    window.LHS = {
      get: function (k) { return Object.prototype.hasOwnProperty.call(cache, k) ? cache[k] : null; },
      set: function (k, v) { cache[k] = v; try { B.storage.set([k], [v]).catch(function () {}); } catch (e) {} }
    };
    try { var t = B.device.type; if (t) window.LH_TOUCH = t !== 'desktop'; } catch (e) {}
    try { if (B.platform.language) window.LH_LANG = B.platform.language; } catch (e) {}
    window.LH_HOOK = hook;
    window.LH_ADS = ADS;

    try { audioOn = B.platform.isAudioEnabled !== false; } catch (e) {}
    try {
      B.platform.on(B.EVENT_NAME.PAUSE_STATE_CHANGED, function (v) { hostPaused = !!v; apply(); });
      B.platform.on(B.EVENT_NAME.AUDIO_STATE_CHANGED, function (v) { audioOn = !!v; apply(); });
      B.advertisement.on(B.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, function (st) {
        if (st === 'opened') { adOpen = true; apply(); }
        else if (st === 'closed' || st === 'failed') { adOpen = false; apply(); finishI(st === 'closed'); }
      });
      B.advertisement.on(B.EVENT_NAME.REWARDED_STATE_CHANGED, function (st) {
        if (st === 'opened') { adOpen = true; apply(); }
        else if (st === 'rewarded') { rGot = true; }
        else if (st === 'closed' || st === 'failed') { adOpen = false; apply(); finishR(); }
      });
    } catch (e) {}
    try { adOpen = B.advertisement.interstitialState === 'opened'; } catch (e) {}

    runGame();
    apply();
    try { B.setGameLoadingProgress(100); } catch (e) {}
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      try { B.platform.sendMessage('game_ready'); } catch (e) {}
    }); });
  }

  B.initialize()
    .then(function () {
      return B.storage.get(KEYS).then(function (vals) {
        KEYS.forEach(function (k, i) {
          var v = vals && vals[i];
          if (v === null || v === undefined) return;
          cache[k] = typeof v === 'string' ? v : JSON.stringify(v);
        });
      }).catch(function () {});
    })
    .then(setup)
    .catch(function () { runGame(); });
})();
