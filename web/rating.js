// Korean age rating on the first screen (Game Industry Promotion Act art. 33; decree table 3: top right, 3 seconds or more).
// Only for players in Korea or with Korean among their browser's languages. Takes no clicks, keys or focus from the game.
// data-while = the title screen: the mark is up as long as it shows. Without it the mark leaves at the first press. Never before 3 s of being seen.
(() => {
  const me = document.currentScript, d = me.dataset, dir = me.src.replace(/[^/]*$/, '');
  let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
  if (zone !== 'Asia/Seoul' && ![...(navigator.languages || []), navigator.language || ''].some(l => /^ko\b/i.test(l))) return;
  const GRADE = { all: '전체이용가', 12: '12세이용가', 15: '15세이용가' }, KIND = { violence: '폭력성', fear: '공포', drug: '약물' };
  const kinds = (d.content || '').split(' ').filter(Boolean), css = (e, s) => Object.assign(e.style, s), make = t => document.createElement(t);
  function up() {
    const box = make('div'), row = make('div'), text = make('div'), pics = [];
    box.id = 'kr-rating'; box.lang = 'ko'; box.setAttribute('role', 'note');
    for (const [f, alt] of [[d.grade, GRADE[d.grade]], ...kinds.map(k => [k, KIND[k]])]) { const i = make('img'); i.alt = alt; i.src = dir + 'rating-' + f + '.png'; css(i, { display: 'block', width: 'auto', maxWidth: 'none', margin: '0', border: '0' }); pics.push(i); row.append(i); }
    const line = (...a) => { const s = make('div'); s.textContent = a.join(' · '); css(s, { whiteSpace: 'nowrap' }); text.append(s); };
    line(d.name, '리서치에이아이'); line([GRADE[d.grade], ...kinds.map(k => KIND[k])].join(', '), '등급분류번호 ' + d.no); line('제작 ' + d.made, '게임제작업 등록번호 제2026-000062호');
    css(box, { position: 'fixed', zIndex: '2147483000', pointerEvents: 'none', userSelect: 'none', transition: 'opacity .25s', opacity: '1' });
    css(row, { display: 'flex', gap: '4px', justifyContent: 'flex-end' });
    css(text, { marginTop: '5px', padding: '3px 7px 4px', borderRadius: '5px', background: 'rgba(0,0,0,.62)', color: '#fff', textAlign: 'right', letterSpacing: '0', textShadow: 'none', textTransform: 'none' });
    box.append(row, text); document.body.append(box);
    const place = () => {
      const small = Math.min(innerWidth, innerHeight) < 560, under = d.below && document.querySelector(d.below), r = under && under.getBoundingClientRect();
      for (const i of pics) i.style.height = small ? '56px' : '92px';
      css(text, { font: '400 ' + (small ? 10 : 11) + 'px/1.4 "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif' });
      box.style.top = 'calc(' + Math.round(r && r.height ? r.bottom + 6 : 10) + 'px + env(safe-area-inset-top, 0px))'; box.style.right = 'calc(10px + env(safe-area-inset-right, 0px))';
    };
    let seen = 0, last = 0, was = false, pressed = false;
    const title = () => { const e = document.querySelector(d.while); return !!e && !e.hidden && e.getClientRects().length > 0; };
    const press = () => { pressed = true; };
    addEventListener('pointerdown', press, true); addEventListener('keydown', press, true);
    const tick = () => {
      const now = performance.now(), ready = !document.hidden && pics.every(i => i.complete);
      if (ready && was) seen += Math.min(now - last, 400); last = now; was = ready;   // counts only time that was visible from end to end
      const show = seen < 3100 || (d.while ? title() : !pressed);
      if (show !== (box.style.opacity === '1')) box.style.opacity = show ? '1' : '0';
      place();
      if (!show && !d.while) { clearInterval(timer); setTimeout(() => box.remove(), 300); }
    };
    place(); last = performance.now(); const timer = setInterval(tick, 200); addEventListener('resize', place);
  }
  if (document.body) up(); else addEventListener('DOMContentLoaded', up);
})();
