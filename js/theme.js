// Runs before first paint so the chosen appearance and text size never flash.
(function () {
  var r = document.documentElement, big = 1;
  try { // Follow the iPhone's own text size (Settings > Display & Brightness > Text Size).
    if (/iPhone|iPod/.test(navigator.userAgent)) {
      r.style.font = '-apple-system-body';
      var px = parseFloat(getComputedStyle(r).fontSize);
      r.style.font = '';
      if (px > 8) big = Math.min(1.35, Math.max(.9, px / 17));
    }
  } catch (e) { /* keep the standard size */ }
  window.lwBig = big;
  var s = {};
  try { s = JSON.parse(localStorage.getItem('lw.look')) || {}; } catch (e) { /* storage blocked */ }
  if (s.theme && s.theme !== 'auto') r.dataset.theme = s.theme;
  r.style.setProperty('--scale', Math.min(1.5, (s.size || 1) * big));
})();
