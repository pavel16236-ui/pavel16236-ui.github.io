(function () {
  'use strict';
  if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var cur = document.getElementById('cabCursor');
  if (!cur) return;
  var body = document.body;
  var x = -100, y = -100, tx = -100, ty = -100, raf = 0;
  var SEL = 'a,button,select,label,.cab-chip,.cab-level-pill,.cab-subject,.cab-strategy button,.cab-plan-item,.cab-route-vuz,.cab-acc-head';
  function draw() {
    raf = 0;
    x += (tx - x) * 0.28;
    y += (ty - y) * 0.28;
    cur.style.left = x.toFixed(1) + 'px';
    cur.style.top = y.toFixed(1) + 'px';
    if (Math.abs(tx - x) > 0.3 || Math.abs(ty - y) > 0.3) raf = requestAnimationFrame(draw);
  }
  function move(e) {
    tx = e.clientX; ty = e.clientY;
    if (!raf) { x = tx; y = ty; raf = requestAnimationFrame(draw); }
    var t = e.target && e.target.closest ? e.target.closest(SEL) : null;
    var on = !!t;
    cur.classList.toggle('is-on', on);
    body.classList.toggle('is-cursor-on', on);
  }
  function hide() { cur.classList.remove('is-on'); body.classList.remove('is-cursor-on'); }
  document.addEventListener('mousemove', move, { passive: true });
  document.addEventListener('mouseleave', hide);
  window.addEventListener('blur', hide);
  document.addEventListener('scroll', function () { if (cur.classList.contains('is-on')) { /* keep at cursor */ } }, { passive: true });
})();
