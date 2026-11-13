/* UP:GRADE — 그림 풀이(0.5.0 · 261016 기원T 「이미지들을 UPGRADE 앱에도 올릴 수 있을까」 ·
   「앱에서 이미지가 너무 작게 보이니까 전체 화면 보기를 누르면 스마트폰 전체 화면을 이용하는 가로보기 형태로」)

   · 판 지문의 「그림」 칸 {src, 작은, w, h, 제목} — 그림 풀이 한 면(A4 가로)을 4배로 뜬 큰 WebP(src · 4492×3176)와
     1200px 작은 WebP(작은)다(_도구\폰복습\그림칸.py · 기원T 「확대해도 해상도가 깨지지 않게 최고의 해상도로」).
     지문 화면 카드는 작은 그림 · 전체 화면은 작은 그림을 먼저 보이고 큰 그림이 오면 바꿔 끼운다.
     그림은 서버의 비공개 저장소(pics)에 있고 로그인한 그 학교 학생과 관리자에게만 내준다(서버 규칙 · 261016 그림저장소.sql).
     앱 파일(공개 저장소)에는 그림도 글도 안 들어간다
   · 받은 그림은 이 폰의 캐시(upgrade-pics-1)에 둔다 — 이름이 내용 해시라 바뀌지 않으므로 다시 열 때 서버에 안 간다(끊겨도 보인다)
   · 전체 화면 — 앱 안 검은 칸(position:fixed)이 화면을 채운다. 폰을 세운 채면 그림을 90도 돌려 화면을 꽉 채운다.
     0.5.2(261017 기원T 「전체화면 닫는 방법 안내 팝업이 계속 떠 있다」) — 브라우저 Fullscreen API 와 가로 잠금을 더는 부르지 않는다.
     부르면 폰이 「전체 화면을 끝내려면 …」 안내를 아래에 띄우고 그 안내가 사라지지 않는다(앱에서 못 끈다)
   · 두 손가락으로 벌리기 · 오므리기 · 확대했을 때 한 손가락으로 옮기기 · 두 번 눌러 크게/원래대로 · 닫기 단추 · 뒤로 가기 · Esc
   · 0.14.0 책 넘겨 보기(261111 기원T 「완료된 PDF 이미지 그대로 업그레이드앱에 올릴 방법」) — Pics.book(책, 몇째 면, 덧) 이 같은 검은 칸을
     「책」 모양으로 연다. 판 맨 위 「책」 칸(_도구\폰복습\책칸.py — PDF 한 면 = 큰 그림 · 작은 그림)을 review.js books() 가 다듬어 넘긴다.
     위 줄(책 이름 · 3 / 40 · 닫기) · 아래 줄(이전 · 빨간 시트 · 다음) · 옆으로 밀어 넘기기 · ← → 글쇠. 책 면은 세운 A4 라 돌리지 않는다.
     작은 그림(1200px)이 폰 화면 폭과 거의 같아 키우기 전에는 작은 그림만 받는다 — 키우면(1.15배 넘게) 그때 큰 그림을 받아 바꿔 끼운다(데이터 아끼기).
     이웃 면은 작은 그림을 미리 받아 둔다. 「빨간 시트」 — 면 위에 빨간 막을 곱하기(multiply)로 덮고 면을 조금 밝힌다(brightness 1.12).
     종이책 빨간 셀로판처럼 빨간 글자(뜻 · 해석)와 노란 칠이 바탕에 묻혀 사라지고 검정 · 파랑 글씨는 남는다. 막은 면 상자 안이라 키우고 옮겨도 면에 붙어 있다
   · 0.15.0 동형 해설 — review.js 가 같은 Pics.book 으로 해설지 면을 연다(큰 그림 한 장뿐이라 작은 그림 자리에도 같은 이름 · 한 번만 받는다).
     면이 하나뿐이고 시트가 없으면 아래 줄(이전 · 다음)을 안 세운다(.one) */
var Pics = (function () {
  'use strict';
  var CK = 'upgrade-pics-1';
  var mem = {};          // src → object URL(이 화면이 열려 있는 동안)
  var wait = {};         // src → 받는 중인 약속
  var ZMAX = 5;

  function ckey(src) { return location.origin + '/__pics/' + src; }
  function hasCache() { try { return typeof caches !== 'undefined' && window.isSecureContext; } catch (e) { return false; } }

  async function fromCache(src) {
    if (!hasCache()) return null;
    try { var c = await caches.open(CK); var r = await c.match(ckey(src)); return r ? await r.blob() : null; } catch (e) { return null; }
  }
  async function toCache(src, blob) {
    if (!hasCache()) return;
    try { var c = await caches.open(CK); await c.put(ckey(src), new Response(blob, { headers: { 'Content-Type': blob.type || 'image/webp' } })); } catch (e) { /* 못 두어도 그림은 보인다 */ }
  }

  /* 그림 하나 — 캐시 → 서버. 같은 그림을 두 번 받지 않는다 */
  function load(src) {
    if (mem[src]) return Promise.resolve(mem[src]);
    if (wait[src]) return wait[src];
    var p = (async function () {
      var b = await fromCache(src);
      if (!b) { b = await Api.pic(src); toCache(src, b); }
      mem[src] = URL.createObjectURL(b);
      return mem[src];
    })();
    wait[src] = p;
    p.then(function () { delete wait[src]; }, function () { delete wait[src]; });
    return p;
  }

  /* 화면에 그린 뒤 부른다 — img[data-pic] 마다 그림을 채운다 */
  function fill(root) {
    var list = (root || document).querySelectorAll('img[data-pic]');
    Array.prototype.forEach.call(list, function (img) {
      var src = img.getAttribute('data-pic'), box = img.closest('.pic-box');
      if (mem[src]) { img.src = mem[src]; if (box) box.classList.add('ok'); return; }
      load(src).then(function (url) {
        if (!img.isConnected) return;
        img.src = url; if (box) box.classList.add('ok');
      }, function (e) {
        if (!box || !img.isConnected) return;
        var w = box.querySelector('.pic-wait');
        if (w) w.textContent = e && e.offline ? '인터넷이 연결되면 그림이 보여요' : '그림을 받지 못했어요. 조금 뒤 다시 열어 주세요';
        box.classList.add('fail');
      });
    });
  }

  /* ---------- 전체 화면 보기 ---------- */
  var V = null;          // {el, rot, box, img, tip, x}
  var S = { open: false, pushed: false, locked: false, fs: false, rot: false, src: '', w: 1, h: 1, z: 1, tx: 0, ty: 0, bw: 0, bh: 0,
    book: null, page: 0, sheet: false, bo: null };   // 0.14.0 책 — 책(제목 · 면들 · 시트) · 지금 면 · 빨간 시트 · 덧(onPage · onSheet)
  var ptrs = {}, gest = null, lastTap = 0, lastXY = null, tipTimer = 0;
  var BIGZ = 1.15;       // 책 — 이만큼 넘게 키우면 큰 그림을 받는다
  var PADT = 60, PADB = 76;   // 책 — 위 줄 · 아래 줄 자리(면이 단추 밑에 깔리지 않게 그만큼 비우고 맞춘다)

  function build() {
    if (V) return V;
    var el = document.createElement('div');
    el.className = 'picv'; el.id = 'picv'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '그림 풀이 크게 보기');
    /* 닫기 단추 · 안내 · 받는 중 글은 돌린 칸 안에 둔다 — 그림을 돌리면 함께 돌아 늘 그림의 오른쪽 위 · 아래 가운데에 선다.
       0.14.0 책 모양의 위 줄 · 아래 줄은 돌린 칸 밖(책은 돌리지 않는다) · 빨간 시트 막은 면 상자 안(키우면 함께 커진다) */
    el.innerHTML = '<div class="picv-rot"><div class="picv-box"><img class="picv-img" alt="" draggable="false"><i class="picv-sheet" aria-hidden="true"></i></div>' +
      '<p class="picv-wait" hidden>그림을 받는 중이에요</p>' +
      '<p class="picv-tip">두 손가락으로 벌리면 커져요</p>' +
      '<button class="picv-x" type="button" aria-label="닫기"><span aria-hidden="true">✕</span> 닫기</button></div>' +
      '<div class="picv-top"><p class="picv-bt"><b class="picv-bname"></b><span class="picv-count" aria-live="polite"></span></p>' +
      '<button class="picv-bx" type="button" aria-label="닫기"><span aria-hidden="true">✕</span> 닫기</button></div>' +
      '<div class="picv-nav"><button class="picv-prev" type="button">이전</button>' +
      '<button class="picv-sbtn" type="button" aria-pressed="false">빨간 시트</button>' +
      '<button class="picv-next" type="button">다음</button></div>';
    document.body.appendChild(el);
    V = { el: el, rot: el.querySelector('.picv-rot'), box: el.querySelector('.picv-box'), img: el.querySelector('.picv-img'),
      tip: el.querySelector('.picv-tip'), wait: el.querySelector('.picv-wait'), x: el.querySelector('.picv-x'),
      bname: el.querySelector('.picv-bname'), count: el.querySelector('.picv-count'), bx: el.querySelector('.picv-bx'),
      prev: el.querySelector('.picv-prev'), next: el.querySelector('.picv-next'), sbtn: el.querySelector('.picv-sbtn') };
    V.x.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); close(false); });
    V.bx.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); close(false); });
    V.prev.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); turn(-1); });
    V.next.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); turn(1); });
    V.sbtn.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); setSheet(!S.sheet, true); });
    el.addEventListener('click', function (ev) { ev.stopPropagation(); });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    /* 아이폰 사파리는 화면 확대를 gesture 로도 한다 — 그림 칸 안에서는 막는다(확대는 위 손가락 셈이 한다) */
    el.addEventListener('gesturestart', function (ev) { ev.preventDefault(); });
    el.addEventListener('touchmove', function (ev) { ev.preventDefault(); }, { passive: false });
    return V;
  }

  function vw() { return window.innerWidth || document.documentElement.clientWidth; }
  function vh() { return window.innerHeight || document.documentElement.clientHeight; }

  /* 놓기 — 세운 화면인데 가로 잠금이 안 됐으면 90도 돌린 칸(가로 vh × 세로 vw)에 그림을 맞춘다 */
  function layout() {
    if (!V || !S.open) return;
    var W = vw(), H = vh();
    S.rot = !S.locked && H > W && !S.book;     // 책 면은 세운 면이라 돌리지 않는다(0.14.0)
    var bw = S.rot ? H : W, bh = S.rot ? W : H;
    /* 책 — 위 줄 · 아래 줄 자리를 비우고 그 사이에 면을 맞춘다(화면이 너무 낮으면 비우지 않고 단추가 면 위에 뜬다) */
    var padT = S.book && H - PADT - PADB > 240 ? PADT : 0, padB = padT ? (S.one ? 16 : PADB) : 0;   // 0.15.0 한 면 해설은 아래 줄이 없다
    bh -= padT + padB;
    V.el.classList.toggle('rot', S.rot);
    V.rot.style.top = padT || padB ? (padT + bh / 2) + 'px' : '';
    V.rot.style.width = bw + 'px'; V.rot.style.height = bh + 'px';
    var s = Math.min(bw / S.w, bh / S.h);
    S.bw = bw; S.bh = bh; S.dw = S.w * s; S.dh = S.h * s; S.cy = padT ? padT + bh / 2 : H / 2;
    V.box.style.width = S.dw + 'px'; V.box.style.height = S.dh + 'px';
    clamp(); paint();
  }
  function clamp() {
    if (S.z < 1) S.z = 1;
    if (S.z > ZMAX) S.z = ZMAX;
    var mx = Math.max(0, (S.dw * S.z - S.bw) / 2), my = Math.max(0, (S.dh * S.z - S.bh) / 2);
    S.tx = Math.max(-mx, Math.min(mx, S.tx)); S.ty = Math.max(-my, Math.min(my, S.ty));
  }
  function paint() { if (V) V.box.style.transform = 'translate(' + S.tx + 'px,' + S.ty + 'px) scale(' + S.z + ')'; }

  /* 화면 좌표(가운데 기준) → 그림 칸 좌표. 돌린 칸은 시계 방향 90도라 칸의 x 축이 화면 아래, y 축이 화면 왼쪽이다 */
  function local(x, y) {
    var cx = x - vw() / 2, cy = y - (S.book && S.cy ? S.cy : vh() / 2);   // 책은 칸 가운데가 위 줄 · 아래 줄 자리만큼 옮겨져 있다
    return S.rot ? { x: cy, y: -cx } : { x: cx, y: cy };
  }
  function pts() { var a = []; for (var k in ptrs) a.push(ptrs[k]); return a; }
  function startGest() {
    var a = pts();
    if (a.length >= 2) {
      var p = local(a[0].x, a[0].y), q = local(a[1].x, a[1].y);
      var m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      gest = { kind: 'pinch', d0: Math.hypot(p.x - q.x, p.y - q.y) || 1, z0: S.z, qx: (m.x - S.tx) / S.z, qy: (m.y - S.ty) / S.z };
    } else if (a.length === 1) {
      var o = local(a[0].x, a[0].y);
      gest = { kind: 'pan', x0: o.x, y0: o.y, tx0: S.tx, ty0: S.ty, moved: 0 };
    } else gest = null;
  }
  function down(ev) {
    if (ev.target.closest && ev.target.closest('button')) return;   // 닫기 · 이전 · 다음 · 빨간 시트는 단추가 받는다
    ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    try { V.el.setPointerCapture(ev.pointerId); } catch (e) { /* 그대로 */ }
    startGest();
    hideTip();
  }
  function move(ev) {
    if (!ptrs[ev.pointerId] || !gest) return;
    ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    var a = pts();
    if (gest.kind === 'pinch' && a.length >= 2) {
      var p = local(a[0].x, a[0].y), q = local(a[1].x, a[1].y);
      var m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      S.z = Math.max(1, Math.min(ZMAX, gest.z0 * Math.hypot(p.x - q.x, p.y - q.y) / gest.d0));
      S.tx = m.x - S.z * gest.qx; S.ty = m.y - S.z * gest.qy;
    } else if (gest.kind === 'pan' && a.length === 1) {
      var o = local(a[0].x, a[0].y);
      gest.moved = Math.max(gest.moved, Math.hypot(o.x - gest.x0, o.y - gest.y0));
      gest.dx = o.x - gest.x0; gest.dy = o.y - gest.y0;
      if (S.z > 1) { S.tx = gest.tx0 + (o.x - gest.x0); S.ty = gest.ty0 + (o.y - gest.y0); }
    } else return;
    clamp(); paint(); wantBig();
  }
  function up(ev) {
    if (!ptrs[ev.pointerId]) return;
    var was = gest, at = ptrs[ev.pointerId];
    delete ptrs[ev.pointerId];
    /* 책 — 키우지 않은 채 옆으로 밀면 넘긴다(왼쪽으로 밀면 다음 면). 위아래로 더 많이 움직였으면 넘기지 않는다 */
    if (S.book && was && was.kind === 'pan' && ev.type === 'pointerup' && S.z <= 1.05 && Math.abs(was.dx || 0) > 50 && Math.abs(was.dx) > Math.abs(was.dy || 0) * 1.5) {
      lastTap = 0; startGest(); turn(was.dx < 0 ? 1 : -1); return;
    }
    if (was && was.kind === 'pan' && was.moved < 10 && ev.type === 'pointerup') {
      var now = Date.now();
      if (now - lastTap < 320 && lastXY && Math.hypot(at.x - lastXY.x, at.y - lastXY.y) < 30) { lastTap = 0; dbl(at.x, at.y); }
      else { lastTap = now; lastXY = at; }
    }
    startGest();
    if (was && was.kind === 'pinch' && gest) gest.moved = 99;   // 벌리다 손가락 하나를 뗀 것은 누르기로 안 센다
  }
  /* 두 번 누르기 — 원래 크기면 누른 곳을 2.5배로, 커져 있으면 원래대로 */
  function dbl(x, y) {
    if (S.z > 1.05) { S.z = 1; S.tx = 0; S.ty = 0; }
    else {
      var m = local(x, y), z = 2.5;
      S.tx = m.x - z * (m.x - S.tx) / S.z; S.ty = m.y - z * (m.y - S.ty) / S.z; S.z = z;
    }
    clamp(); paint(); wantBig();
  }
  function wheel(ev) {
    ev.preventDefault();
    var m = local(ev.clientX, ev.clientY), z = Math.max(1, Math.min(ZMAX, S.z * Math.exp(-ev.deltaY / 300)));
    S.tx = m.x - z * (m.x - S.tx) / S.z; S.ty = m.y - z * (m.y - S.ty) / S.z; S.z = z;
    clamp(); paint(); wantBig();
  }
  /* 큰 그림으로 바꿔 끼우기 — 그림 풀이는 열 때 바로 · 책은 키웠을 때(wantBig) */
  function loadBig(src) {
    if (S.big || S.bigWait === src) return;
    S.bigWait = src;
    load(src).then(function (url) {
      if (S.open && S.src === src) { V.img.src = url; V.wait.hidden = true; S.big = true; }
    }, function (e) {
      if (S.open && S.src === src && !S.shown) V.wait.textContent = e && e.offline ? '인터넷이 연결되면 그림이 보여요' : '그림을 받지 못했어요. 조금 뒤 다시 열어 주세요';
    }).then(function () { if (S.bigWait === src) S.bigWait = ''; });
  }
  function wantBig() { if (S.book && S.open && !S.big && S.z > BIGZ) loadBig(S.src); }
  function hideTip() { if (V && V.tip) V.tip.classList.add('gone'); }

  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }

  /* 열기 — 앱 안 칸으로만 화면을 채운다(0.5.2 · 브라우저 전체 화면은 안 청한다) */
  function open(src, w, h, title, small) {
    if (!src) return;
    build();
    S.open = true; S.src = src; S.w = +w || 1600; S.h = +h || 1131; S.z = 1; S.tx = 0; S.ty = 0; S.locked = false; S.fs = false;
    S.book = null; S.bo = null; S.one = false; V.el.classList.remove('book', 'sheet', 'one'); V.tip.textContent = '두 손가락으로 벌리면 커져요';   // 0.14.0 책 모양을 걷는다
    ptrs = {}; gest = null; lastTap = 0;
    V.el.setAttribute('aria-label', '그림 풀이 크게 보기' + (title ? ' — ' + title : ''));
    V.img.alt = '그림 풀이' + (title ? ' — ' + title : '');
    V.img.removeAttribute('src');
    V.tip.classList.remove('gone');
    clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 3500);
    V.el.hidden = false;
    document.documentElement.classList.add('picv-on');
    try { history.pushState({ upgradePic: 1 }, '', location.href); S.pushed = true; } catch (e) { S.pushed = false; }
    layout();
    /* 큰 그림(4배)이 없으면 카드에 쓴 작은 그림을 먼저 보이고, 큰 그림이 오면 바꿔 끼운다 */
    S.big = false;
    if (mem[src]) { V.img.src = mem[src]; V.wait.hidden = true; S.big = true; }
    else {
      var shown = !!(small && small !== src && mem[small]);
      if (shown) { V.img.src = mem[small]; V.wait.hidden = true; }
      else { V.wait.hidden = false; V.wait.textContent = '그림을 받는 중이에요'; }
      load(src).then(function (url) { if (S.open && S.src === src) { V.img.src = url; V.wait.hidden = true; S.big = true; } },
        function (e) { if (S.open && S.src === src && !shown) V.wait.textContent = e && e.offline ? '인터넷이 연결되면 그림이 보여요' : '그림을 받지 못했어요. 조금 뒤 다시 열어 주세요'; });
    }
    setTimeout(function () { if (S.open && V) try { V.x.focus({ preventScroll: true }); } catch (e) { /* 그대로 */ } }, 0);
  }

  /* ---------- 0.14.0 책 넘겨 보기 ----------
     bk = {id, title, pages: [{src, small, w, h}], sheet} — review.js books() 가 판 「책」 칸을 다듬은 것
     o  = {sheet: 처음 빨간 시트 켬, onPage(i), onSheet(켬)} — app.js 가 학생마다 마지막 본 면 · 시트를 적는다 */
  function book(bk, start, o) {
    if (!bk || !bk.pages || !bk.pages.length) return;
    build();
    S.open = true; S.book = bk; S.bo = o || {}; S.locked = false; S.fs = false;
    ptrs = {}; gest = null; lastTap = 0;
    /* 0.15.0 면이 하나뿐이고 빨간 시트도 없으면(동형 해설 한 면) 아래 줄(이전 · 다음)을 안 세운다 */
    S.one = bk.pages.length < 2 && !bk.sheet;
    V.el.classList.add('book');
    V.el.classList.toggle('one', S.one);
    V.el.setAttribute('aria-label', (bk.title || '책') + (S.one ? ' 크게 보기' : ' 넘겨 보기'));
    V.bname.textContent = bk.title || '';
    V.sbtn.hidden = !bk.sheet;
    setSheet(!!(bk.sheet && S.bo.sheet), false);
    V.tip.textContent = S.one ? '두 손가락으로 벌리면 커져요' : '옆으로 밀면 넘어가요';
    V.tip.classList.remove('gone');
    clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 3500);
    V.el.hidden = false;
    document.documentElement.classList.add('picv-on');
    try { history.pushState({ upgradePic: 1 }, '', location.href); S.pushed = true; } catch (e) { S.pushed = false; }
    showPage(start);
    setTimeout(function () { if (S.open && V) try { V.bx.focus({ preventScroll: true }); } catch (e) { /* 그대로 */ } }, 0);
  }
  function showPage(i) {
    var bk = S.book, n = bk.pages.length;
    i = Math.max(0, Math.min(n - 1, Math.floor(+i) || 0));
    var pg = bk.pages[i];
    S.page = i; S.src = pg.src; S.small = pg.small || pg.src; S.w = +pg.w || 1; S.h = +pg.h || 1;
    S.z = 1; S.tx = 0; S.ty = 0; S.big = false; S.shown = false; S.bigWait = '';
    V.count.textContent = (i + 1) + ' / ' + n;
    V.prev.disabled = i === 0; V.next.disabled = i === n - 1;
    V.img.alt = (bk.title ? bk.title + ' ' : '') + (i + 1) + '면';
    V.img.removeAttribute('src');
    layout();
    var src = S.src, small = S.small;
    if (mem[src]) { V.img.src = mem[src]; V.wait.hidden = true; S.big = true; S.shown = true; }
    else if (mem[small]) { V.img.src = mem[small]; V.wait.hidden = true; S.shown = true; }
    else {
      V.wait.hidden = false; V.wait.textContent = '그림을 받는 중이에요';
      load(small).then(function (url) {
        if (S.open && S.book === bk && S.page === i && !S.big) { V.img.src = url; V.wait.hidden = true; S.shown = true; }
      }, function (e) {
        if (S.open && S.book === bk && S.page === i && !S.shown) V.wait.textContent = e && e.offline ? '인터넷이 연결되면 그림이 보여요' : '그림을 받지 못했어요. 조금 뒤 다시 열어 주세요';
      });
    }
    /* 이웃 면 작은 그림을 미리 받아 둔다(넘길 때 바로 보이게) */
    [i + 1, i - 1].forEach(function (j) { var q = bk.pages[j]; if (q && !mem[q.small || q.src]) load(q.small || q.src).catch(function () { /* 넘길 때 다시 받는다 */ }); });
    if (S.bo && S.bo.onPage) try { S.bo.onPage(i); } catch (e) { /* 적지 못해도 넘겨 보기는 그대로 */ }
  }
  function turn(d) {
    if (!S.open || !S.book) return;
    var j = S.page + d;
    if (j < 0 || j >= S.book.pages.length) return;
    hideTip();
    showPage(j);
  }
  function setSheet(on, tell) {
    S.sheet = !!on;
    if (!V) return;
    V.el.classList.toggle('sheet', S.sheet);
    V.sbtn.setAttribute('aria-pressed', String(S.sheet));
    if (tell && S.bo && S.bo.onSheet) try { S.bo.onSheet(S.sheet); } catch (e) { /* 그대로 */ }
  }

  /* 닫기 — 닫기 단추 · Esc · 전체 화면이 풀림 · 뒤로 가기(fromPop) */
  function close(fromPop) {
    if (!S.open) return;
    S.open = false;
    clearTimeout(tipTimer);
    V.el.hidden = true; V.el.classList.remove('rot');
    V.rot.style.top = '';
    if (S.book && S.bo && S.bo.onClose) try { S.bo.onClose(S.page); } catch (e) { /* 그대로 */ }
    document.documentElement.classList.remove('picv-on');
    ptrs = {}; gest = null;
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* 그대로 */ }
    if (fsEl()) {
      try { var x = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen && document.webkitExitFullscreen(); if (x && x.catch) x.catch(function () {}); } catch (e) { /* 그대로 */ }
    }
    if (S.pushed) { S.pushed = false; if (!fromPop) { try { history.back(); } catch (e) { /* 그대로 */ } } }
  }

  window.addEventListener('popstate', function () { if (S.open) close(true); });
  function fsChange() { if (S.open && S.fs && !fsEl()) close(false); }
  document.addEventListener('fullscreenchange', fsChange);
  document.addEventListener('webkitfullscreenchange', fsChange);
  document.addEventListener('keydown', function (ev) {
    if (!S.open) return;
    if (ev.key === 'Escape') { ev.preventDefault(); close(false); return; }
    if (!S.book) return;
    if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); turn(1); }
    else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); turn(-1); }
  });
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', function () { setTimeout(layout, 120); });

  return {
    load: load, fill: fill, open: open, close: close, book: book, turn: turn,
    state: function () {
      return { open: S.open, big: !!S.big, rot: S.rot, locked: S.locked, fs: S.fs, z: S.z, tx: S.tx, ty: S.ty, bw: S.bw, bh: S.bh, dw: S.dw, dh: S.dh,
        book: S.open && S.book ? S.book.id : '', page: S.page, pages: S.book ? S.book.pages.length : 0, sheet: S.sheet, src: S.src, one: !!(S.book && S.one) };
    },
    _local: local
  };
})();

if (typeof module === 'object' && module.exports) module.exports = Pics;
