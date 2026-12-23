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

  // If the app doesn't get past its opening screen, say so instead of leaving it there for good.
  function stuck() {
    var b = document.querySelector('.boot.open');
    if (!b) return;
    b.className = 'boot';
    b.innerHTML = '<p>LW Practice didn’t open properly. Your results are safe.</p><button class="btn auto">Try again</button>';
    b.querySelector('button').onclick = function () { location.reload(); };
  }
  window.addEventListener('error', function () { setTimeout(stuck, 500); }, true);
  setTimeout(stuck, 15000);

  // Rings around the focused control are for people using a keyboard. Safari also draws them after some taps.
  var keys = function (on) { return function (e) { if (!on || e.key === 'Tab' || /^Arrow/.test(e.key)) r.classList.toggle('keys', on); }; };
  document.addEventListener('keydown', keys(true), true);
  document.addEventListener('pointerdown', keys(false), true);
})();
