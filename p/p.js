/* UP:GRADE 학부모 페이지(0.16.0 · 261126 · 설계\261126_학부모페이지_설계안.md 1절)

   학부모가 카톡으로 받은 주소(https://upgrade.machoblue.kr/p/#<열쇠 22자>)를 연다. 로그인 · 설치가 없다.
   · 열쇠는 주소의 # 뒤에 있어 서버 접속 기록에 남지 않는다. 이 파일은 열쇠를 화면 · 저장 칸 · 콘솔 어디에도 적지 않는다
   · 서버 함수 parent_view(열쇠) 하나만 부른다(공개 열쇠). 틀린 열쇠면 빈 값이 오고 한 줄 안내만 낸다
   · 학생 정보는 이 파일에 한 글자도 없다(공개 저장소다). 모두 서버가 돌려준 값으로 그린다
   · 화면 글은 학부모에게 쓰는 합쇼체(설계안 8절 1). 남은 날은 폰 날짜로 센다
   · 0.16.1(261127) 시기 셋 — 시험 전(내신) · 시험 끝나고 3주(직후) · 그 밖(방학)을 폰 날짜로 가려 카드 차례를 바꾼다.
     다시 올리지 않아도 날짜가 지나면 저절로 바뀐다. 새 칸(시험.회차 · 시험.끝날 · 학교시험[].회차 · 방학 · 앱.회차)이 없는 옛 값도 그대로 그린다
   · 0.17.0(261127 기원T 「가독성 좋고 컬러풀하고 입체적으로 · 보카꾹 참고 · 글은 필요한 만큼」) — 판단(시기 · 카드 차례 · 앱 카드 갈래)은
     그대로 두고 그리는 모양만 바꿨다. 카드마다 제 색과 아이콘 · 큰 숫자 · 막대 · 점으로 보이고 글은 줄였다(출결 최근 수업은 색 점)

   그리기(값, 오늘) 는 순수 함수다 — 유닛 시험(node)이 같은 함수를 부른다 */
var ParentView = (function () {
  'use strict';

  var 요일 = '일월화수목금토';
  var 열쇠꼴 = /^[A-Za-z0-9_-]{22}$/;
  var 칸차례 = [['지문', '지문'], ['핵심', '핵심 문장'], ['서술형', '서술형'], ['어법', '어법'], ['단어', '단어']];
  var 과제말 = { O: '다 함', '△': '일부', X: '안 함' };
  var 과제꼴 = { O: 'full', '△': 'half', X: 'empty' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function 수(x) { return typeof x === 'number' && isFinite(x); }
  function 점(x) { return 수(x) ? (Math.round(x * 10) / 10).toString() : ''; }
  function 개(x) { return 수(x) ? x : (Number(x) || 0); }
  function 날(s) {   // 'YYYY-MM-DD' → Date(그 날 0시 · 폰 시각)
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function 날말(s, 요일도) {
    var d = 날(s);
    if (!d) return '';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일' + (요일도 ? '(' + 요일[d.getDay()] + ')' : '');
  }
  function 짧은날(s) { var d = 날(s); return d ? (d.getMonth() + 1) + '/' + d.getDate() : ''; }
  function 주소(u) { return typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : ''; }   // 그림 · PDF 는 https 주소만
  function 시각날(iso) {   // 서버 시각(ISO) → 「11월 20일」(폰 시각)
    if (!iso) return '';
    var t = new Date(iso);
    if (isNaN(t.getTime())) return '';
    return (t.getMonth() + 1) + '월 ' + t.getDate() + '일';
  }
  function 남은날(시험날, 오늘) {
    var d = 날(시험날);
    if (!d) return null;
    var t = new Date(오늘.getFullYear(), 오늘.getMonth(), 오늘.getDate());
    return Math.round((d - t) / 86400000);
  }
  function 시간말(초) {
    초 = 수(초) ? Math.max(0, Math.floor(초)) : 0;
    var 시 = Math.floor(초 / 3600), 분 = Math.floor((초 % 3600) / 60);
    if (!시 && !분) return '';
    return (시 ? 시 + '시간 ' : '') + 분 + '분';
  }
  function 글만(x) { return typeof x === 'string' ? x.trim() : ''; }
  function 줄들(xs) { return (Array.isArray(xs) ? xs : []).map(글만).filter(Boolean); }
  var 다음시험안내 = '다음 시험 일정은 정해지면 알려 드립니다.';

  /* 카드 머리 아이콘 — 24 칸 · 선 굵기 2 · 글자색을 따른다 */
  var 아이콘들 = {
    exam: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    vacation: '<path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    app: '<rect x="6.5" y="2.5" width="11" height="19" rx="3"/><path d="M10.5 18.5h3"/>',
    school: '<path d="M7 4h10v4.5a5 5 0 0 1-10 0z"/><path d="M12 13.5V17M8.5 20.5h7M7 6H4.5A2.5 2.5 0 0 0 7 9.2M17 6h2.5A2.5 2.5 0 0 1 17 9.2"/>',
    mock: '<path d="M4 19.5h16"/><path d="M6 15l4-5 3 3 5-7"/>',
    attend: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.4l2.6 2.6 4.9-5.2"/>',
    goal: '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>'
  };
  function 아이콘(칸) {
    return '<i class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      (아이콘들[칸] || '') + '</svg></i>';
  }
  function 카드(이름, 속, 칸) {
    return '<section class="card c-' + 칸 + '" data-card="' + 칸 + '"><h2>' + 아이콘(칸) + '<span>' + esc(이름) + '</span></h2>' + 속 + '</section>';
  }

  /* 시기 셋 — 시험날이 안 지났으면 내신, 시험 기간 끝날(없으면 시험날)부터 21일까지 직후, 그 밖(시험 없음 포함)은 방학.
     시험날을 못 읽으면 지금 화면(내신) 그대로 둔다 */
  function 시기(v, 오늘) {
    var s = v['시험'];
    if (!s) return '방학';
    var n = 남은날(s['날'], 오늘);
    if (n === null || n >= 0) return '내신';
    var e = 남은날(s['끝날'], 오늘);
    return -(e === null ? n : Math.max(e, n)) <= 21 ? '직후' : '방학';
  }

  /* ── 카드마다 ───────────────────────────────────────────── */
  function 머리(v) {
    var 학 = v['학생'] || {};
    return '<header class="hd"><div class="hd-logo"><img class="logo logo-l" src="../img/logo.png" alt="학문당시스템학원 조은희시스템영어" width="260" height="34">' +
      '<img class="logo logo-d" src="../img/logo-dark.png" alt="" width="260" height="34"></div>' +
      '<h1><span class="hd-school">' + esc(학['학교']) + '</span> <b>' + esc(학['이름']) + '</b> 학생</h1>' +
      (v['기준날'] ? '<p class="asof">' + esc(날말(v['기준날'])) + ' 기준</p>' : '') + '</header>';
  }

  // 「선택형 18~19문항 65점」 → [이름, 문항, 점] · 하나라도 못 읽으면 null(그때는 글 그대로)
  function 배점들(xs) {
    var r = (Array.isArray(xs) ? xs : []).map(function (t) {
      var m = /^(\S+)\s+(.*?)\s*(\d+(?:\.\d+)?)점$/.exec(글만(t));
      return m ? [m[1], m[2], parseFloat(m[3])] : null;
    });
    return r.length && r.every(Boolean) && r.every(function (x) { return x[2] > 0; }) ? r : null;
  }

  function 시험카드(v, 오늘) {   // 내신 때만 부른다 — 시험이 있고 시험날이 안 지났다
    var s = v['시험'];
    var n = 남은날(s['날'], 오늘);
    var dd = n === null ? '' : '<span class="dday" data-dday="' + n + '">' + (n === 0 ? 'D-day' : 'D-' + n) + '</span>';
    var 범위 = (s['범위'] || []).map(function (x, i) {
      return '<span class="t' + (i % 4) + '">' + esc(x['이름']) + ' <b>' + esc(x['지문']) + '</b></span>';
    }).join('');
    var 합 = 수(s['지문합']) && s['지문합'] > 0 ? '<p class="total"><b class="num">' + s['지문합'] + '</b>지문</p>' : '';
    var 배 = 배점들(s['배점']), 배점칸 = '';
    if (배) {
      배점칸 = '<div class="split"><div class="split-bar" role="img" aria-label="' + esc(s['배점'].join(', ')) + '">' + 배.map(function (x, i) {
        return '<i class="s' + (i % 3) + '" style="flex:' + x[2] + ' 1 0"></i>';
      }).join('') + '</div><ul class="split-key">' + 배.map(function (x, i) {
        return '<li class="s' + (i % 3) + '"><i></i><b>' + esc(x[0]) + ' ' + 점(x[2]) + '점</b>' + (x[1] ? '<span>' + esc(x[1]) + '</span>' : '') + '</li>';
      }).join('') + '</ul></div>';
    } else if ((s['배점'] || []).length) {
      배점칸 = '<p class="mini"><span>문항과 배점</span>' + s['배점'].map(esc).join('<br>') + '</p>';
    }
    var 경향 = (s['경향'] || []).length ? '<div class="tips"><p class="k">학교 시험 특징</p><ul>' + s['경향'].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '';
    return 카드('다가오는 시험',
      '<div class="exam-top"><div><p class="lead">' + esc(s['이름']) + '</p><p class="sub">' + esc(날말(s['날'], true)) + '</p></div>' + dd + '</div>' +
      (합 || 범위 ? '<div class="range">' + 합 + (범위 ? '<div class="tags">' + 범위 + '</div>' : '') + '</div>' : '') +
      배점칸 +
      (s['기간'] ? '<p class="mini"><span>시험 기간</span>' + esc(s['기간']) + '</p>' : '') +
      (s['더함'] ? '<p class="mini"><span>함께 공부할 자료</span>' + esc(s['더함']) + '</p>' : '') + 경향, 'exam');
  }

  /* 방학 때 맨 위 — 「요즘 학원 수업」 + 다음 시험. 방학 칸이 없거나 다 비면 지금처럼 「다가오는 시험」에 한 줄만 */
  function 방학카드(v) {
    var b = v['방학'] && typeof v['방학'] === 'object' ? v['방학'] : {};
    var 수업 = 글만(b['수업']), 기간 = 글만(b['기간']), 배움 = 줄들(b['배우는것']), 다음 = 줄들(b['다음시험']);
    if (!수업 && !기간 && !배움.length && !다음.length) return 카드('다가오는 시험', '<p class="empty">' + 다음시험안내 + '</p>', 'exam');
    return 카드('요즘 학원 수업',
      (수업 ? '<p class="lead">' + esc(수업) + '</p>' : '') +
      (기간 ? '<p class="sub">' + esc(기간) + '</p>' : '') +
      (배움.length ? '<ul class="learn">' + 배움.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<dl><div class="say next" data-next><dt>다음 시험</dt>' +
      (다음.length ? 다음.map(function (x) { return '<dd>' + esc(x) + '</dd>'; }).join('') : '<dd class="empty">' + 다음시험안내 + '</dd>') +
      '</div></dl>', 'vacation');
  }

  /* 앱 카드 — 가입 안 함 → 방학 판이 앱에 있음 → 내신 → 직후 → 방학(방학 판 없음) 차례로 가린다.
     앱.회차 는 앱에 공개된 판의 회차 이름들이다(옛 서버면 없다) */
  function 앱카드(v, 때) {
    var a = v['앱'] || {}, s = v['시험'] || {};
    if (!a['가입']) return 카드('복습 앱 공부 기록', '<p class="empty" data-app="none">아직 복습 앱에 가입하지 않았습니다.</p>', 'app');
    var 회차 = Array.isArray(a['회차']) ? a['회차'].map(function (c) { return String(c); }) : null;
    var 막대 = 앱막대(a);
    if (회차 && 회차.some(function (c) { return c.indexOf('방학') >= 0; })) {
      return 카드('복습 앱 공부 기록', (막대 ? '<p class="cap" data-app="break">방학 자료 가운데 한 번 이상 확인한 것</p>' + 막대 : '') + 앱숫자(a), 'app');
    }
    if (때 === '직후') {
      return 막대 ? 카드('복습 앱 공부 기록', '<p class="cap" data-app="after">' + esc(글만(s['이름']) || '이번 시험') + ' 준비 때 한 번 이상 확인한 것</p>' + 막대, 'app') : '';
    }
    if (때 === '방학') {
      var 지난회차 = 글만(s['회차']);
      var 새판 = !!회차 && 회차.length > 0 && (!v['시험'] || (!!지난회차 && 회차.indexOf(지난회차) < 0));   // 다음 시험 판이 먼저 올라왔다(시험 정보가 아직 없으면 공개 판이 곧 다음 시험 판이다)
      if (!새판) return 카드('복습 앱 공부 기록', '<p class="empty" data-app="wait">방학 동안 공부할 자료가 앱에 올라오면 이곳에서 공부 기록을 보실 수 있습니다.</p>', 'app');
    }
    var 위 = 막대 ? '<p class="cap">이번 시험 자료 가운데 한 번 이상 확인한 것</p>' + 막대
      : '<p class="empty">이번 시험 복습 자료가 아직 올라오지 않았습니다.</p>';
    return 카드('복습 앱 공부 기록', 위 + 앱숫자(a), 'app');
  }

  function 앱막대(a) {   // 다섯 자료가 저마다 제 색 막대 · 오른쪽에 퍼센트를 크게
    var 확인 = a['확인'] || {}, 막대 = '';
    칸차례.forEach(function (c, k) {
      var x = 확인[c[0]];
      if (!x || !수(x[1]) || x[1] <= 0) return;
      var n = 수(x[0]) ? Math.max(0, Math.min(Math.floor(x[0]), x[1])) : 0, 퍼 = Math.round(n / x[1] * 100);
      막대 += '<div class="meter m' + k + '" data-meter="' + esc(c[0]) + '"><div class="meter-h"><span>' + esc(c[1]) + '</span>' +
        '<b><em>' + 퍼 + '%</em><small>' + n + ' / ' + x[1] + '</small></b></div>' +
        '<div class="track" role="img" aria-label="' + esc(c[1]) + ' ' + x[1] + '개 가운데 ' + n + '개"><i style="width:' + 퍼 + '%"></i></div></div>';
    });
    return 막대 ? '<div class="meters">' + 막대 + '</div>' : '';
  }

  function 앱숫자(a) {   // 이번 주 공부한 날(일곱 칸) · 앱으로 공부한 시간 · 마지막으로 앱을 연 날
    var 시간 = 시간말(a['공부초']), 마지막 = 시각날(a['마지막']);
    var 날수 = 수(a['이번주']) ? a['이번주'] : 0, 칸 = '';
    for (var i = 0; i < 7; i++) 칸 += '<i' + (i < 날수 ? ' class="on"' : '') + '></i>';
    return '<dl class="stats">' +
      '<div class="st week"><dt>이번 주 공부한 날</dt><dd><b class="num">' + 날수 + '</b>일<span class="dots" aria-hidden="true">' + 칸 + '</span></dd></div>' +
      '<div class="st"><dt>앱으로 공부한 시간</dt><dd>' + (시간 ? '<b class="num">' + esc(시간) + '</b>' : '기록 없음') + '</dd></div>' +
      '<div class="st wide"><dt>마지막으로 앱을 연 날</dt><dd>' + (마지막 ? '<b>' + esc(마지막) + '</b>' : '아직 열지 않았습니다') + '</dd></div>' +
      '</dl>';
  }

  /* 학교 시험 점수 — 직후에는 늘 세운다. 방금 끝난 시험(시험.회차)의 줄이 없으면 맨 위에 올려 드린다는 한 줄을 단다
     (회차가 없는 옛 값은 견주지 않고, 목록이 비었을 때만 단다) */
  function 학교시험카드(v, 때) {
    var 목록 = v['학교시험'] || [], s = v['시험'] || {}, 끝난회차 = 글만(s['회차']);
    var 기다림 = 때 === '직후' && (!목록.length || (!!끝난회차 && !목록.some(function (x) { return x && x['회차'] === 끝난회차; })))
      ? '<div class="score" data-score-wait><p class="empty">' + esc(글만(s['이름']) || '이번 시험') + ' 결과는 성적 분석지가 나오는 대로 이곳에 올려 드립니다.</p></div>'
      : '';
    if (!목록.length && !기다림) return '';
    var 속 = 기다림 + 목록.map(function (x, i) {
      var 만 = x['만점'] || 100, 있음 = 수(x['총점']);
      var 총 = 있음 ? '<b class="num">' + 점(x['총점']) + '점 <small>/ ' + 점(만) + '점</small></b>' : '<b><small>점수 기록 없음</small></b>';
      var 띠 = 있음 && 수(만) && 만 > 0
        ? '<div class="track score-bar" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, x['총점'] / 만 * 100)).toFixed(1) + '%"></i></div>' : '';
      var 면 = (x['면'] || []).map(주소).filter(Boolean), pdf = 주소(x['pdf']);
      var 보기 = 면.length
        ? '<button class="btn full" type="button" data-act="pages" data-i="' + i + '" aria-expanded="false">성적 분석지 보기</button>' +
          '<div class="pages" id="pages-' + i + '" hidden>' +
          면.map(function (u, j) { return '<img alt="성적 분석지 ' + (j + 1) + '면" data-src="' + esc(u) + '" loading="lazy" width="1240" height="1754">'; }).join('') +
          (pdf ? '<a class="btn full" href="' + esc(pdf) + '" target="_blank" rel="noopener noreferrer">PDF로 받기</a>' : '') + '</div>'
        : '';
      return '<div class="score" data-score="' + i + '"><div class="score-h"><span>' + esc(x['이름']) + '</span>' + 총 + '</div>' + 띠 + 보기 + '</div>';
    }).join('');
    return 카드('학교 시험 점수', 속, 'school');
  }

  // 아래 이름 너비 어림(글자 크기 12 · 한글 12 · 띄어쓰기 3.6 · 그 밖 7.2 — 조금 넉넉하게 잡는다)
  function 이름너비(s) {
    return String(s == null ? '' : s).split('').reduce(function (w, ch) {
      return w + (/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/.test(ch) ? 12 : ch === ' ' ? 3.6 : 7.2);
    }, 0);
  }

  function 꺾은선(회들) {
    var n = 회들.length, W = 320, 왼 = 14, 오 = 14, 너비 = W - 왼 - 오;
    function x(i) { return n === 1 ? 왼 + 너비 / 2 : 왼 + 너비 * i / (n - 1); }
    function 끝(i) { return n > 1 && i === 0 ? 'start' : n > 1 && i === n - 1 ? 'end' : 'middle'; }
    // 회가 일곱 넘거나 이웃 이름이 6 안쪽으로 붙으면(「최종 1회 · 최종 2회」처럼 긴 이름) 아래 이름을 두 줄로 엇갈린다
    var 칸 = 회들.map(function (r, i) {
      var w = 이름너비(r['이름']), a = 끝(i);
      return a === 'start' ? [x(i), x(i) + w] : a === 'end' ? [x(i) - w, x(i)] : [x(i) - w / 2, x(i) + w / 2];
    });
    var 두줄 = n > 6 || 칸.some(function (c, i) { return i > 0 && 칸[i - 1][1] + 6 > c[0]; });
    var H = 두줄 ? 164 : 150, 위 = 24, 아래 = 두줄 ? 44 : 30, 높이 = H - 위 - 아래;
    function y(v) { return 위 + 높이 * (1 - Math.max(0, Math.min(100, v)) / 100); }
    var 점선 = 회들.filter(function (r) { return 수(r['반평균']); }).length === n && n > 1
      ? '<polyline class="avg" points="' + 회들.map(function (r, i) { return x(i).toFixed(1) + ',' + y(r['반평균']).toFixed(1); }).join(' ') + '"/>' : '';
    var 한점평균 = n === 1 && 수(회들[0]['반평균']) ? '<line class="avg" x1="' + 왼 + '" x2="' + (W - 오) + '" y1="' + y(회들[0]['반평균']).toFixed(1) + '" y2="' + y(회들[0]['반평균']).toFixed(1) + '"/>' : '';
    var 선 = n > 1 ? '<polyline class="ln" points="' + 회들.map(function (r, i) { return x(i).toFixed(1) + ',' + y(r['점수']).toFixed(1); }).join(' ') + '"/>' : '';
    var 면 = n > 1 ? '<polygon class="area" points="' + x(0).toFixed(1) + ',' + (H - 아래) + ' ' +
      회들.map(function (r, i) { return x(i).toFixed(1) + ',' + y(r['점수']).toFixed(1); }).join(' ') + ' ' + x(n - 1).toFixed(1) + ',' + (H - 아래) + '"/>' : '';
    // 점수 글이 반 평균 점선에 겹치면 점 아래로 내린다(아래가 가로줄에 닿으면 그대로 위)
    function 글y(r) {
      var py = y(r['점수']), 위y = py - 9;
      if (!수(r['반평균'])) return 위y;
      var ay = y(r['반평균']);
      return ay > 위y - 13 && ay < py + 2 && py + 17 < H - 아래 - 1 ? py + 17 : 위y;
    }
    var 점들 = 회들.map(function (r, i) {
      return '<circle class="dot' + (i === n - 1 ? ' last' : '') + '" cx="' + x(i).toFixed(1) + '" cy="' + y(r['점수']).toFixed(1) + '" r="' + (i === n - 1 ? 5 : 4) + '"/>' +
        '<text class="v" x="' + x(i).toFixed(1) + '" y="' + 글y(r).toFixed(1) + '" text-anchor="middle">' + esc(점(r['점수'])) + '</text>' +
        '<text x="' + x(i).toFixed(1) + '" y="' + (두줄 && i % 2 ? H - 4 : 두줄 ? H - 20 : H - 8) + '" text-anchor="' + 끝(i) + '">' + esc(r['이름']) + '</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' +
      esc(회들.map(function (r) { return r['이름'] + ' ' + 점(r['점수']) + '점'; }).join(', ')) + '">' +
      면 + '<line class="axis" x1="' + 왼 + '" x2="' + (W - 오) + '" y1="' + (H - 아래) + '" y2="' + (H - 아래) + '"/>' +
      점선 + 한점평균 + 선 + 점들 + '</svg>';
  }

  function 실전카드(v) {
    var 묶음 = (v['실전'] || []).filter(function (g) { return (g['회'] || []).length; });
    if (!묶음.length) return 카드('학원 실전 모의고사', '<p class="empty" data-mock="none">채점한 실전 모의고사가 아직 없습니다.</p>', 'mock');
    var 평균있음 = 묶음.some(function (g) { return g['회'].some(function (r) { return 수(r['반평균']); }); });
    return 카드('학원 실전 모의고사',
      묶음.map(function (g) { return '<div class="chart"><h3>' + esc(g['회차']) + ' 대비</h3>' + 꺾은선(g['회']) + '</div>'; }).join('') +
      '<div class="legend"><span><i></i>우리 아이 점수(100점 만점)</span>' + (평균있음 ? '<span><i class="d"></i>반 평균</span>' : '') + '</div>' +
      '<p class="note">학원 실전 모의고사는 학교 시험보다 어렵게 냅니다.</p>', 'mock');
  }

  /* 출결 · 과제 — 숫자 셋은 색 띠 하나와 색 점 셈으로, 최근 수업은 날짜 아래 색 점 두 개(출결 · 과제)로 보인다 */
  function 띠(목록) {   // [[이름, 수, 꼴], …] → 수만큼 너비를 나눠 가진 색 띠
    if (!목록.some(function (x) { return x[1] > 0; })) return '<div class="stack" aria-hidden="true"></div>';
    return '<div class="stack" aria-hidden="true">' + 목록.filter(function (x) { return x[1] > 0; }).map(function (x) {
      return '<i class="' + x[2] + '" style="flex:' + x[1] + ' 1 0"></i>';
    }).join('') + '</div>';
  }
  function 셈(목록) {
    return '<p class="counts">' + 목록.map(function (x) { return '<span class="' + x[2] + '"><i></i>' + esc(x[0]) + ' <b>' + x[1] + '</b></span>'; }).join('') + '</p>';
  }

  function 출결카드(v) {
    var c = v['출결'];
    if (!c) return '';
    var 달 = c['달'] || {}, 모 = c['모음'] || {};
    var 달출 = [['출석', 개(달['출석']), 'ok'], ['지각', 개(달['지각']), 'late'], ['결석', 개(달['결석']), 'miss']];
    var 달과 = [['다 함', 개(달['다함']), 'ok'], ['일부', 개(달['일부']), 'late'], ['안 함', 개(달['안함']), 'miss']];
    var 모출 = [['출석', 개(모['출석']), 'ok'], ['지각', 개(모['지각']), 'late'], ['결석', 개(모['결석']), 'miss']];
    var 날들 = (c['최근'] || []).slice().reverse().map(function (r) {   // 왼쪽이 오래된 날 · 오른쪽 끝이 가장 최근
      var 출 = r['출결'] || '', 꼴 = 출 === '출석' ? 'ok' : 출 === '지각' ? 'late' : 출 === '결석' ? 'miss' : 'na';
      return '<li aria-label="' + esc(짧은날(r['날']) + ' ' + (출 || '출결 기록 없음') + ' · 과제 ' + (과제말[r['과제']] || '기록 없음')) + '">' +
        '<span class="d">' + esc(짧은날(r['날'])) + '</span><i class="att ' + 꼴 + '"></i><i class="hw ' + (과제꼴[r['과제']] || 'na') + '"></i></li>';
    }).join('');
    return 카드('학원 출결 · 과제',
      '<div class="att-grid">' +
      '<div class="box"><p class="k">' + esc(달['월']) + '월 수업</p><p class="big"><b class="num">' + 개(달['수업']) + '</b>회</p>' + 띠(달출) + 셈(달출) + '</div>' +
      '<div class="box"><p class="k">' + esc(달['월']) + '월 과제</p><p class="big"><b class="num">' + 개(달['다함']) + '</b>번 다 함</p>' + 띠(달과) + 셈(달과) + '</div>' +
      '</div>' +
      (날들 ? '<div class="recent"><p class="k">최근 수업</p><ol class="days">' + 날들 + '</ol>' +
        '<p class="key"><span><i class="att ok"></i>출석</span><span><i class="att late"></i>지각</span><span><i class="att miss"></i>결석</span>' +
        '<span><i class="hw full"></i>과제 다 함</span><span><i class="hw half"></i>일부</span><span><i class="hw empty"></i>안 함</span></p></div>' : '') +
      '<div class="since"><p class="k">' + esc(날말(모['처음'])) + '부터 <b>' + 개(모['수업']) + '회</b></p>' + 띠(모출) + 셈(모출) + '</div>' +
      '<p class="note">학원 기록 ' + esc(날말(c['기준'])) + ' 기준입니다.</p>', 'attend');
  }

  function 한마디카드(v) {
    var 목 = v['목표'] || '', 말 = v['한마디'] || '';
    if (!목 && !말) return '';
    return 카드('목표와 선생님 한마디', '<dl>' +
      (목 ? '<div class="say goal"><dt>학생이 정한 목표</dt><dd>' + esc(목) + '</dd></div>' : '') +
      (말 ? '<div class="say talk"><dt>선생님 한마디</dt><dd>' + esc(말) + '</dd></div>' : '') + '</dl>', 'goal');
  }

  function 꼬리(테마) {
    return '<footer class="foot"><p>궁금하신 점은 선생님께 카톡으로 알려 주세요.</p>' +
      '<button class="btn" type="button" data-act="theme">' + (테마 === 'dark' ? '밝은 화면으로 보기' : '어두운 화면으로 보기') + '</button>' +
      '<div class="sig"><img class="logo-l" src="../img/logo.png" alt="학문당시스템학원 조은희시스템영어" width="153" height="20">' +
      '<img class="logo-d" src="../img/logo-dark.png" alt="" width="153" height="20"></div></footer>';
  }

  function 그리기(v, 오늘, 테마) {
    오늘 = 오늘 || new Date();
    var 때 = 시기(v, 오늘), 앱글 = 앱카드(v, 때), 뒤 = 실전카드(v) + 출결카드(v) + 한마디카드(v) + 꼬리(테마);
    if (때 === '내신') return 머리(v) + 시험카드(v, 오늘) + 앱글 + 학교시험카드(v, 때) + 뒤;
    if (때 === '직후') return 머리(v) + 학교시험카드(v, 때) + 앱글 + 뒤;
    return 머리(v) + 방학카드(v) + 앱글 + 학교시험카드(v, 때) + 뒤;
  }

  var 틀린주소 = '주소가 바뀌었거나 맞지 않습니다. 선생님께 새 주소를 받아 주세요.';
  var 끊김 = '인터넷 연결이 불안정해 불러오지 못했습니다.';

  function 열쇠(hash) {
    var k = String(hash || '').replace(/^#/, '');
    return 열쇠꼴.test(k) ? k : '';
  }

  return { 그리기: 그리기, 시기: 시기, 열쇠: 열쇠, 남은날: 남은날, 틀린주소: 틀린주소, 끊김: 끊김, esc: esc };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ParentView;
} else {
  (function () {
    'use strict';
    var 판 = document.getElementById('pg');

    function 테마() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
    function 테마바꾸기() {
      var t = 테마() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', t);
      var m = document.querySelector('meta[name="theme-color"]'), c = document.querySelector('meta[name="color-scheme"]');
      if (m) m.content = t === 'dark' ? '#17120D' : '#FDFAF2';
      if (c) c.content = t;
      try { localStorage.setItem('upgrade-parent-theme', t); } catch (e) { /* 폰에 못 적으면 이번만 */ }
      var b = document.querySelector('[data-act="theme"]');
      if (b) b.textContent = t === 'dark' ? '밝은 화면으로 보기' : '어두운 화면으로 보기';
    }
    function 다됨() { document.body.setAttribute('data-ready', '1'); }
    function 안내(말, 다시) {
      판.innerHTML = '<div class="bad" data-state="' + (다시 ? 'net' : 'bad') + '"><p>' + ParentView.esc(말) + '</p>' +
        (다시 ? '<button class="btn pri" type="button" data-act="retry">다시 불러오기</button>' : '') + '</div>';
      다됨();
    }

    async function 불러오기() {
      var k = ParentView.열쇠(location.hash);
      if (!k) return 안내(ParentView.틀린주소, false);
      var r;
      try {
        r = await fetch(CONFIG.url + '/rest/v1/rpc/parent_view', {
          method: 'POST', cache: 'no-store', referrerPolicy: 'no-referrer',
          headers: { apikey: CONFIG.key, 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ p_key: k })
        });
      } catch (e) {
        return 안내(ParentView.끊김, true);
      }
      if (!r.ok) return 안내(r.status >= 500 || r.status === 429 ? ParentView.끊김 : ParentView.틀린주소, r.status >= 500 || r.status === 429);
      var v = null;
      try { v = await r.json(); } catch (e) { v = null; }
      if (!v || typeof v !== 'object' || !v['학생']) return 안내(ParentView.틀린주소, false);
      판.innerHTML = ParentView.그리기(v, new Date(), 테마());
      if (v['학생'] && v['학생']['이름']) document.title = v['학생']['이름'] + ' 학생 학습 현황';
      다됨();
    }

    판.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'theme') return 테마바꾸기();
      if (act === 'retry') { 판.innerHTML = '<p class="wait">불러오는 중입니다</p>'; return 불러오기(); }
      if (act === 'pages') {
        var box = document.getElementById('pages-' + b.getAttribute('data-i'));
        if (!box) return;
        var 열림 = box.hasAttribute('hidden');
        if (열림) {
          box.querySelectorAll('img[data-src]').forEach(function (im) { im.src = im.getAttribute('data-src'); im.removeAttribute('data-src'); });
          box.removeAttribute('hidden');
        } else {
          box.setAttribute('hidden', '');
        }
        b.setAttribute('aria-expanded', 열림 ? 'true' : 'false');
        b.textContent = 열림 ? '성적 분석지 접기' : '성적 분석지 보기';
      }
    });
    window.addEventListener('hashchange', function () { 판.innerHTML = '<p class="wait">불러오는 중입니다</p>'; 불러오기(); });
    불러오기();
  })();
}
