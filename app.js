// =====================================================================
// app.js — 앱의 "두뇌" 파일 (JavaScript)
// ---------------------------------------------------------------------
// index.html이 "무엇이 화면에 있는지"(뼈대), style.css가 "어떻게 생겼는지"(옷)라면,
// 이 파일은 "버튼을 누르면 무슨 일이 일어나는지"(행동)를 정해요.
//
// 기능: 폴더 · PDF 보기 · 펜 · 선택/메모 · 저장/삭제 · 번역(오픈소스)
// (폴더·논문·펜 선·메모는 폰 안에 자동 저장돼요. 맨 아래 "저장" 부분 참고)
//
// 읽는 법: "//" 뒤에 있는 글은 설명(주석)이라서 컴퓨터는 무시해요.
// =====================================================================
{
// PDF.js(PDF를 그림으로 그려주는 도구)에게 "무거운 계산은 이 파일에서 해"라고 알려줌
pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

// S = 앱이 기억하는 모든 것 (폴더 목록, 지금 보고 있는 폴더, 지금 보고 있는 논문)
const S = { folders: [], folder: null, paper: null };
// 아이콘 한 개 (index.html 맨 위 아이콘 모음에서 이름으로 꺼내 씀)
const ic = name => `<svg class="ic"><use href="#i-${name}"/></svg>`;
let uid = 0; // 예전 번호표(1, 2, 3 …) — 26.12.5.3부터 폴더·논문·메모도 newId()(만든 시각 + 무작위 글자)를 씀
// → 기기 여러 대에서 따로 만들어도 번호가 겹치지 않게 (구글 드라이브로 맞출 때 필요)
// $('#이름') = HTML에서 id가 "이름"인 부분을 찾아오는 짧은 별명
const $ = s => document.querySelector(s);
// esc = 파일 이름에 < > 같은 특수문자가 있어도 화면이 깨지지 않게 바꿔주는 장치
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 화면 이동 ----------
// 화면은 3개(폴더 목록 / 폴더 안 / 논문 읽기)이고, 한 번에 하나만 보여요.
// 주소 끝의 #표시(예: #folder-1)로 지금 어느 화면인지 구분해요.
// 이렇게 하면 갤럭시의 뒤로가기 버튼을 눌렀을 때 이전 화면으로 돌아가요.
const go = h => { location.hash = h; };
// 설정은 어느 화면에서든 열 수 있음 (26.11.7.8): 주소 끝에 "~set"을 붙여 지금 화면 위에 설정을 덮어 보여 줌
// → 닫으면(뒤로) 보던 화면이 그대로 남아 있음 (논문을 다시 열지 않아서 읽던 위치·확대도 그대로)
let shown = null; // 지금 바탕에 보이는 화면의 주소 (home, folder-3, paper-5)
function route() {
  let h = location.hash.slice(1) || 'home';
  if (h === 'settings') return go('home~set'); // 예전 주소
  const set = h.endsWith('~set');
  if (set) h = h.slice(0, -4) || 'home';
  $('#settings').hidden = !set;
  if (set) showSettings();
  if (h === shown) return; // 바탕 화면은 그대로 두고 설정만 열고 닫음
  shown = h;
  for (const s of document.querySelectorAll('.screen:not(#settings)')) s.hidden = true;
  $('#selBar').hidden = true;
  if (h.startsWith('folder-')) {
    S.folder = S.folders.find(f => 'folder-' + f.id === h);
    if (!S.folder) return go('home');
    showFolder();
  } else if (h.startsWith('paper-')) {
    S.paper = S.folder && S.folder.papers.find(p => 'paper-' + p.id === h);
    if (!S.paper) return go('home');
    showReader();
  } else showHome();
}
addEventListener('hashchange', route);
for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => history.back();

// ---------- 화면 1: 폴더 목록 ----------
function showHome() {
  $('#home').hidden = false;
  const total = S.folders.reduce((a, f) => a + f.papers.length, 0);
  $('#homeLead').textContent = S.folders.length ? `폴더 ${S.folders.length}개 · 논문 ${total}편` : '';
  // 폴더 = 카드 한 장 (아이콘 · 이름 · 논문 수 · 오른쪽 위 ⚙)
  $('#folderList').innerHTML = S.folders.length
    ? S.folders.map((f, i) => `<div class="card" data-f="${f.id}" style="--tone:var(--tone${i % 4})">
        <span class="tile">${ic('folder')}</span>
        <span class="name">${esc(f.name)}</span>
        <span class="count">논문 ${f.papers.length}편</span>
        <button class="gear" data-menuf="${f.id}" aria-label="폴더 설정">${ic('gear')}</button></div>`).join('')
      + `<button class="card add" id="addCard">${ic('plus')}<span>새 폴더</span></button>`
    : `<div class="empty"><span class="tile big">${ic('book')}</span>
        <b>논문 공부를 시작해 볼까요?</b><span>주제별로 폴더를 만들고 논문 PDF를 넣어 보세요.</span>
        <button class="btn primary" id="addCard">${ic('plus')}<span>첫 폴더 만들기</span></button></div>`;
}
$('#folderList').onclick = e => {
  const g = e.target.closest('[data-menuf]');
  if (g) return folderMenu(S.folders.find(x => x.id == g.dataset.menuf)); // ⚙ → 폴더 설정 메뉴
  const el = e.target.closest('[data-f]');
  if (el) go('folder-' + el.dataset.f);
};
// 새 폴더: 위쪽 [+ 새 폴더] 버튼이나 목록 끝 카드 → 이름 입력 창
async function newFolder() {
  const name = await askName('새 폴더 이름 (예: 모터 열관리)', '');
  if (!name) return;
  S.folders.push({ id: newId(), name, papers: [] });
  save();
  showHome();
}
$('#newFolderBtn').onclick = newFolder;
$('#home').addEventListener('click', e => { if (e.target.closest('#addCard')) newFolder(); });

// ---------- 화면 2: 폴더 안 논문 목록 ----------
function showFolder() {
  $('#folder').hidden = false;
  $('#folderTitle').textContent = S.folder.name;
  const ps = S.folder.papers;
  $('#folderLead').textContent = ps.length ? `논문 ${ps.length}편` : '';
  // 논문 = 한 줄 (아이콘 · 이름 · 번역 스위치 · ⚙)
  $('#paperList').innerHTML = ps.length
    ? ps.map(p => `<div class="item" data-p="${p.id}"><span class="tile">${ic('doc')}</span>
        <span class="name">${esc(p.name)}</span>
        ${p.kind === 'docx' ? '<span class="kindtag">워드</span>'
          : `<button class="switch" data-toggle="${p.id}" aria-pressed="${!!p.translate}"><i></i><span>${p.translate ? '번역 켬' : '번역 끔'}</span></button>`}
        <button class="gear" data-menup="${p.id}" aria-label="논문 설정">${ic('gear')}</button></div>`).join('')
    : `<div class="empty"><span class="tile big">${ic('doc')}</span>
        <b>아직 논문이 없어요</b><span>오른쪽 위 <b>논문 추가</b>로 PDF나 워드(.docx) 파일을 넣어 보세요.</span></div>`;
}
$('#paperList').onclick = e => {
  const g = e.target.closest('[data-menup]');
  if (g) return paperMenu(S.folder.papers.find(x => x.id == g.dataset.menup)); // ⚙ → 논문 설정 메뉴
  const t = e.target.closest('[data-toggle]');
  if (t) { // 번역 설정은 나중에도 바꿀 수 있음
    const p = S.folder.papers.find(x => x.id == t.dataset.toggle);
    p.translate = !p.translate;
    save();
    return showFolder();
  }
  const el = e.target.closest('[data-p]');
  if (el) go('paper-' + el.dataset.p);
};

// =====================================================================
// ⚙ 설정 메뉴: 폴더·논문마다 이름 수정 · 복사 · 삭제
// (공유·다운로드는 다음 업데이트에서 이 메뉴에 추가돼요)
// =====================================================================
// 아래에서 올라오는 선택 창. items = [{label, run, danger}]
function openMenu(title, items, onCancel) {
  $('#menuTitle').textContent = title;
  $('#menuList').innerHTML = items.map((it, i) =>
    `<button class="menubtn${it.danger ? ' danger' : ''}" data-mi="${i}">${it.ic ? ic(it.ic) : ''}<span>${it.label}</span></button>`).join('')
    + '<button class="menubtn cancel" data-mi="x"><span>닫기</span></button>';
  $('#menuSheet').hidden = false;
  $('#menuSheet').onclick = e => {
    const b = e.target.closest('[data-mi]');
    if (!b && e.target !== $('#menuSheet')) return;
    $('#menuSheet').hidden = true; // 바깥(어두운 곳)을 눌러도 닫힘
    if (b && b.dataset.mi !== 'x') items[+b.dataset.mi].run();
    else onCancel?.(); // 닫기 또는 바깥을 누름
  };
}
// 여러 개 중 하나 고르기 → 고른 값, 닫으면 null
const choose = (title, opts) => new Promise(res =>
  openMenu(title, opts.map(o => ({ label: o.label, ic: o.ic, run: () => res(o.v) })), () => res(null)));
// 이름 입력 창. 확인을 누르면 새 이름, 취소면 null
function askName(title, value) {
  $('#nameTitle').textContent = title;
  $('#nameInput').value = value;
  $('#nameSheet').hidden = false;
  $('#nameInput').focus();
  $('#nameInput').select();
  return new Promise(res => {
    const done = v => { $('#nameSheet').hidden = true; res(v); };
    $('#nameOk').onclick = () => { const v = $('#nameInput').value.trim(); v ? done(v) : toast('이름을 적어 주세요'); };
    $('#nameCancel').onclick = () => done(null);
    $('#nameInput').onkeydown = e => { if (e.key === 'Enter') $('#nameOk').click(); };
  });
}
// 복사본 이름: "이름 (복사)", 이미 있으면 "이름 (복사 2)" …
function copyName(name, taken) {
  let n = `${name} (복사)`, i = 2;
  while (taken.includes(n)) n = `${name} (복사 ${i++})`;
  return n;
}
// 논문 하나를 통째로 복제: 펜 선·메모·번역·형광펜 정보까지 + PDF 파일도 새 번호로 따로 저장
async function clonePaper(p, name) {
  const { data, undo, ...rest } = p;
  const c = structuredClone(rest);
  c.id = newId();
  c.name = name;
  const pdf = data || await getPdf(p.id);
  if (pdf) await savePdf(c.id, pdf.slice(0));
  return c;
}

function folderMenu(f) {
  openMenu(f.name, [
    { ic: 'edit', label: '이름 수정', run: async () => {
      const v = await askName('폴더 이름 수정', f.name);
      if (v) { f.name = v; save(); showHome(); }
    } },
    { ic: 'copy', label: '복사', run: async () => {
      toast('복사하는 중…');
      const c = { id: newId(), name: copyName(f.name, S.folders.map(x => x.name)), papers: [] };
      for (const p of f.papers) c.papers.push(await clonePaper(p, p.name));
      S.folders.splice(S.folders.indexOf(f) + 1, 0, c); // 원래 폴더 바로 아래에 놓음
      save(); showHome(); toast('복사했어요');
    } },
    { ic: 'share', label: '공유 (폴더 안 논문 전체)', run: () => shareFolder(f) },
    { ic: 'trash', label: '삭제', danger: true, run: async () => {
      if (!await askConfirm(`"${f.name}" 폴더를 지울까요?`, `안에 든 논문 ${f.papers.length}편과 펜 표시·메모도 모두 지워지고, 되살릴 수 없어요.`)) return;
      f.papers.forEach(p => delPdf(p.id));
      S.folders = S.folders.filter(x => x !== f);
      save(); showHome();
    } },
  ]);
}
function paperMenu(p) {
  const folder = S.folder;
  openMenu(p.name, [
    { ic: 'edit', label: '이름 수정', run: async () => {
      const v = await askName('논문 이름 수정', p.name);
      if (v) { p.name = v; save(); showFolder(); }
    } },
    { ic: 'copy', label: '복사', run: async () => {
      toast('복사하는 중…');
      const c = await clonePaper(p, copyName(p.name, folder.papers.map(x => x.name)));
      folder.papers.splice(folder.papers.indexOf(p) + 1, 0, c);
      save(); showFolder(); toast('복사했어요');
    } },
    { ic: 'share', label: '공유', run: () => exportPaper(p, 'share') },
    { ic: 'download', label: '다운로드', run: () => exportPaper(p, 'save') },
    { ic: 'trash', label: '삭제', danger: true, run: async () => {
      if (!await askConfirm(`"${p.name}" 논문을 지울까요?`, '이 논문의 펜 표시·메모도 모두 지워지고, 되살릴 수 없어요.')) return;
      delPdf(p.id);
      folder.papers = folder.papers.filter(x => x !== p);
      save(); showFolder();
    } },
  ]);
}

// 파일 넣기 (26.12.7.5): PDF 또는 워드(.docx)
// 넣을 때 번역을 묻지 않음 → 논문을 열고 [번역하기]를 눌러야 번역 시작
$('#pdfInput').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const ext = (file.name.match(/\.(\w+)$/)?.[1] || '').toLowerCase();
  if (ext === 'doc') return showInfo('옛날 워드 파일(.doc)은 열 수 없어요', '워드에서 [다른 이름으로 저장] → "Word 문서(.docx)" 또는 PDF로 저장한 뒤 넣어 주세요.');
  const kind = ext === 'docx' ? 'docx' : 'pdf';
  if (kind === 'pdf' && ext !== 'pdf' && file.type !== 'application/pdf') return toast('PDF 또는 워드(.docx) 파일만 넣을 수 있어요');
  const paper = { id: newId(), name: file.name.replace(/\.(pdf|docx)$/i, ''), data: await file.arrayBuffer(), translate: false };
  if (kind === 'docx') paper.kind = 'docx';
  S.folder.papers.push(paper);
  savePdf(paper.id, paper.data); // 파일 자체는 따로 보관
  save();
  showFolder();
  toast(kind === 'docx' ? '워드 파일을 넣었어요' : '논문을 넣었어요. 번역은 논문을 열고 [번역하기]를 누르면 시작돼요');
};

// ---------- 화면 3: 논문 읽기 ----------
// 왼쪽(또는 위) = 원문 칸(origPane), 오른쪽 = 번역 칸(transPane)
// 폰을 가로로 들면(가로 길이 > 세로 길이) 두 칸을 나란히, 세로면 탭으로 하나씩 보여줘요.
const orig = $('#origPane'), trans = $('#transPane');
let landVis = { orig: true, trans: true }; // 가로일 때: 둘 다 보이게 시작, 탭으로 하나 접기
let portTab = 'orig';                      // 세로일 때: 한 번에 하나만
const landscape = () => innerWidth > innerHeight;

function applyPanes() {
  if (!S.paper) return;
  const tr = S.paper.translate;
  $('#tabs').hidden = !tr;
  const v = !tr ? { orig: true, trans: false }
    : landscape() ? landVis
    : { orig: portTab === 'orig', trans: portTab === 'trans' };
  orig.hidden = !v.orig;
  trans.hidden = !v.trans;
  // 펜 도구는 오른쪽 아래 동그란 버튼으로 원문·번역본 모두에서 씀 (26.11.7.8)
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', v[b.dataset.tab]);
  refreshVisiblePages();
}
// [번역하기]: 누르면 그때 논문 전체 번역 시작 (26.12.7.5)
$('#trStart').onclick = async () => {
  const p = S.paper;
  if (p.kind === 'docx') return showInfo('워드는 번역 기능을 지원하지 않습니다',
    '번역이 필요하시면 워드에서 PDF 파일로 변환(다른 이름으로 저장 → PDF)한 뒤 넣으시면 이용할 수 있어요. 펜·형광펜·메모·논문 요약은 워드에서도 쓸 수 있어요.');
  if (!await askConfirm('이 논문 번역을 시작할까요?', `논문 전체를 ${ENG_LABEL()}(으)로 번역해요. 다 끝나면 [번역] 칸에 번역본이 한꺼번에 나와요. 번역 방법은 [번역 설정]에서 바꿀 수 있어요.`, '번역 시작', true)) return;
  p.translate = true;
  save();
  $('#trStart').hidden = true;
  $('#trBtn').hidden = false;
  if (!landscape()) portTab = 'trans'; // 세로 화면: 번역 칸(진행 표시)으로
  applyPanes();
  startTranslation();
};
$('#tabs').onclick = e => {
  const k = e.target.closest('[data-tab]')?.dataset.tab;
  if (!k) return;
  if (landscape()) {
    const next = { ...landVis, [k]: !landVis[k] };
    if (next.orig || next.trans) landVis = next; // 둘 다 숨기는 건 막음
  } else portTab = k;
  applyPanes();
};
// 폰을 돌려서 화면 크기가 바뀌면, 0.15초 기다렸다가 칸 배치를 다시 정함
// (돌리는 도중 여러 번 계산하지 않으려고 잠깐 기다림)
let rt;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(applyPanes, 150); });

// =====================================================================
// 확대 · 축소 (26.11.5.6)
// ---------------------------------------------------------------------
// - 위쪽 [-] [100%] [+] 버튼, 또는 두 손가락을 벌리거나 오므리기 (컴퓨터: Ctrl + 마우스 휠)
// - 원문과 번역본이 항상 같은 비율로 커지고 작아짐 → 두 칸의 논문 크기가 같음
// - 종이 너비 = 칸 너비 × 확대 비율 (CSS 변수 --zoom). 넓어지면 칸 안에서 옆으로도 넘김
// - 손가락을 움직이는 동안은 그림을 늘려서만 보여 주고, 손을 떼면 그 크기로 선명하게 다시 그림
// - 논문마다 마지막 비율을 기억함
// =====================================================================
const panesEl = $('#reader .panes');
const ZMIN = 0.5, ZMAX = 4; // 50% ~ 400%
let zoom = 1, zooming = false, pinch = null, zt;
function setZoom(z, at) {
  z = Math.min(ZMAX, Math.max(ZMIN, Math.round(z * 100) / 100));
  if (z === zoom) return;
  const r = z / zoom; // 새 비율 ÷ 옛 비율 = 이번에 몇 배 커지는지
  // 확대 기준점(두 손가락 가운데, 버튼이면 칸 가운데)이 화면에서 제자리에 있도록 넘긴 위치를 맞춤:
  // 새 넘긴 위치 = (옛 넘긴 위치 + 기준점) × 커진 배수 − 기준점
  const keep = [orig, trans].filter(p => !p.hidden).map(p => {
    const b = p.getBoundingClientRect();
    const ax = at?.pane === p ? at.x - b.left : p.clientWidth / 2;
    const ay = at?.pane === p ? at.y - b.top : p.clientHeight / 2;
    return [p, ax, ay, p.scrollLeft + ax, p.scrollTop + ay];
  });
  zoom = z;
  panesEl.style.setProperty('--zoom', z);
  for (const [p, ax, ay, cx, cy] of keep) { p.scrollLeft = cx * r - ax; p.scrollTop = cy * r - ay; }
  $('#zoomPct').textContent = Math.round(z * 100) + '%';
  if (S.paper) { S.paper.zoom = z; save(); }
  if (!zooming) { clearTimeout(zt); zt = setTimeout(commitZoom, 120); }
}
// 크기가 정해진 뒤: 보이는 쪽을 새 크기로 선명하게 다시 그림
function commitZoom() {
  refreshVisiblePages();
  for (const tp of trans.querySelectorAll('.tpage')) layoutTrPage(tp);
}
$('#zoomIn').onclick = () => setZoom(zoom + 0.25);
$('#zoomOut').onclick = () => setZoom(zoom - 0.25);
$('#zoomPct').onclick = () => setZoom(1);
// 두 손가락: 처음 두 손가락 사이 거리 대비 지금 거리의 배수만큼 확대 (멀어지면 커지고 가까워지면 작아짐)
const tdist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
panesEl.addEventListener('touchstart', e => {
  if (e.touches.length !== 2) return;
  pinch = { d0: tdist(e.touches), z0: zoom, pane: e.target.closest('.pane') };
  zooming = true;
  finger = null; // 한 손가락 넘기기는 멈춤
}, { passive: true });
panesEl.addEventListener('touchmove', e => {
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault(); // 브라우저가 앱 화면 전체를 확대하지 않게
  const t = e.touches;
  setZoom(pinch.z0 * tdist(t) / pinch.d0, { pane: pinch.pane, x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
}, { passive: false });
const endPinch = e => { if (pinch && e.touches.length < 2) { pinch = null; zooming = false; commitZoom(); } };
panesEl.addEventListener('touchend', endPinch);
panesEl.addEventListener('touchcancel', endPinch);
// 컴퓨터에서 시험할 때: Ctrl + 마우스 휠
panesEl.addEventListener('wheel', e => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  setZoom(zoom * (1 - e.deltaY * 0.002), { pane: e.target.closest('.pane'), x: e.clientX, y: e.clientY });
}, { passive: false });

// 논문을 열 때: 쪽 수만큼 빈 종이 자리를 먼저 만들고,
// 번역 칸에도 같은 쪽 수만큼 자리를 만들어 둠 (2단계에서 여기에 번역이 채워짐)
let doc = null, observer = null;
async function showReader() {
  $('#reader').hidden = false;
  S.paper.ink ||= {};  // 쪽 번호별로 그린 선 목록
  S.paper.undo ||= []; // 되돌리기용 기록
  S.paper.memos ||= []; // 메모 목록
  $('#paperTitle').textContent = S.paper.name;
  $('#trBtn').hidden = !S.paper.translate; // 번역을 안 쓰는 논문은 번역 설정 버튼 숨김
  $('#trStart').hidden = !!S.paper.translate; // 아직 번역 안 한 논문(·워드)은 [번역하기]
  zoom = S.paper.zoom || 1;                 // 논문마다 마지막 확대 비율 기억
  panesEl.style.setProperty('--zoom', zoom);
  $('#zoomPct').textContent = Math.round(zoom * 100) + '%';
  trans.classList.toggle('textview', S.settings.trView === 'text');
  orig.innerHTML = '<p class="msg">PDF를 여는 중…</p>';
  trans.innerHTML = '';
  applyPanes();
  // 지금 여는 논문 말고 다른 논문의 PDF는 메모리에서 내려놓음 (폰 메모리 아끼기)
  for (const f of S.folders) for (const p of f.papers) if (p !== S.paper) delete p.data;
  if (!S.paper.data) S.paper.data = await getPdf(S.paper.id, m => { orig.innerHTML = `<p class="msg">${m}</p>`; });
  if (!S.paper.data) {
    orig.innerHTML = '<p class="msg">저장된 PDF를 찾지 못했어요. 이 논문을 다시 추가해 주세요.' + (Sync.on() ? '' : '<br>다른 기기에서 넣은 논문이면 설정에서 구글 로그인을 해 주세요.') + '</p>';
    return;
  }
  if (S.paper.kind === 'docx') return showDocx(); // 워드 파일은 따로 그림
  try {
    // 원본이 손상되지 않도록 복사본을 PDF.js에 넘김
    doc = await pdfjsLib.getDocument({ data: new Uint8Array(S.paper.data.slice(0)) }).promise;
  } catch (err) {
    orig.innerHTML = '<p class="msg">이 PDF를 열 수 없어요. 파일이 손상됐거나 암호가 걸려 있을 수 있어요.</p>';
    return;
  }
  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  const ratio = first.height / first.width;
  orig.innerHTML = '';
  trans.innerHTML = '';
  observer?.disconnect();
  observer = new IntersectionObserver(es => es.forEach(en => en.isIntersecting && renderPage(en.target)),
    { root: orig, rootMargin: '800px 0px' });
  for (let n = 1; n <= doc.numPages; n++) {
    const d = document.createElement('div');
    d.className = 'page';
    d.dataset.n = n;
    d.style.aspectRatio = `1 / ${ratio}`;
    d.innerHTML = `<span class="num">${n}쪽</span>`;
    orig.appendChild(d);
    observer.observe(d);
    trans.insertAdjacentHTML('beforeend',
      `<div class="tblock" data-n="${n}" style="--ar:1 / ${ratio}"><h3><b class="pno">${n}</b><span class="tstat"></span>
        <button class="redo" data-redo="${n}" hidden>${ic('refresh')}<span>다시 번역</span></button></h3><div class="tbody"></div></div>`);
  }
  trans.insertAdjacentHTML('afterbegin', `<div class="trprog" hidden><div class="spin"></div>
    <p class="t1">번역 중입니다</p><p class="t2"></p><div class="pbar"><i></i></div>
    <p class="sub">논문 전체를 번역한 뒤 번역본을 한꺼번에 보여 드려요.<br>그동안 원문을 읽으셔도 돼요.</p></div>`);
  startTranslation(); // 번역 켠 논문이면 아직 안 된 쪽을 모두 번역
}

// =====================================================================
// 워드(.docx) 보기 (26.12.7.5)
// ---------------------------------------------------------------------
// - docx-preview(무료 공개 도구)로 워드의 쪽 모양(여백·글꼴·표·그림)을 화면 글자로 그림
// - 워드가 저장해 둔 쪽 나눔을 쓰고, 그래도 한 쪽보다 길면 문단 단위로 다음 쪽으로 넘김
// - 쪽마다 PDF와 똑같이 형광펜·볼펜 필름(hl·ink)과 메모층을 겹침 → 펜·형광펜·지우개·메모 모두 사용
// - 확대: 쪽 안의 글자를 "칸 너비 × 확대 비율 ÷ 쪽 너비" 배율로 키움 (손가락으로 키우는 동안에도 함께 커짐)
// - 번역은 지원하지 않음 (PDF로 바꿔서 넣으면 가능)
// - 글꼴이 기기마다 다르면 쪽 나눔이 조금 달라질 수 있음 (펜 위치도 그만큼 어긋날 수 있음)
// =====================================================================
const docxPageH = sec => parseFloat(getComputedStyle(sec).minHeight) || sec.offsetWidth * 1.294; // 없으면 A4 비율
// 한 쪽보다 긴 부분을 문단(표·그림) 단위로 다음 쪽으로 넘김
function paginate(sec) {
  const out = [sec], H = docxPageH(sec);
  let cur = sec;
  while (cur.offsetHeight > H + 2) {
    const art = cur.querySelector(':scope > article');
    if (!art) break;
    const kids = [...art.children];
    const top = cur.getBoundingClientRect().top, padB = parseFloat(getComputedStyle(cur).paddingBottom) || 0;
    let i = kids.findIndex(k => k.getBoundingClientRect().bottom > top + H - padB);
    if (i < 1) i = 1; // 한 쪽보다 큰 표·그림은 그 쪽에 그대로 둠
    if (i >= kids.length) break;
    const next = cur.cloneNode(false);
    for (const k of cur.children) next.appendChild(k === art ? art.cloneNode(false) : k.cloneNode(true)); // 머리말·꼬리말은 복사
    const art2 = next.querySelector(':scope > article');
    for (const k of kids.slice(i)) art2.appendChild(k);
    cur.after(next);
    out.push(next);
    cur = next;
  }
  return out;
}
async function showDocx() {
  orig.innerHTML = '<p class="msg">워드 파일을 여는 중…</p>';
  const src = $('#docxSrc');
  src.innerHTML = '';
  try {
    await docx.renderAsync(S.paper.data.slice(0), src, src, {
      inWrapper: false, breakPages: true, ignoreLastRenderedPageBreak: false, // 워드가 저장한 쪽 나눔 사용
      renderHeaders: true, renderFooters: true, renderFootnotes: true, renderEndnotes: true,
    });
  } catch (err) {
    orig.innerHTML = `<p class="msg">이 워드 파일을 열 수 없어요: ${esc(err.message || String(err))}</p>`;
    return;
  }
  const secs = [...src.querySelectorAll(':scope > section.docx')].flatMap(paginate);
  const sizes = secs.map(sec => [sec.offsetWidth, Math.max(sec.offsetHeight, docxPageH(sec))]); // 옮기기 전에 크기 잼
  doc = { kind: 'docx', numPages: secs.length, pages: secs };
  orig.innerHTML = '';
  trans.innerHTML = '';
  observer?.disconnect();
  observer = new IntersectionObserver(es => es.forEach(en => en.isIntersecting && renderPage(en.target)),
    { root: orig, rootMargin: '800px 0px' });
  setCw();
  secs.forEach((sec, i) => {
    const [W, H] = sizes[i];
    const d = document.createElement('div');
    d.className = 'page docxpage';
    d.dataset.n = i + 1;
    d.baseW = W; // 펜 위치 기준 = 워드 쪽의 원래 크기(화면 점 단위)
    d.baseH = H;
    d.style.aspectRatio = `${W} / ${H}`;
    d.style.setProperty('--bw', W);
    const wrap = document.createElement('div');
    wrap.className = 'dwrap';
    wrap.style.width = W + 'px';
    wrap.style.height = H + 'px';
    wrap.appendChild(sec);
    d.appendChild(wrap);
    orig.appendChild(d);
    observer.observe(d);
  });
}
// 원문 칸의 안쪽 너비(확대 100%일 때 쪽 너비) → 워드 글자 배율 계산에 씀
function setCw() { const w = orig.clientWidth - 32; if (w > 0) orig.style.setProperty('--cw', w); }
new ResizeObserver(setCw).observe(orig);
// 워드 쪽: 펜 필름만 크기에 맞게 다시 만듦 (글자는 화면 글자라 확대해도 선명)
function renderDocxPage(d) {
  const w = d.clientWidth;
  if (!w || d.dataset.w == w || zooming) return;
  d.dataset.w = w;
  const dpr = sharp(w, { width: d.baseW, height: d.baseH });
  let hl = d.querySelector(':scope > .hl'), ink = d.querySelector(':scope > .ink');
  if (!hl) {
    hl = document.createElement('canvas'); hl.className = 'hl';
    ink = document.createElement('canvas'); ink.className = 'ink';
    const ml = document.createElement('div'); ml.className = 'memoLayer';
    d.append(hl, ink, ml);
  }
  for (const c of [hl, ink]) { c.width = Math.round(w * dpr); c.height = Math.round(w * dpr * d.baseH / d.baseW); }
  redrawPage(d);
  renderMemos(d);
}
// 논문 요약·조건 표·방법론용: 워드 쪽의 문단 글자 (제목·본문·표 구분)
function docxBlocks(pdf, n) {
  const out = [];
  for (const el of pdf.pages[n - 1].querySelectorAll(':scope > article p, :scope > article tr')) {
    if (el.tagName === 'P' && el.closest('table')) continue; // 표 안 글자는 줄(행) 단위로 아래에서
    // 표는 한 줄의 칸들을 이어 붙임 (예: "유속 2.5 m/s" → 숫자+단위를 찾을 수 있게)
    const text = (el.tagName === 'TR' ? [...el.cells].map(c => c.innerText.trim()).join(' ') : el.innerText).replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const head = /heading|title|제목/i.test(el.className) ||
      (text.length < 80 && !/[.!?。]$/.test(text) && +getComputedStyle(el).fontWeight >= 600);
    out.push({ type: el.closest('table') ? 'skip' : head ? 'h' : 'p', text });
  }
  return out;
}

// 화면에 보이는 쪽만 그림 (논문이 길어도 폰이 느려지지 않게)
// 그림 한 장의 최대 점(픽셀) 수: 크게 확대해도 태블릿 메모리가 모자라지 않게 상한을 둠
// (가로 점 수 × 세로 점 수가 800만을 넘지 않게 선명도 배율을 낮춤)
const MAX_PX = 8e6;
const sharp = (w, base) => Math.min(Math.min(devicePixelRatio || 1, 2), Math.sqrt(MAX_PX / (w * w * base.height / base.width)));
async function renderPage(d) {
  if (d.classList.contains('docxpage')) return renderDocxPage(d);
  const w = d.clientWidth;
  if (!doc || !w || d.dataset.w == w || zooming) return; // 손가락으로 확대하는 중에는 다 끝난 뒤에 한 번만 그림
  d.dataset.w = w;
  const page = await doc.getPage(+d.dataset.n);
  const base = page.getViewport({ scale: 1 });
  const dpr = sharp(w, base); // 선명하게, 단 너무 무겁지 않게
  const vp = page.getViewport({ scale: w / base.width * dpr });
  d.style.aspectRatio = `${base.width} / ${base.height}`;
  const c = document.createElement('canvas');
  c.width = vp.width;
  c.height = vp.height;
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  if (d.dataset.w != w) return;
  // 종이 위에 투명한 필름 2장을 겹침: 형광펜용(hl) + 볼펜·연필용(ink)
  // 형광펜 필름은 아래 글자가 비쳐 보이도록 따로 둠
  const hl = document.createElement('canvas'), ink = document.createElement('canvas');
  hl.className = 'hl';
  ink.className = 'ink';
  for (const x of [hl, ink]) { x.width = vp.width; x.height = vp.height; }
  d.baseW = base.width; // 이 쪽의 원래 너비 (PDF 단위) — 그림 위치를 이 기준으로 저장
  d.baseH = base.height;
  // 글자층: 눈에 안 보이는 글자를 종이 위 같은 자리에 깔아 둠 → 손가락으로 길게 눌러 선택·복사 가능
  const tl = document.createElement('div');
  tl.className = 'textLayer';
  const cssVp = page.getViewport({ scale: w / base.width }); // 화면에 보이는 크기 기준 (선명도 배율 제외)
  tl.style.setProperty('--scale-factor', cssVp.scale);
  // 메모층: 메모 단 글자 위에 밑줄 표시를 올려 두는 층
  const ml = document.createElement('div');
  ml.className = 'memoLayer';
  d.replaceChildren(c, hl, ink, tl, ml);
  redrawPage(d);
  renderMemos(d);
  // 예전에 칠한 형광펜이 있는데 번역본 표시 정보가 없으면 한 번 계산
  if ((!S.paper.hl?.[d.dataset.n] || S.paper.hl[d.dataset.n].some(m => !m.id)) && (S.paper.ink[d.dataset.n] || []).some(x => x.tool === 'hl')) hlChanged(d.dataset.n);
  pdfjsLib.renderTextLayer({ textContentSource: await page.getTextContent(), container: tl, viewport: cssVp, textDivs: [] });
}
function refreshVisiblePages() {
  if (!doc || orig.hidden) return;
  const top = orig.scrollTop, bottom = top + orig.clientHeight;
  for (const d of orig.querySelectorAll('.page'))
    if (d.offsetTop < bottom + 800 && d.offsetTop + d.offsetHeight > top - 800) renderPage(d);
}

// =====================================================================
// 펜 기능: 볼펜 · 연필 · 형광펜 · 지우개 · 되돌리기
// ---------------------------------------------------------------------
// - S펜(또는 컴퓨터 마우스)으로 그리고, 손가락은 화면을 위아래로 넘기는 데 써요.
//   그래서 손바닥이 화면에 닿아도 선이 그어지지 않아요.
// - 선의 위치는 "화면 픽셀"이 아니라 "PDF 종이 위 위치"로 저장해요.
//   그래야 화면을 돌리거나 크기가 바뀌어도 선이 글자 위 제자리에 붙어 있어요.
// =====================================================================
const PENS = {
  // min~max: 굵기 범위(PDF 단위), colors: 고를 수 있는 색
  pen:    { name: '볼펜',   min: 0.4, max: 4,  size: 3, alpha: 100, color: '#111111',
            colors: ['#111111', '#1d4ed8', '#c1121f', '#15803d'] },
  pencil: { name: '연필',   min: 0.4, max: 4,  size: 4, alpha: 80,  color: '#333333',
            colors: ['#333333', '#6b7280', '#1d4ed8', '#c1121f'] },
  hl:     { name: '형광펜', min: 4,   max: 20, size: 5, alpha: 50,  color: '#ffe45c',
            colors: ['#ffe45c', '#7ee787', '#ff8fc7', '#7cc4ff'] },
};
let tool = null; // 지금 고른 도구: null(손=넘기기), 'pen', 'pencil', 'hl', 'eraser'

// 굵기 칸(1~10)을 실제 선 굵기로 바꿈
// 1이면 가장 얇게(min), 10이면 가장 굵게(max), 그 사이는 같은 간격으로 나눔
const widthOf = p => p.min + (p.max - p.min) * (p.size - 1) / 9;

// 연필 질감: 작은 종이에 색 점을 무작위 진하기로 찍은 무늬를 만들어 선에 입힘
const pencilPatterns = {};
function pencilPattern(ctx, color) {
  if (!pencilPatterns[color]) {
    const t = document.createElement('canvas');
    t.width = t.height = 48;
    const g = t.getContext('2d');
    g.fillStyle = color;
    for (let i = 0; i < 1400; i++) {
      g.globalAlpha = 0.25 + Math.random() * 0.75;
      g.fillRect(Math.random() * 48, Math.random() * 48, 1.3, 1.3);
    }
    pencilPatterns[color] = t;
  }
  return ctx.createPattern(pencilPatterns[color], 'repeat');
}

// 선 하나 그리기. k = PDF 단위 1이 화면 픽셀 몇 개인지 (확대 비율)
function drawStroke(ctx, s, k) {
  if (s.pts.length < 1) return;
  ctx.save();
  ctx.globalAlpha = s.alpha / 100;
  ctx.lineWidth = s.width * k;
  ctx.lineJoin = 'round';
  ctx.lineCap = s.tool === 'hl' ? 'butt' : 'round'; // 형광펜은 끝이 납작
  ctx.strokeStyle = s.tool === 'pencil' ? pencilPattern(ctx, s.color) : s.color;
  ctx.beginPath();
  ctx.moveTo(s.pts[0][0] * k, s.pts[0][1] * k);
  for (const [x, y] of s.pts) ctx.lineTo(x * k, y * k);
  if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] * k + 0.01, s.pts[0][1] * k); // 점 하나만 찍은 경우
  ctx.stroke();
  ctx.restore();
}

// 한 쪽의 필름 2장을 깨끗이 지우고, 저장된 선을 전부 다시 그림
// 원문 쪽(.page)과 번역 쪽(.tpage)이 같은 펜 모음을 씀. 선은 쪽마다 따로 저장:
//   원문 = S.paper.ink[쪽], 번역본 = S.paper.inkT[쪽] (둘 다 PDF 종이 위 위치라 크기가 같음)
const isT = d => d.classList.contains('tpage');
const inkOf = d => isT(d) ? ((S.paper.inkT ||= {})[d.dataset.n] ||= []) : (S.paper.ink[d.dataset.n] ||= []);
const setInk = (d, list) => { if (isT(d)) S.paper.inkT[d.dataset.n] = list; else S.paper.ink[d.dataset.n] = list; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6); // 선마다 이름표
function redrawPage(d, live) {
  const hl = d.querySelector(':scope > .hl'), ink = d.querySelector(':scope > .ink');
  if (!ink || !d.baseW) return;
  const k = ink.width / d.baseW;
  const strokes = inkOf(d).concat(live ? [live] : []);
  for (const c of [hl, ink]) c.getContext('2d').clearRect(0, 0, c.width, c.height);
  for (const s of strokes) drawStroke((s.tool === 'hl' ? hl : ink).getContext('2d'), s, k);
  // 번역본에서 형광펜으로 칠한 문장 → 원문의 같은 문장 자리에 같은 색 네모로 칠함
  if (!isT(d)) {
    const g = hl.getContext('2d');
    for (const m of S.paper.hlT?.[d.dataset.n] || []) {
      g.globalAlpha = m.a / 100;
      g.fillStyle = m.c;
      // 네모 위치(PDF 단위) × k = 화면 픽셀 위치
      for (const [x0, y0, x1, y1] of m.rects) g.fillRect(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k);
    }
    g.globalAlpha = 1;
  }
}

// 화면 위 손가락/펜 위치 → PDF 종이 위 위치로 바꿈
// (화면에 보이는 너비 대비 원래 종이 너비의 비율만큼 곱해서 크기를 맞춤)
function toPdf(d, e) {
  const r = d.getBoundingClientRect();
  const f = d.baseW / r.width;
  return [(e.clientX - r.left) * f, (e.clientY - r.top) * f];
}

// 지우개: 펜 끝에서 일정 거리 안에 지나가는 선을 통째로 지움
function eraseAt(d, p) {
  const n = d.dataset.n, list = inkOf(d);
  const R = 6; // 지우개 반경 (PDF 단위)
  const near = s => s.pts.some(([x, y], i) => {
    const [x0, y0] = s.pts[Math.max(0, i - 1)];
    // 펜 끝(p)에서 선분(x0,y0)-(x,y)까지 가장 가까운 거리를 구함
    const dx = x - x0, dy = y - y0, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy) / L)) : 0;
    return Math.hypot(p[0] - (x0 + t * dx), p[1] - (y0 + t * dy)) < R + s.width / 2;
  });
  const gone = list.filter(near);
  if (gone.length) {
    setInk(d, list.filter(s => !gone.includes(s)));
    S.paper.undo.push({ page: n, side: isT(d) ? 't' : 'o', removed: gone });
    redrawPage(d);
    if (gone.some(x => x.tool === 'hl')) (isT(d) ? trHlChanged : hlChanged)(n); // 형광펜을 지웠으면 반대쪽 표시도 갱신
    save();
  }
  // 반대쪽에서 넘어온 형광펜 표시를 지우면 → 그 표시를 만든 원래 선(반대쪽)을 지움
  let ids = [];
  if (isT(d)) { // 번역본: 원문 형광펜 때문에 색칠된 문장을 문지름
    const sp = sentAt(d, p[0], p[1]);
    const en0 = sp && S.paper.tr?.[n]?.blocks[sp.b]?.sents[sp.s]?.en;
    const en = en0 && sentenceColor(n, en0) ? en0 : null; // 색칠된 문장일 때만
    if (en) ids = (S.paper.hl?.[n] || []).filter(m => norm(en).includes(m.t)).map(m => m.id);
  } else { // 원문: 번역본 형광펜 때문에 칠해진 네모를 문지름
    ids = (S.paper.hlT?.[n] || []).filter(m => m.rects.some(([x0, y0, x1, y1]) =>
      p[0] > x0 - R && p[0] < x1 + R && p[1] > y0 - R && p[1] < y1 + R)).map(m => m.id);
  }
  if (!ids.length) return;
  const other = isT(d) ? (S.paper.ink[n] || []) : (S.paper.inkT?.[n] || []);
  const gone2 = other.filter(s => ids.includes(s.id));
  if (!gone2.length) return;
  const rest = other.filter(s => !gone2.includes(s));
  if (isT(d)) S.paper.ink[n] = rest; else S.paper.inkT[n] = rest;
  S.paper.undo.push({ page: n, side: isT(d) ? 'o' : 't', removed: gone2 });
  afterHl(isT(d) ? 'o' : 't', n);
  save();
}
// 한쪽 형광펜이 바뀐 뒤: 그쪽 쪽을 다시 그리고 반대쪽 표시를 다시 계산
function afterHl(side, n) {
  if (side === 't') { trHlChanged(n); const tp = trans.querySelector(`.tpage[data-n="${n}"]`); tp && redrawPage(tp); }
  else { hlChanged(n); const d = orig.querySelector(`.page[data-n="${n}"]`); d && redrawPage(d); }
}

let live = null, liveDiv = null, finger = null, raf = 0;
// 같은 펜 모음을 원문 칸(.page)과 번역 칸(.tpage) 양쪽에 연결
function bindPen(pane, sel) {
  pane.addEventListener('pointerdown', e => {
    if (!tool || pinch) return;
    const d = e.target.closest(sel);
    if (e.pointerType === 'touch') { // 손가락 → 화면 넘기기
      finger = { id: e.pointerId, y: e.clientY, top: pane.scrollTop, pane };
      return;
    }
    if (!d || !d.baseW) return; // 아직 그려지지 않은 쪽
    e.preventDefault();
    pane.setPointerCapture(e.pointerId);
    liveDiv = d;
    if (tool === 'eraser') { live = { tool: 'eraser' }; eraseAt(d, toPdf(d, e)); return; }
    const p = PENS[tool];
    live = { id: newId(), tool, color: p.color, width: widthOf(p), alpha: p.alpha, pts: [toPdf(d, e)] };
    redrawPage(d, live);
  });
  pane.addEventListener('pointermove', e => {
    if (pinch) return; // 두 손가락 확대 중
    if (finger && e.pointerId === finger.id) { finger.pane.scrollTop = finger.top - (e.clientY - finger.y); return; }
    if (!live) return;
    // getCoalescedEvents: 펜이 빠르게 움직일 때 사이사이 위치까지 받아서 선을 매끄럽게
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) {
      const p = toPdf(liveDiv, ev);
      if (live.tool === 'eraser') eraseAt(liveDiv, p);
      else live.pts.push(p);
    }
    if (live.tool !== 'eraser' && !raf) raf = requestAnimationFrame(() => { raf = 0; live && redrawPage(liveDiv, live); });
  });
  pane.addEventListener('pointerup', endStroke);
  pane.addEventListener('pointercancel', endStroke);
}
function endStroke(e) {
  if (finger && e.pointerId === finger.id) finger = null;
  if (!live) return;
  const d = liveDiv;
  if (live.tool !== 'eraser') {
    if (live.tool === 'hl' && isT(d)) live.sents = sentsUnder(d, live); // 번역본 형광펜: 지나간 문장(영어 원문)을 기억
    inkOf(d).push(live);
    S.paper.undo.push({ page: d.dataset.n, side: isT(d) ? 't' : 'o', added: live });
    if (live.tool === 'hl') (isT(d) ? trHlChanged : hlChanged)(d.dataset.n); // 형광펜이면 반대쪽에도 표시
    save();
  }
  live = liveDiv = null;
  redrawPage(d);
}
bindPen(orig, '.page');
bindPen(trans, '.tpage');

// 되돌리기: 마지막에 그린 선을 지우거나, 마지막에 지운 선을 되살림
function undo() {
  const u = S.paper.undo.pop();
  if (!u) return;
  const t = u.side === 't'; // 번역본에서 한 일인지
  const list = t ? ((S.paper.inkT ||= {})[u.page] ||= []) : (S.paper.ink[u.page] ||= []);
  if (u.added) list.splice(list.indexOf(u.added), 1);
  if (u.removed) list.push(...u.removed);
  if (u.added?.tool === 'hl' || u.removed?.some(x => x.tool === 'hl')) (t ? trHlChanged : hlChanged)(u.page);
  save();
  const d = t ? trans.querySelector(`.tpage[data-n="${u.page}"]`) : orig.querySelector(`.page[data-n="${u.page}"]`);
  d && redrawPage(d);
}

// ---------- 도구 막대 (화면 위쪽) ----------
function renderTools() {
  const bar = $('#tools');
  for (const b of bar.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === String(tool));
  orig.classList.toggle('tooling', !!tool);
  trans.classList.toggle('tooling', !!tool);
  if (tool) { getSelection().removeAllRanges(); $('#selBar').hidden = true; } // 펜을 들면 글 선택은 해제
  const p = PENS[tool];
  // 동그란 버튼: 지금 고른 도구 아이콘 + (펜이면) 테두리에 그 색
  const ICON = { null: 'cursor', pen: 'pen', pencil: 'pencil', hl: 'marker', eraser: 'eraser' };
  const fab = $('#penFab');
  fab.innerHTML = ic(ICON[tool]);
  fab.style.setProperty('--pc', p ? p.color : 'transparent');
  fab.classList.toggle('active', !!tool);
  $('#penOpts').hidden = !p; // 판이 논문 위에 떠 있어서 숨겨도 논문이 밀리지 않음
  if (!p) return;
  $('#swatches').innerHTML = p.colors.map(c =>
    `<button class="sw" data-color="${c}" style="background:${c}" aria-pressed="${c === p.color}" aria-label="색 ${c}"></button>`).join('');
  $('#size').value = p.size;
  $('#alpha').value = p.alpha;
  $('#sizeVal').textContent = p.size;
  $('#alphaVal').textContent = p.alpha + '%';
}
// 동그란 버튼: 펜 판 열기/닫기
const setPanel = open => { $('#tools').hidden = !open; $('#penFab').setAttribute('aria-expanded', open); };
$('#penFab').onclick = () => setPanel($('#tools').hidden);
// 논문(원문·번역 칸)을 누르면 판은 저절로 접힘 → 고른 도구로 바로 쓰기
panesEl.addEventListener('pointerdown', () => { if (!$('#tools').hidden) setPanel(false); });
$('#tools').onclick = e => {
  const t = e.target.closest('[data-tool]')?.dataset.tool;
  if (t) { tool = t === 'null' ? null : t; return renderTools(); }
  if (e.target.closest('#undo')) return undo();
  const c = e.target.closest('[data-color]')?.dataset.color;
  if (c) { PENS[tool].color = c; renderTools(); }
};
$('#size').oninput = e => { PENS[tool].size = +e.target.value; renderTools(); };
$('#alpha').oninput = e => { PENS[tool].alpha = +e.target.value; renderTools(); };
renderTools(); // 처음 동그란 버튼 모양 정하기
renderTools();

// =====================================================================
// 글 선택 → 복사 / 메모
// ---------------------------------------------------------------------
// - "넘기기" 상태에서 글자를 손가락으로 길게 누르고 끌면 단어·문장·문단이 선택돼요.
// - 선택하면 아래에 [복사] [메모] 버튼이 떠요.
// - 메모를 단 글에는 파란 밑줄이 생기고, 그 밑줄을 누르면 메모가 보여요.
// - 메모 위치도 펜처럼 "PDF 종이 위 위치"로 저장 → 화면을 돌려도 제자리에 있어요.
// =====================================================================
const selBar = $('#selBar');
let selInfo = null, selT = 0;
const hideSel = () => { selBar.hidden = true; selInfo = null; };

// 같은 줄에 겹치거나 붙어 있는 네모들을 하나로 합침 (밑줄이 겹쳐 진해지지 않게)
function mergeRects(rs) {
  rs.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const out = [];
  for (const r of rs) {
    const o = out.find(q => Math.abs(q[1] - r[1]) < r[3] * 0.5 && r[0] <= q[0] + q[2] + 2);
    if (o) {
      const right = Math.max(o[0] + o[2], r[0] + r[2]), bottom = Math.max(o[1] + o[3], r[1] + r[3]);
      o[0] = Math.min(o[0], r[0]); o[1] = Math.min(o[1], r[1]);
      o[2] = right - o[0]; o[3] = bottom - o[1];
    } else out.push([...r]);
  }
  return out;
}

function checkSel() {
  const s = getSelection();
  if (tool || !s.rangeCount || s.isCollapsed) return hideSel();
  const r = s.getRangeAt(0);
  const el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
  const d = el && el.closest('#origPane .page');
  const text = s.toString().replace(/\s+/g, ' ').trim();
  if (!d || !d.baseW || !text) return hideSel();
  const pr = d.getBoundingClientRect();
  const f = d.baseW / pr.width; // 화면 크기 → PDF 단위로 바꾸는 비율
  const boxes = [...r.getClientRects()].filter(q => q.width > 1 && q.height > 1 && q.top >= pr.top - 2 && q.bottom <= pr.bottom + 2);
  if (!boxes.length) return hideSel();
  selInfo = { page: d.dataset.n, text, rects: mergeRects(boxes.map(q => [(q.left - pr.left) * f, (q.top - pr.top) * f, q.width * f, q.height * f])) };
  // 버튼 위치: 선택한 글의 마지막 줄 바로 아래 (화면 밖으로 나가지 않게 조절)
  const last = boxes[boxes.length - 1];
  selBar.hidden = false;
  selBar.style.top = Math.min(last.bottom + 10, innerHeight - selBar.offsetHeight - 10) + 'px';
  selBar.style.left = Math.max(8, Math.min(last.left, innerWidth - selBar.offsetWidth - 8)) + 'px';
}
document.addEventListener('selectionchange', () => { clearTimeout(selT); selT = setTimeout(checkSel, 250); });
orig.addEventListener('scroll', () => { if (!selBar.hidden) { clearTimeout(selT); selT = setTimeout(checkSel, 150); } });

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => { t.hidden = true; }, 1500);
}

$('#copyBtn').onclick = async () => {
  if (!selInfo) return;
  try { await navigator.clipboard.writeText(selInfo.text); }
  catch { // 예전 방식으로 한 번 더 시도
    const ta = Object.assign(document.createElement('textarea'), { value: selInfo.text });
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  getSelection().removeAllRanges();
  hideSel();
  toast('복사했어요');
};

// 메모 창 열기: 새 메모(m 없음) 또는 기존 메모 보기·고치기
let editing = null;
function openMemo(m) {
  editing = m;
  $('#memoQuote').textContent = m.text;
  $('#memoText').value = m.note || '';
  $('#memoDel').hidden = !S.paper.memos.includes(m); // 저장된 메모만 삭제 버튼
  $('#memoSheet').hidden = false;
  $('#memoText').focus();
}
$('#memoBtn').onclick = () => {
  if (!selInfo) return;
  const m = { id: newId(), ...selInfo, note: '' };
  getSelection().removeAllRanges();
  hideSel();
  openMemo(m);
};
function closeMemo() { $('#memoSheet').hidden = true; editing = null; }
function refreshMemoPage(n) {
  const d = orig.querySelector(`.page[data-n="${n}"]`);
  d && renderMemos(d);
}
$('#memoSave').onclick = () => {
  const note = $('#memoText').value.trim();
  if (!note) return toast('메모 내용을 적어 주세요');
  editing.note = note;
  if (!S.paper.memos.includes(editing)) S.paper.memos.push(editing);
  save();
  refreshMemoPage(editing.page);
  closeMemo();
};
$('#memoDel').onclick = () => {
  S.paper.memos = S.paper.memos.filter(m => m !== editing);
  save();
  refreshMemoPage(editing.page);
  closeMemo();
};
$('#memoClose').onclick = closeMemo;

// 한 쪽의 메모 밑줄 그리기. 위치는 종이 크기 대비 %로 → 화면 크기가 바뀌어도 그대로 맞음
function renderMemos(d) {
  const ml = d.querySelector('.memoLayer');
  if (!ml) return;
  const pct = (v, total) => (v / total * 100) + '%';
  ml.innerHTML = S.paper.memos.filter(m => m.page === d.dataset.n).map(m => m.rects.map((r, i) =>
    `<div class="mark${i === m.rects.length - 1 ? ' last' : ''}" data-memo="${m.id}" style="left:${pct(r[0], d.baseW)};top:${pct(r[1], d.baseH)};width:${pct(r[2], d.baseW)};height:${pct(r[3], d.baseH)}"></div>`
  ).join('')).join('');
}
orig.addEventListener('click', e => {
  const id = e.target.closest('[data-memo]')?.dataset.memo;
  if (id && !tool) openMemo(S.paper.memos.find(m => m.id == id));
});

// =====================================================================
// 번역 (오픈소스: Mozilla 번역 모델이 태블릿 안에서 번역)
// ---------------------------------------------------------------------
// 순서: ① 쪽의 글자를 줄 → 문단으로 묶음 ② 문단 종류 나누기
//         (본문 / 제목 / 그림·표 캡션 / 그림·표 속 글자)
//       ③ 본문·제목만 문장 단위로 나눠 번역 (캡션·그림·표는 번역 안 함)
//       ④ 내 용어 사전 적용 ⑤ 번역 칸에 표시하고 저장 (다시 열면 재번역 안 함)
// 문장 단위로 번역하는 이유: 나중에 원문 형광펜을 번역본의 같은 문장에 표시하려고
// =====================================================================
S.settings = { mode: 'oss', review: false, aiTier: 'free', glossary: [], trView: 'page' };

// ---------- ① ② 쪽 글자 → 문단 ----------
async function pageBlocks(pdf, n) {
  if (pdf.kind === 'docx') return docxBlocks(pdf, n);
  const page = await pdf.getPage(n);
  const items = (await page.getTextContent()).items.filter(it => 'str' in it && it.str !== undefined);
  const vp1 = page.getViewport({ scale: 1 }); // 종이 좌표(아래→위) → 화면 좌표(위→아래)로 바꿀 때 씀
  // 같은 높이(y)에 있는 글자 조각을 한 줄로 모음
  // [26.12.10.8] 참고문헌 번호처럼 작고 살짝 위에 붙은 글자(윗첨자, 예: Han et al.¹³)도 같은 줄로 봄
  //   예전: 윗첨자에서 줄이 끊겨 "13 CFD …"가 작은 글씨의 따로 된 문단이 되고 문장이 중간에 잘렸음
  //   지금: 두 글자 중 큰 글자 크기의 0.6배 안쪽으로 위아래가 어긋나면 같은 줄,
  //         줄의 높이·글자 크기는 그 줄에서 가장 큰 글자(본문)를 따름, 윗첨자 숫자는 [13]처럼 괄호로
  const lines = [];
  let cur = null, prev = null;
  for (const it of items) {
    const x = it.transform[4], y = it.transform[5];
    const h = Math.abs(it.transform[3]) || it.height || 10; // 글자 크기
    const gapX = prev ? x - (prev.transform[4] + prev.width) : 0;
    // 높이가 다르거나, 같은 높이라도 글자 3개 넘게 떨어져 있으면(2단 논문의 옆 단) 새 줄
    if (!cur || Math.abs(cur.y - y) > Math.max(cur.h, h) * 0.6 || gapX > Math.max(cur.h, h) * 3) {
      if (!it.str.trim()) continue;
      cur = { y, h, text: '', x0: x, x1: x + it.width };
      lines.push(cur);
    } else {
      if (h > cur.h * 1.25) { cur.y = y; cur.h = h; } // 작은 글자(윗첨자)로 시작한 줄 → 본문 글자 기준으로
      if (prev && gapX > Math.min(h, cur.h) * 0.15 && !cur.text.endsWith(' ')) cur.text += ' '; // 조각 사이가 떨어져 있으면 띄어쓰기
    }
    // 본문보다 작고 위로 올라간 숫자 = 참고문헌 번호 → [13] (번역기가 숫자를 문장 속 낱말로 헷갈리지 않게)
    if (h < cur.h * 0.85 && y > cur.y && /^\s*\d+([,–-]\s*\d+)*\s*$/.test(it.str)) { cur.text += '[' + it.str.trim() + ']'; prev = it; continue; }
    cur.text += it.str;
    if (it.str.trim()) { cur.x0 = Math.min(cur.x0, x); cur.x1 = Math.max(cur.x1, x + it.width); }
    prev = it;
  }
  // 줄이 차지하는 네모(화면 좌표): 글자 아래 꼬리(기준선 아래 0.25)부터 글자 윗부분(기준선 위 0.85)까지
  const lineBox = l => {
    const [ax, ay, bx, by] = vp1.convertToViewportRectangle([l.x0, l.y - l.h * 0.25, l.x1, l.y + l.h * 0.85]);
    return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)];
  };
  const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  // 본문 글자 크기 = 줄 글자 크기의 중간값 (제목은 이보다 큼)
  const sizes = lines.map(l => l.h).sort((a, b) => a - b);
  const body = sizes[Math.floor(sizes.length / 2)] || 10;
  // [26.12.11.8] 캡션 = "Figure 13." "Fig. 3:" "Fig. 1 Schematic" "TABLE II"처럼 번호 뒤에 마침표·쌍점이 오거나 대문자로 제목이 시작하는 것
  //   예전: "Figure 14 shows …"처럼 그림 번호로 시작하는 본문 문단까지 캡션으로 보고 번역하지 않았음
  //   지금: 번호 뒤가 소문자 낱말(shows, lists, and …)이면 본문 문단으로 봄
  const CAP = /^\s*(?:[Ff]ig(?:ure)?s?|FIG(?:URE)?S?|[Tt]ables?|TABLES?|[Tt]ab)\.?\s*(?:\d+|[IVX]+)[a-z]?(?:\s*[.:|–—]|\s+[A-Z]|\s*$)/;
  // 줄 → 문단: 줄 간격이 벌어지거나, 글자 크기가 바뀌거나, 캡션이 시작되면 새 문단
  const paras = [];
  let p = null, last = null;
  for (const l of lines) {
    const t = l.text.trim();
    if (!t) continue;
    const gap = last ? Math.abs(last.y - l.y) : 0;
    if (!p || gap > Math.max(last.h, l.h) * 1.7 || Math.abs(l.h - last.h) > 1 || CAP.test(t)) {
      p = { h: l.h, text: t, box: lineBox(l) };
      paras.push(p);
      last = l;
      continue;
    } else if (/[A-Za-z]-$/.test(p.text) && /^[a-z]/.test(t)) {
      p.text = p.text.slice(0, -1) + t; // 줄 끝 하이픈으로 잘린 단어 잇기 (convec- tion → convection)
    } else p.text += ' ' + t;
    p.box = union(p.box, lineBox(l)); // 문단 네모 = 줄 네모들을 모두 덮는 네모
    last = l;
  }
  // 문단 종류 나누기 (box: 이 문단이 종이 위에 있던 자리, h: 글자 크기 — 원문 모양 번역에 씀)
  const W = vp1.width, H = vp1.height;
  return paras.map(({ h, text, box }) => {
    const words = text.split(/\s+/).length;
    const letters = (text.match(/[A-Za-z]/g) || []).length;
    const nums = text.split(/\s+/).filter(w => /^[-+]?[\d.,]+%?$/.test(w)).length; // 숫자만 있는 낱말 수
    let type = 'p';
    if (CAP.test(text)) type = 'cap';                                // 그림·표 캡션
    else if (letters < text.replace(/\s/g, '').length * 0.5) type = 'skip'; // 숫자·기호 위주 = 그래프 눈금, 표 숫자
    else if (nums >= 3 && nums > words * 0.4) type = 'skip';        // 숫자 낱말이 많음 = 그래프 축, 표 줄
    else if (h > body * 1.1 || /^(\d+(\.\d+)*\.?|[IVX]+\.)\s+[A-Z]/.test(text) || /^[A-Z][A-Z\s]{3,}$/.test(text)) type = 'h'; // 제목
    else if (words < 4) type = 'skip';                               // 짧은 조각 = 그림 속 글자, 표 칸
    // 자리는 쪽 너비·높이에 대한 비율(0~1)로 저장 → 화면 크기가 달라도 같은 자리
    return { type, text, h: h / W, box: [box[0] / W, box[1] / H, box[2] / W, box[3] / H] };
  });
}

// ---------- ③ 문단 → 문장 ----------
// 마침표 뒤에 띄어쓰기와 대문자가 오면 문장 끝으로 봄. 단, e.g. / Fig. / et al. 같은 줄임말은 제외
function sentences(t) {
  const ABBR = /\b(e\.g|i\.e|et al|Figs?|Eqs?|Refs?|Tab|vs|approx|No|cf|resp|Dr|Prof)\.$/i;
  const out = [];
  let start = 0, m;
  const re = /[.!?](?=\s+[A-Z(\[])/g;
  while ((m = re.exec(t))) {
    const cand = t.slice(start, m.index + 1);
    if (ABBR.test(cand)) continue;
    if (/^\s*([\dIVX]+\.)+$/.test(cand)) continue; // 제목 번호 "1." "2.1." "II." 뒤에서는 자르지 않음 (26.12.10.8)
    out.push(cand.trim());
    start = m.index + 1;
  }
  out.push(t.slice(start).trim());
  return out.filter(Boolean);
}

// ---------- ④ 내 용어 사전 ----------
// 번역 전: 사전에 있는 용어를 XQZTERMA 같은 표식으로 바꿔 번역기가 건드리지 못하게 함
// 번역 후: 표식을 "heat flux(열유속)"으로 바꿔 넣음 (한글 칸이 비었으면 영어 그대로)
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tokName = i => 'XQZTERM' + (i < 26 ? '' : String.fromCharCode(65 + Math.floor(i / 26) - 1)) + String.fromCharCode(65 + i % 26);
function protect(text) {
  const used = [];
  const list = [...S.settings.glossary].sort((a, b) => b.en.length - a.en.length); // 긴 용어 먼저
  for (const g of list) {
    // 앞뒤가 영문자·숫자가 아닐 때만 용어로 봄 (y+, k-omega 같은 기호 섞인 용어도 찾기 위해)
    text = text.replace(new RegExp('(?<![A-Za-z0-9])' + escRe(g.en) + '(?![A-Za-z0-9])', 'gi'), m => {
      const tok = tokName(used.length);
      used.push({ tok, g, orig: m });
      return tok;
    });
  }
  return { text, used };
}
// 한글 조사 맞추기: 앞 글자에 받침이 있으면 은/이/을/과, 없으면 는/가/를/와
const JOSA = { 은: ['은', '는'], 는: ['은', '는'], 이: ['이', '가'], 가: ['이', '가'], 을: ['을', '를'], 를: ['을', '를'], 과: ['과', '와'], 와: ['과', '와'] };
function josa(word, j) {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return j; // 한글이 아니면 그대로
  return JOSA[j][(c - 0xac00) % 28 ? 0 : 1];
}
function restore(ko, used) {
  for (const u of used) {
    const shown = u.g.ko ? `${u.orig}(${u.g.ko})` : u.orig;
    ko = ko.replace(new RegExp(u.tok + '([은는이가을를과와])?'), (m, j) => shown + (j ? (u.g.ko ? josa(u.g.ko, j) : j) : ''));
  }
  return ko;
}

// ---------- 번역 엔진 (처음 쓸 때 한 번만 불러옴) ----------
let ossTr = null;
async function ossEngine() {
  if (!ossTr) {
    const m = await import('./bergamot/translator.js');
    ossTr = new m.BatchTranslator({ registryUrl: 'bergamot/registry.json', pivotLanguage: null, workers: 1, batchSize: 8 });
  }
  return ossTr;
}

// ---------- 번역 순서 관리: 논문 전체를 처음부터 끝까지 (26.12.3.1) ----------
// 예전: 화면에 보이는 쪽만 그때그때 번역 → 번역이 덜 된 쪽이 섞여 보였음
// 지금: 논문을 열면 아직 번역 안 된 쪽을 모두 번역하고, 다 끝나면 번역본을 한꺼번에 보여 줌
//       (번역하는 동안 번역 칸에는 "번역 중입니다 7/12쪽"만 보임)
const trQueue = new Set();
// 여러 쪽을 동시에 번역 (한 쪽이 AI 답을 기다리는 동안 다른 쪽도 진행)
// 너무 많이 한꺼번에 보내면 무료 AI의 "분당 요청 수" 한도에 걸리므로 3쪽까지만
const TR_WORKERS = 3;
let trRunning = 0, trObserver = null;
const trBlock = n => trans.querySelector(`.tblock[data-n="${n}"]`);
function setTrStatus(n, msg) {
  const b = trBlock(n);
  if (b) b.querySelector('.tstat').textContent = msg;
}
const ENG_LABEL = () => S.settings.mode === 'oss' ? '오픈소스 번역' + (S.settings.review ? ' + 무료 AI 검토' : '')
  : S.settings.aiTier === 'paid' ? '유료 AI(Claude)' : '무료 AI(Gemini)';
// 번역 칸: 전체 번역이 끝나기 전에는 진행 표시만, 끝나면 번역본
function updateTrProgress() {
  const p = S.paper;
  if (!p?.translate || !doc) return;
  const N = doc.numPages, done = Object.keys(p.tr || {}).length + trFailed.size;
  const box = trans.querySelector('.trprog');
  const preparing = done < N;
  const was = trans.classList.contains('preparing');
  trans.classList.toggle('preparing', preparing);
  if (was && !preparing) requestAnimationFrame(() => { for (let n = 1; n <= N; n++) if (nearView(trBlock(n))) showTrPage(n); });
  if (!box) return;
  box.hidden = !preparing;
  if (preparing) {
    box.querySelector('.t2').textContent = `${done} / ${N}쪽 · ${ENG_LABEL()}`;
    box.querySelector('.pbar i').style.width = (done / N * 100).toFixed(1) + '%'; // 진행 막대 = 끝난 쪽 ÷ 전체 쪽
  }
}
function startTranslation() {
  trQueue.clear();
  trFailed.clear();
  trObserver?.disconnect();
  renderAiBar();
  const p = S.paper;
  if (!p.translate) return;
  p.tr ||= {};
  // 번역본 쪽은 화면에 보일 때만 그림 (논문이 길어도 느려지지 않게) — 번역은 이것과 따로 전체를 함
  trObserver = new IntersectionObserver(es => es.forEach(en => en.isIntersecting && showTrPage(+en.target.dataset.n)),
    { root: trans, rootMargin: '800px 0px' });
  for (const b of trans.querySelectorAll('.tblock')) trObserver.observe(b);
  for (let n = 1; n <= doc.numPages; n++) if (!p.tr[n]) trQueue.add(n); // 1쪽부터 순서대로
  updateTrProgress();
  pump();
}
// 번역이 있으면 그리고, 없으면(실패) 그대로 둠
function showTrPage(n) {
  if (!S.paper?.tr?.[n]) return;
  const tp = trBlock(n)?.querySelector('.tpage');
  if (tp && S.settings.trView !== 'text') layoutTrPage(tp); // 이미 만든 쪽: 크기가 바뀌었으면 다시 그림
  else if (!trBlock(n)?.querySelector('.tbody').childElementCount) renderTrPage(n);
}
// 번역 칸에서 화면 근처(위아래 800픽셀 안)에 있는 쪽인지 — 먼 쪽까지 한꺼번에 그리면 태블릿이 느려지고 메모리가 모자람
function nearView(el) {
  if (trans.hidden || trans.classList.contains('preparing')) return false;
  const r = el.getBoundingClientRect(), v = trans.getBoundingClientRect();
  return r.bottom > v.top - 800 && r.top < v.bottom + 800;
}
function pump() {
  if (!S.paper?.translate || !doc) return trQueue.clear(); // 논문을 닫았으면 멈춤 (다시 열면 남은 쪽부터 이어서)
  while (trRunning < TR_WORKERS && trQueue.size) {
    const n = trQueue.values().next().value;
    trQueue.delete(n);
    const paper = S.paper, pdf = doc;
    trRunning++;
    translatePage(paper, pdf, n)
      .catch(e => { if (paper === S.paper) { trFailed.add(n); trFail(n, e.message || String(e)); } })
      .finally(() => { trRunning--; if (paper === S.paper) updateTrProgress(); pump(); }); // 한 쪽이 끝나면 다음 쪽
  }
}
// opt.force: 지금 열려 있지 않은 논문도 번역 (다운로드·공유 전에 남은 쪽을 번역할 때)
// opt.eng: 이 쪽만 다른 방법으로 ({ mode: 'ai', tier: 'paid' | 'free' }) — 오픈소스 쪽을 AI로 다시 번역할 때
// opt.replace: 이미 번역된 쪽이라도 새로 번역해서 바꿈 (새 번역이 끝날 때까지 옛 번역을 보여 줌)
async function translatePage(paper, pdf, n, opt = {}) {
  if ((!opt.force && paper !== S.paper) || (paper.tr[n] && !opt.replace)) return;
  const mode = opt.eng?.mode || S.settings.mode, tier = opt.eng?.tier || S.settings.aiTier;
  const blocks = await pageBlocks(pdf, n);
  const jobs = [];
  for (const b of blocks) if (b.type === 'p' || b.type === 'h') {
    b.sents = sentences(b.text).map(en => ({ en }));
    jobs.push(...b.sents);
  }
  const en = jobs.map(s => s.en);
  let by = mode === 'ai' ? 'gemini' : 'oss', note = '';
  if (jobs.length && mode === 'ai') {
    // AI 번역: 쪽 전체 문장을 한 번에 보내고 같은 개수의 번역을 받음 (안 되면 오류 → 실패 표시)
    const r = await aiTranslate(en, tier);
    r.list.forEach((k, i) => { jobs[i].ko = k; });
    ({ by, note } = r);
  } else if (jobs.length) {
    // 오픈소스 번역: 문장마다 태블릿 안에서 번역 (내 용어 사전은 표식 방식으로 적용)
    const eng = await ossEngine();
    await Promise.all(jobs.map(async s => {
      const { text, used } = protect(s.en);
      const r = await eng.translate({ from: 'en', to: 'ko', text, html: false });
      s.ko = restore(r.target.text, used);
    }));
    // AI 검토가 켜져 있으면: 무료 AI가 원문과 비교해 틀린 부분만 고침 (검토가 안 되면 오픈소스 번역 그대로)
    if (S.settings.review) {
      try {
        const r = await gemini(reviewAsk(en, jobs.map(s => s.ko)), jobs.length);
        r.list.forEach((k, i) => { jobs[i].ko = k; });
        by = 'oss+review';
      } catch (e) { note = '검토 못 함: ' + e.message; }
    }
  }
  paper.tr[n] = { by, note, blocks };
  save();
  if (paper === S.paper) { trBlock(n)?.querySelector('.tbody').replaceChildren(); renderTrPage(n); } // 이 쪽만 새 번역 쪽으로
}
// 번역 실패 표시 (다시 번역 버튼으로 재시도)
const trFailed = new Set();
function trFail(n, msg) {
  const b = trBlock(n);
  if (!b) return;
  setTrStatus(n, '번역 실패');
  b.querySelector('.tbody').innerHTML = `<p class="fail">번역 못 함: ${esc(msg)}</p>`;
  setRedo(b, 'redo');
}
// 쪽 위 버튼: 오픈소스로 번역한 쪽 → [AI로 번역] / 실패한 쪽 → [다시 번역] / AI로 번역한 쪽 → 없음
function setRedo(b, kind) {
  const btn = b.querySelector('.redo');
  btn.hidden = !kind;
  if (!kind) return;
  btn.dataset.kind = kind;
  btn.innerHTML = kind === 'ai' ? `${ic('translate')}<span>AI로 번역</span>` : `${ic('refresh')}<span>다시 번역</span>`;
}

// 안내만 하는 창 ([확인] 버튼 하나)
function showInfo(title, detail) {
  const no = $('#confirm [data-ok="0"]');
  no.hidden = true;
  return askConfirm(title, detail, '확인', true).finally(() => { no.hidden = false; });
}

// =====================================================================
// 원문 형광펜 → 번역본의 같은 문장에 같은 색으로 표시
// ---------------------------------------------------------------------
// ① PDF에서 글자 조각마다 "종이 위 네모 자리"를 구함
// ② 형광펜 선이 지나간 점이 어느 글자 조각의 네모 안에 있는지 확인하고,
//    그 조각 안에서 몇 번째 글자부터 몇 번째 글자까지 칠했는지 계산
//    (글자 위치 = (펜 x − 조각 왼쪽 x) ÷ 조각 너비 × 조각 글자 수 → 너비 대비 비율만큼 글자 수를 나눠 가짐)
// ③ 칠한 글자 묶음이 들어 있는 문장을 찾아 번역본의 그 문장을 칠함
// =====================================================================
const itemCache = {}; // 쪽 번호 → 글자 조각 목록 (한 번 구하면 재사용)
async function pageItems(pdf, n) {
  const key = pdf.fingerprints?.[0] + ':' + n;
  if (!itemCache[key]) {
    const page = await pdf.getPage(n);
    const vp = page.getViewport({ scale: 1 }); // 펜 선과 같은 기준(배율 1, 왼쪽 위가 0)
    const items = (await page.getTextContent()).items.filter(it => it.str && it.str.trim());
    itemCache[key] = items.map(it => {
      const t = pdfjsLib.Util.transform(vp.transform, it.transform);
      const h = Math.hypot(t[2], t[3]); // 글자 높이
      return { str: it.str, x0: t[4], x1: t[4] + it.width, y0: t[5] - h, y1: t[5] + h * 0.25 };
    });
  }
  return itemCache[key];
}
const norm = t => t.toLowerCase().replace(/-\s*$/, '').replace(/\s+/g, ' ').trim();

// 한 쪽의 형광펜 선들 → 칠해진 글자 묶음 목록 [{t: 글자, c: 색}]
async function hlChanged(n) {
  const paper = S.paper, pdf = doc;
  if (!paper || !pdf || pdf.kind === 'docx') return; // 워드는 번역본이 없어서 맞출 필요 없음
  const strokes = (paper.ink[n] || []).filter(s => s.tool === 'hl');
  const items = strokes.length ? await pageItems(pdf, +n) : [];
  const out = [];
  for (const s of strokes) {
    s.id ||= newId(); // 예전에 그린 선에는 이름표가 없음
    const range = new Map(); // 조각 → [칠한 첫 글자, 마지막 글자]
    const pad = s.width / 2; // 형광펜 굵기의 절반만큼 여유
    // 점 사이가 멀면 중간 점을 채워서 빠짐없이 확인
    const pts = [];
    s.pts.forEach(([x, y], i) => {
      const [px, py] = s.pts[Math.max(0, i - 1)];
      const steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 2));
      for (let k = 1; k <= steps; k++) pts.push([px + (x - px) * k / steps, py + (y - py) * k / steps]);
    });
    for (const [x, y] of pts) for (const it of items) {
      if (x < it.x0 || x > it.x1 || y < it.y0 - pad || y > it.y1 + pad) continue;
      const i = Math.min(it.str.length - 1, Math.floor((x - it.x0) / (it.x1 - it.x0) * it.str.length));
      const r = range.get(it) || [i, i];
      range.set(it, [Math.min(r[0], i), Math.max(r[1], i)]);
    }
    for (const [it, [a, b]] of range) {
      // 칠한 범위를 낱말 경계까지 넓힘 (낱말 중간에서 잘리지 않게)
      let s0 = a, s1 = b + 1;
      while (s0 > 0 && /\S/.test(it.str[s0 - 1])) s0--;
      while (s1 < it.str.length && /\S/.test(it.str[s1])) s1++;
      // 문장 끝(. ! ?)에서 나눠서, 한 줄에 두 문장이 걸쳐 있어도 각각 찾도록
      for (const piece of it.str.slice(s0, s1).split(/(?<=[.!?])\s+/)) {
        const t = norm(piece);
        if (t.length >= 3) out.push({ t, c: s.color, id: s.id });
      }
    }
  }
  paper.hl ||= {};
  paper.hl[n] = out;
  save();
  if (paper === S.paper) renderTrPage(+n);
}
// ---------------------------------------------------------------------
// 반대 방향: 번역본 형광펜 → 원문의 같은 문장 자리에 같은 색
// ① 번역본에서 형광펜이 지나간 한글 문장을 찾고, 그 문장과 짝인 영어 문장을 기억 (sentsUnder)
// ② 원문 쪽 글자 조각들을 이어 붙인 글에서 그 영어 문장을 찾아,
//    문장이 걸친 조각마다 칠할 네모를 계산 (trHlChanged)
//    네모 왼쪽 = 조각 왼쪽 + 조각 너비 × (첫 글자 순서 ÷ 조각 글자 수) → 글자 수 비율만큼 너비를 나눠 가짐
// ---------------------------------------------------------------------
function sentsUnder(tp, s) {
  const t = S.paper.tr?.[tp.dataset.n];
  if (!t) return [];
  const got = new Set();
  s.pts.forEach(([x, y], i) => {
    const [px, py] = s.pts[Math.max(0, i - 1)];
    const steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 3)); // 3 PDF 단위마다 확인
    for (let k = 1; k <= steps; k++) {
      const sp = sentAt(tp, px + (x - px) * k / steps, py + (y - py) * k / steps); // 번역 쪽 그림에서 문장을 그린 자리
      if (sp) got.add(sp.b + ':' + sp.s);
    }
  });
  return [...got].map(k => { const [b, i] = k.split(':'); return t.blocks[b]?.sents[i]?.en; }).filter(Boolean);
}
async function trHlChanged(n) {
  const paper = S.paper, pdf = doc;
  if (!paper || !pdf) return;
  const strokes = (paper.inkT?.[n] || []).filter(s => s.tool === 'hl' && s.sents?.length);
  const items = strokes.length ? await pageItems(pdf, +n) : [];
  // 쪽 글자를 영문·숫자만 소문자로 이어 붙인 긴 글 + 각 글자가 "몇 번째 조각의 몇 번째 글자"인지
  let all = '';
  const at = [];
  items.forEach((it, j) => { for (let i = 0; i < it.str.length; i++) if (/[a-z0-9]/i.test(it.str[i])) { all += it.str[i].toLowerCase(); at.push([j, i]); } });
  const out = [];
  for (const s of strokes) {
    const rects = [];
    for (const en of s.sents) {
      const q = en.toLowerCase().replace(/[^a-z0-9]/g, '');
      const k = q ? all.indexOf(q) : -1;
      if (k < 0) continue;
      const span = new Map(); // 조각 번호 → [첫 글자, 마지막 글자]
      for (let z = k; z < k + q.length; z++) {
        const [j, i] = at[z], v = span.get(j) || [i, i];
        span.set(j, [Math.min(v[0], i), Math.max(v[1], i)]);
      }
      for (const [j, [a, b]] of span) {
        const it = items[j], L = it.str.length, w = it.x1 - it.x0;
        rects.push([it.x0 + w * a / L, it.y0, it.x0 + w * (b + 1) / L, it.y1]);
      }
    }
    if (rects.length) out.push({ id: s.id, c: s.color, a: s.alpha, rects });
  }
  (paper.hlT ||= {})[n] = out;
  save();
  if (paper === S.paper) { const d = orig.querySelector(`.page[data-n="${n}"]`); d && redrawPage(d); }
}
// 문장(영어)이 칠해졌으면 그 색을, 아니면 null
function sentenceColor(n, en) {
  const marks = S.paper.hl?.[n];
  if (!marks?.length) return null;
  const e = norm(en);
  return marks.find(m => e.includes(m.t))?.c || null;
}

// ---------- ⑤ 번역 칸에 표시 ----------
const TR_LABEL = { oss: '오픈소스 번역', 'oss+review': '오픈소스 + 무료 AI 검토', gemini: '무료 AI(Gemini) 번역', claude: '유료 AI(Claude) 번역' };
function renderTrPage(n) {
  const b = trBlock(n), t = S.paper.tr?.[n];
  if (!b || !t) return;
  b.querySelector('.tstat').textContent = (TR_LABEL[t.by] || '') + (t.note ? ' · ' + t.note : '');
  setRedo(b, t.by === 'oss' || t.by === 'oss+review' ? 'ai' : null);
  if (S.settings.trView !== 'text') { // 기본: 원문 모양 (화면 근처 쪽만 그림, 나머지는 보일 때)
    const tp = b.querySelector('.tpage');
    if (tp) tp.dataset.w = '';
    if (tp || nearView(b)) renderTrLayout(b, n, t);
    return;
  }
  let html = '', fig = false;
  for (const k of t.blocks) {
    if (k.type === 'skip') { // 그림·표 속 글자: 연달아 나오면 한 번만 표시
      if (!fig) html += '<p class="fig">[그림·표 — 원문 참고]</p>';
      fig = true;
      continue;
    }
    fig = false;
    if (k.type === 'cap') html += `<p class="cap">${esc(k.text)}</p>`; // 캡션은 번역하지 않고 원문 그대로
    else {
      const tag = k.type === 'h' ? 'h4' : 'p';
      html += `<${tag}>${k.sents.map((s, i) => {
        const c = sentenceColor(n, s.en); // 원문에서 이 문장을 형광펜으로 칠했으면 같은 색
        return `<span class="s${c ? ' hlmark' : ''}" data-s="${i}"${c ? ` style="--hc:${c}"` : ''}>${esc(s.ko)}</span>`;
      }).join(' ')}</${tag}>`;
    }
  }
  b.querySelector('.tbody').innerHTML = html || '<p class="fig">이 쪽에는 번역할 본문이 없어요.</p>';
}

// =====================================================================
// 원문 모양 번역본 (26.12.3.1부터 "새로 그린 쪽 그림")
// ---------------------------------------------------------------------
// 예전: 원문 쪽 그림 위에 흰 글상자(화면 글자)를 얹음
//   → 확대하는 동안 쪽 그림만 커지고 글상자 글자는 그대로라 모양이 어긋났다가, 손을 떼면 다시 맞춰졌음
// 지금: 번역 쪽을 그림 한 장으로 새로 그림 (원문 쪽을 그리듯이)
//   ① 원문 쪽 그림(사진·그래프·표·선·캡션 그대로)
//   ② 번역한 문단(본문·제목) 자리의 영어를 지우고(흰색), 그 자리에 한글을 그림
//      글자 크기 = 원문 글자 크기에서 시작해, 넘치면 줄여서 맞춤 (다운로드용 번역본과 같은 방식)
//   → 원문 쪽과 똑같이 확대·축소됨 (손가락으로 키우는 동안 함께 커지고, 손을 떼면 선명하게 다시 그림)
// =====================================================================
async function renderTrLayout(b, n, t) {
  const body = b.querySelector('.tbody');
  // 예전(26.11.2.2 이전)에 번역해 저장된 쪽에는 자리 정보가 없음 → PDF에서 다시 읽어 붙임 (번역은 그대로)
  if (t.blocks.some(k => (k.type === 'p' || k.type === 'h') && !k.box)) {
    const paper = S.paper, fresh = await pageBlocks(doc, n);
    if (paper !== S.paper) return;
    if (fresh.length === t.blocks.length && fresh.every((f, i) => f.text === t.blocks[i].text)) {
      fresh.forEach((f, i) => { t.blocks[i].box = f.box; t.blocks[i].h = f.h; });
      save();
    } else { // 문단 나누는 방식이 바뀌어 짝이 안 맞음 → 글만 보기로 보여 주고 안내
      S.settings.trView = 'text'; renderTrPage(n); S.settings.trView = 'page';
      b.querySelector('.tstat').textContent += ' · "다시 번역"을 누르면 원문 모양으로 보여요';
      setRedo(b, 'redo');
      return;
    }
  }
  let tp = body.querySelector('.tpage');
  if (!tp) {
    body.innerHTML = '';
    tp = document.createElement('div');
    tp.className = 'tpage';
    tp.dataset.n = n;
    const page = await doc.getPage(n);
    const v = page.getViewport({ scale: 1 });
    tp.style.aspectRatio = `${v.width} / ${v.height}`;
    tp.baseW = v.width; // 펜 위치 기준 (원문 쪽과 같음)
    tp.baseH = v.height;
    // 번역 쪽 그림 · 형광펜 필름 · 볼펜·연필 필름 순서로 겹침
    tp.innerHTML = '<canvas class="pg"></canvas><canvas class="hl"></canvas><canvas class="ink"></canvas>';
    body.appendChild(tp);
    trRO.observe(tp); // 크기가 정해지거나 바뀌면(화면 돌림·탭 전환) 다시 그림
  }
  layoutTrPage(tp);
}
const trRO = new ResizeObserver(es => es.forEach(e => layoutTrPage(e.target)));
function layoutTrPage(tp) {
  const w = tp.clientWidth;
  if (!w || zooming || !nearView(tp)) return; // 숨겨짐·먼 쪽 → 보일 때 다시 불림 / 확대하는 중이면 끝난 뒤에 (원문 쪽과 같음)
  if (+tp.dataset.w === w) return;
  tp.dataset.w = w;
  drawTrCanvas(tp, w);
  const dpr = sharp(w, { width: tp.baseW, height: tp.baseH });
  for (const c of tp.querySelectorAll(':scope > .hl, :scope > .ink')) { c.width = w * dpr; c.height = w * dpr * tp.baseH / tp.baseW; }
  redrawPage(tp); // 펜 선 다시 그림
}
async function drawTrCanvas(tp, w) {
  const d = doc, n = +tp.dataset.n, t = S.paper.tr?.[n];
  if (!t) return;
  const page = await d.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const k = w / base.width * sharp(w, base); // 그림 배율 = 화면 너비에 맞춘 배율 × 선명도 배율
  const vp = page.getViewport({ scale: k });
  const c = document.createElement('canvas');
  c.className = 'pg';
  c.width = vp.width; c.height = vp.height;
  const g = c.getContext('2d');
  await page.render({ canvasContext: g, viewport: vp }).promise;
  const rects = drawTrText(g, t, vp.width, vp.height, en => sentenceColor(n, en));
  if (d !== doc || +tp.dataset.w !== w) return; // 그리는 사이 논문이나 크기가 바뀜
  // 문장마다 그린 자리(PDF 단위 = 픽셀 ÷ 그림 배율) → 형광펜·지우개가 어느 문장 위인지 찾을 때 씀
  tp.sents = rects.map(r => ({ ...r, rects: r.rects.map(q => q.map(v => v / k)) }));
  tp.querySelector('.pg').replaceWith(c);
}
// 번역 글을 쪽 그림 위에 그림. 문장마다 그린 자리(픽셀)를 돌려줌: [{ b: 문단 번호, s: 문장 번호, rects }]
function drawTrText(g, t, W, H, colorOf) {
  const out = [];
  t.blocks.forEach((k, bi) => {
    if ((k.type !== 'p' && k.type !== 'h') || !k.box) return;
    // 비율(0~1) × 그림 크기 = 픽셀 위치
    const x = k.box[0] * W, y = k.box[1] * H, w = (k.box[2] - k.box[0]) * W, h = (k.box[3] - k.box[1]) * H;
    const got = drawFitted(g, k.sents.map(s => ({ text: s.ko, color: colorOf(s.en) })), x, y, w, h, k.h * W, k.type === 'h');
    got.forEach((rects, si) => out.push({ b: bi, s: si, rects }));
  });
  return out;
}
// 펜 끝 자리(PDF 단위)에 있는 번역 문장
function sentAt(tp, x, y) {
  return (tp.sents || []).find(r => r.rects.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1));
}
// 번역 쪽 위 버튼
//  [AI로 번역] (오픈소스로 번역한 쪽): 유료/무료 AI를 골라 이 쪽만 새로 번역해서 바꿈
//  [다시 번역] (번역이 실패한 쪽): 지금 번역 설정으로 다시
trans.addEventListener('click', async e => {
  const btn = e.target.closest('[data-redo]');
  if (!btn) return;
  const n = +btn.dataset.redo, paper = S.paper, pdf = doc, b = trBlock(n);
  let opt = { replace: true };
  if (btn.dataset.kind === 'ai') {
    const tier = await askAiRedo(n);
    if (!tier) return;
    opt.eng = { mode: 'ai', tier };
  }
  btn.hidden = true;
  trFailed.delete(n);
  setTrStatus(n, (opt.eng ? (opt.eng.tier === 'paid' ? '유료 AI(Claude)' : '무료 AI(Gemini)') : ENG_LABEL()) + '로 번역 중…');
  try { await translatePage(paper, pdf, n, opt); } // 끝나면 이 쪽만 새 번역 쪽으로 바뀜
  catch (err) {
    if (paper !== S.paper) return;
    if (paper.tr[n]) { renderTrPage(n); toast(`${n}쪽 AI 번역 실패: ${err.message || err} (오픈소스 번역 그대로)`); }
    else { trFailed.add(n); trFail(n, err.message || String(err)); }
  }
});
// 이 논문 처음부터 다시 번역 (26.12.10.8): 번역 방법·용어 사전을 바꿨거나, 앱이 문단 나누는 방식을 고쳤을 때
async function retranslateAll() {
  const p = S.paper;
  if (!p?.translate) return;
  const paid = S.settings.mode === 'ai' && S.settings.aiTier === 'paid';
  if (!await askConfirm('이 논문을 처음부터 다시 번역할까요?',
    `지금 번역을 지우고 논문 전체를 ${ENG_LABEL()}(으)로 다시 번역해요.${paid ? ' 유료 AI는 쪽 수만큼 다시 비용이 들어요.' : ''} 형광펜·볼펜·메모는 그대로예요.`, '다시 번역', true)) return;
  $('#trSheet').hidden = true;
  p.tr = {};
  save();
  for (const b of trans.querySelectorAll('.tblock')) { b.querySelector('.tbody').replaceChildren(); b.querySelector('.tstat').textContent = ''; setRedo(b, null); }
  if (!landscape()) { portTab = 'trans'; applyPanes(); }
  startTranslation();
}
// "이 쪽을 AI로 번역할까요?" → 'paid' / 'free' / null(취소)
function askAiRedo(n) {
  $('#aiRedoTitle').textContent = `${n}쪽을 AI로 번역할까요?`;
  $('#aiRedo').hidden = false;
  return new Promise(res => {
    $('#aiRedo').onclick = e => {
      const b = e.target.closest('[data-pick]');
      if (!b && e.target !== e.currentTarget) return;
      $('#aiRedo').hidden = true;
      res(b?.dataset.pick || null);
    };
  });
}

// 원문과 번역 칸이 같은 쪽을 보여 줌 (가로 화면에서 나란히 볼 때)
// [26.12.12.8] 예전: 원문을 넘길 때만 번역이 따라감 → 지금: 번역을 넘겨도 원문이 따라감 (양쪽 모두)
//   syncN = 지금 두 칸이 맞춰 둔 쪽 번호. 한쪽을 따라 움직인 칸은 같은 쪽 번호가 나와서 다시 반대로 움직이지 않음
let syncN = 0;
function syncPane(from, sel, to, target) {
  if (trans.hidden || orig.hidden || trans.classList.contains('preparing')) return; // 번역 준비 중에는 번역 칸에 쪽이 없음
  const top = from.getBoundingClientRect().top + 10;
  const page = [...from.querySelectorAll(sel)].find(d => d.getBoundingClientRect().bottom > top); // 화면 맨 위에 걸친 쪽
  const n = page && +page.dataset.n;
  if (!n || n === syncN) return;
  syncN = n;
  const b = target(n);
  if (b) to.scrollTop += b.getBoundingClientRect().top - to.getBoundingClientRect().top; // 그 쪽의 맨 위가 칸 맨 위에 오게
}
orig.addEventListener('scroll', () => syncPane(orig, '.page', trans, trBlock));
trans.addEventListener('scroll', () => syncPane(trans, '.tblock', orig, n => orig.querySelector(`.page[data-n="${n}"]`)));

// =====================================================================
// AI 번역 · AI 검토 (무료 AI = Gemini, 유료 AI = Claude)
// ---------------------------------------------------------------------
// - 채팅이 아니라, 한 쪽의 영어 문장 목록을 보내고 한국어 번역 목록만 돌려받아요.
// - API 키는 이 태블릿 안(앱 저장소)에만 저장되고, 해당 AI 회사로만 보내져요.
// - 유료 AI가 안 되면(로그인·허락 목록·결제 문제·지출 한도) 알림을 띄우고 그 번역만 무료 AI로 해요 (설정은 그대로).
// - 무료 AI도 안 되면(키 없음·무료 한도 초과) 안내만 띄우고 그 쪽 번역을 멈춰요.
// =====================================================================
const GEMINI_MODELS = ['gemini-3.5-flash', 'gemini-3.1-flash-lite']; // 무료 등급 모델 (앞의 것이 안 되면 다음 것)
const CLAUDE_MODEL = 'claude-sonnet-5-5';
// Claude Sonnet 5.5 가격 (100만 토큰당 달러): 입력 $2, 출력 $10 — 공식 가격표 기준
const CLAUDE_PRICE = { in: 2, out: 10 };

class AiError extends Error {
  constructor(msg, kind) { super(msg); this.kind = kind; } // kind: 'pay'(돈·키 문제) / 'limit'(한도) / 'other'
}

// 번역 규칙 (처음에 정한 규칙 그대로)
// keyed=true: 유료 AI(Claude)용 — 문장마다 번호(s1, s2, …)를 붙여 보내고 같은 번호로 받음 (26.12.2.1)
function rules(keyed) {
  const g = S.settings.glossary.map(x => `- ${x.en} → ${x.ko ? `${x.en}(${x.ko})` : `${x.en} (영어 그대로)`}`).join('\n');
  return `너는 공학 논문 전문 번역가다. 영어 논문 문장들을 한국어로 번역한다.
규칙:
1. 단순 직역이 아니라, 영어를 모르는 공학 대학원생이 내용을 정확히 이해할 수 있게 자연스러운 한국어 학술체(~다)로 쓴다. 원문에 없는 내용은 추가하지 않는다.
2. 학술 용어: 한국 학계에서 널리 쓰는 한글 용어가 있으면 "영어(한글)" 형태로 쓴다. 예: heat flux(열유속). 널리 쓰는 한글 용어가 없으면 영어 그대로 두고, 직역하거나 새 용어를 지어내지 않는다.
3. 아래 "내 용어 사전"의 용어는 반드시 지정된 형태로 쓴다.
4. 수식, 기호, 숫자, 단위, 변수 이름, 인용 번호([1] 등)는 바꾸지 않는다.
${keyed
  ? '5. 입력의 번호(s1, s2, …) 하나마다 그 문장 하나의 번역을 같은 번호에 넣어 JSON 객체 하나로만 답한다. 문장이 중간에 끊겨 있거나 짧은 제목·조각이어도 다른 번호와 합치거나 나누지 말고 그 부분만 번역한다. 다른 말은 쓰지 않는다.'
  : '5. 입력 문장 개수와 똑같은 개수의 번역을 같은 순서로, JSON 문자열 배열 하나로만 답한다. 다른 말은 쓰지 않는다.'}
내 용어 사전:
${g || '(없음)'}`;
}
const translateAsk = en => `다음 문장들을 번역해라.\n${JSON.stringify(en)}`;
const reviewAsk = (en, ko) => `아래는 영어 원문 문장들과 기계 번역 초안이다. 같은 번호끼리 짝이다.
초안이 맞으면 그대로 두고, 틀린 번역·빠진 내용·용어 규칙 위반만 고쳐서 최종 번역을 답해라.
원문: ${JSON.stringify(en)}
초안: ${JSON.stringify(ko)}`;

// AI 답에서 JSON 배열을 꺼내고, 개수가 맞는지 확인
function parseList(text, n) {
  const a = text.indexOf('['), b = text.lastIndexOf(']');
  let list;
  try { list = JSON.parse(text.slice(a, b + 1)); } catch { throw new AiError('AI 답의 형식이 이상해요', 'other'); }
  if (!Array.isArray(list) || list.length !== n) throw new AiError(`AI가 ${n}문장 중 ${Array.isArray(list) ? list.length : 0}문장만 답했어요`, 'other');
  return list.map(String);
}

// ---------- AI 요청: 시간 제한 ----------
// 답이 너무 오래 안 오면(인터넷 끊김·서버 멈춤) 포기해서 "검토 중…"에 계속 멈춰 있지 않게 함
const AI_TIMEOUT = 120; // 초
async function fetchT(url, opt) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), AI_TIMEOUT * 1000); // 초 × 1000 = 밀리초 (setTimeout은 밀리초 단위)
  try { return await fetch(url, { ...opt, signal: c.signal }); }
  catch { throw new AiError(c.signal.aborted ? `AI 답이 ${AI_TIMEOUT}초 넘게 없어요` : '인터넷 연결을 확인해 주세요', 'other'); }
  finally { clearTimeout(t); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Google 오류 답에 "몇 초 뒤 다시 하라(RetryInfo)"가 있으면 그 초를 꺼냄 (예: "17s" → 17)
function retrySec(data) {
  const d = (data.error?.details || []).find(x => String(x['@type']).endsWith('RetryInfo'));
  const v = parseFloat(d?.retryDelay);
  return Number.isFinite(v) ? v : null;
}

// ---------- 무료 AI: Gemini ----------
// gemini(): 번역용 (문장 목록을 보내고 같은 개수의 번역 목록을 받음)
// geminiCall(): 공통 부분 — 지시문(system)과 질문(ask)을 보내고 답 글을 받음. 요약에서도 씀
async function gemini(ask, n) {
  const r = await geminiCall(rules(), ask, { type: 'ARRAY', items: { type: 'STRING' } });
  return { list: parseList(r.text, n), model: r.model };
}
async function geminiCall(system, ask, schema) {
  const key = S.settings.geminiKey;
  if (!key) throw new AiError('Gemini API 키가 없어요 (설정에서 넣어 주세요)', 'pay');
  let last = null; // 모든 모델이 안 될 때 보여 줄 마지막 오류
  for (const model of GEMINI_MODELS) {
    for (let tries = 0; ; tries++) {
      const res = await fetchT(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: ask }] }],
          generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
        }),
      });
      if (res.status === 404) break; // 이 모델이 없으면 다음 모델로
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
        return { text, model };
      }
      const msg = data.error?.message || res.status;
      if (res.status === 429) {
        // 여러 쪽을 동시에 보내다 "분당 한도"에 잠깐 걸린 경우: Google이 알려 준 시간만큼 기다렸다 2번까지 다시
        const wait = retrySec(data);
        if (wait !== null && wait <= 60 && tries < 2) { await sleep((wait + 1) * 1000); continue; }
        last = new AiError('무료 사용 한도를 다 썼어요. 잠시 뒤 또는 내일 다시 해 주세요', 'limit');
        break; // 한도는 모델마다 따로라서 다음 모델로
      }
      if (res.status >= 500) {
        // 503 "사용자가 많아 바쁨"·500 서버 오류: 잠깐(3초) 기다렸다 한 번 더, 그래도 안 되면 다음 모델로
        if (tries < 1) { await sleep(3000); continue; }
        last = new AiError('Gemini 서버가 지금 바빠요(사용자 많음). 잠시 뒤 다시 해 주세요', 'other');
        break;
      }
      if (res.status === 400 || res.status === 401 || res.status === 403) throw new AiError('Gemini 키를 확인해 주세요 (' + msg + ')', 'pay');
      throw new AiError('Gemini 오류: ' + msg, 'other');
    }
  }
  throw last || new AiError('사용할 수 있는 Gemini 무료 모델을 찾지 못했어요', 'other');
}

// ---------- 유료 AI: Claude ----------
// 문제(26.12.1.1까지): 문장 목록을 배열로 보내면 Claude가 끊긴 문장 조각을 앞뒤와 합쳐서
// "56문장 중 54문장만 답했어요"처럼 개수가 모자라는 일이 있었음 → 그 쪽 전체를 무료 AI로 다시 번역
// 고침: ① 문장마다 번호(s1…)를 붙여 보내고 같은 번호로 받음
//       ② 답 모양(JSON 스키마)을 Claude에 함께 보내서 모든 번호가 꼭 들어 있게 함 (structured outputs)
//       ③ 그래도 빠진 번호가 있으면 빠진 문장만 한 번 더 요청
async function claude(en, again) {
  const keys = en.map((_, i) => 's' + (i + 1));
  const ask = `다음 문장들을 번역해라.\n${JSON.stringify(Object.fromEntries(keys.map((k, i) => [k, en[i]])))}`;
  const schema = { type: 'object', properties: Object.fromEntries(keys.map(k => [k, { type: 'string' }])), required: keys, additionalProperties: false };
  let r;
  try { r = await claudeCall(rules(true), ask, 16000, schema); }
  catch (e) { // 답 모양을 Claude가 못 받아들이면(400, 스키마가 너무 큼 등) 모양 없이 한 번 더
    if (e.kind === 'other' && /schema|grammar|output_config|format/i.test(e.message)) r = await claudeCall(rules(true), ask, 16000);
    else throw e;
  }
  let obj;
  try { obj = JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)); } catch { throw new AiError('AI 답의 형식이 이상해요', 'other'); }
  const list = keys.map(k => typeof obj?.[k] === 'string' ? obj[k] : null);
  let cost = r.cost;
  const miss = list.map((x, i) => x === null ? i : -1).filter(i => i >= 0);
  if (miss.length && !again) { // 빠진 문장만 다시
    const r2 = await claude(miss.map(i => en[i]), true);
    miss.forEach((i, j) => { list[i] = r2.list[j]; });
    cost += r2.cost;
  } else if (miss.length) throw new AiError(`AI가 ${en.length}문장 중 ${en.length - miss.length}문장만 답했어요`, 'other');
  return { list, cost };
}
// 유료 AI 중계 서버 (26.12.9.8): 연구실 Claude 키는 이 서버에만 있음 (worker/claude-relay.js)
// 이 기기에 개인 Claude 키가 없으면 → 구글 로그인 열쇠를 들고 중계 서버로 요청
// 중계 서버가 "우리 앱의 로그인인지 + 허락된 이메일인지" 확인한 뒤 Claude에 대신 물어봄
const RELAY_URL = 'https://paper-study-claude.a90985220.workers.dev/';
async function claudeCall(system, ask, maxTokens, schema) {
  const key = S.settings.claudeKey;
  let url = 'https://api.anthropic.com/v1/messages', headers;
  if (key) headers = { // 개인 키: Claude에 바로
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true', // 앱 안에서 직접 부를 때 필요한 표시
  };
  else { // 연구실 중계 서버
    if (!Sync.on()) throw new AiError('유료 AI는 구글 로그인 후 쓸 수 있어요 (설정 → 구글 계정)', 'pay');
    let t;
    try { t = await GAuth.token(false); } catch (e) { throw new AiError(e.message, 'pay'); }
    url = RELAY_URL;
    headers = { Authorization: 'Bearer ' + t };
  }
  const res = await fetchT(url, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    // Claude Sonnet 5.5는 기본으로 "먼저 생각하기"를 켜고, 그 생각도 max_tokens(답 길이 한도)를 함께 씀
    // → 생각이 길면 답이 중간에 잘려 "형식이 이상해요" 오류가 났음 (26.11.8.8에서 고침)
    // thinking: between_tools = 먼저 생각하기 끄기(Sonnet 5.5 방식), effort: medium = 적당한 노력(비용·시간 절약)
    body: JSON.stringify({
      model: CLAUDE_MODEL, max_tokens: maxTokens, system, messages: [{ role: 'user', content: ask }],
      thinking: { type: 'between_tools' },
      // schema가 있으면 답 모양(JSON 스키마)도 함께 보냄 → Claude가 그 모양대로만 답함
      output_config: { effort: 'medium', ...(schema && { format: { type: 'json_schema', schema } }) },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error?.message || res.status;
    if (!key && res.status === 401) await GAuth.invalidate(); // 중계 서버가 로그인 열쇠를 거절 → 다음에 새로 받기
    const spendCap = res.status === 429 && data.error?.details?.error_code === 'enforced_spend_limit_reached';
    // 401 키 문제 · 402 결제 문제 · 403 권한 · 400 지출 한도 · 429 월 지출 한도 → 유료 사용 불가
    if ([401, 402, 403].includes(res.status) || spendCap || (res.status === 400 && /credit|billing|spend|balance/i.test(msg)))
      throw new AiError(msg, 'pay');
    throw new AiError('Claude 오류: ' + msg, 'other');
  }
  const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  const u0 = data.usage || {};
  S.settings.claudeSpent = (S.settings.claudeSpent || 0) + (u0.input_tokens || 0) / 1e6 * CLAUDE_PRICE.in + (u0.output_tokens || 0) / 1e6 * CLAUDE_PRICE.out;
  if (data.stop_reason === 'max_tokens') throw new AiError('AI 답이 너무 길어 중간에 잘렸어요. 다시 만들어 주세요', 'other');
  if (data.stop_reason === 'refusal') throw new AiError('AI가 이 요청에는 답하지 않았어요', 'other');
  // 실제 비용 = 입력 토큰 ÷ 100만 × 입력 단가 + 출력 토큰 ÷ 100만 × 출력 단가
  // (가격표가 "100만 토큰당" 가격이라 100만으로 나눈 뒤, 쓴 양만큼 단가를 곱함)
  // (쓴 금액은 위에서 이미 더함 — 잘린 답도 토큰은 쓴 것이라 금액에 넣음)
  const cost = (u0.input_tokens || 0) / 1e6 * CLAUDE_PRICE.in + (u0.output_tokens || 0) / 1e6 * CLAUDE_PRICE.out;
  return { text, cost };
}

// 위쪽 알림 띠
function notice(msg) {
  const el = $('#trNotice');
  el.querySelector('span').textContent = msg;
  el.hidden = false;
}
$('#trNotice').querySelector('button').onclick = () => { $('#trNotice').hidden = true; };

// 한 쪽의 문장들을 AI로 번역. 결과: { list, by(누가 번역했나), note }
async function aiTranslate(en, tier = S.settings.aiTier) {
  if (tier === 'paid') {
    try {
      const r = await claude(en);
      return { list: r.list, by: 'claude', note: `약 $${r.cost.toFixed(3)}` };
    } catch (e) {
      // 유료를 못 쓰면 이번만 무료 AI로 (설정은 그대로 — 드라이브로 다른 기기 설정까지 바뀌지 않게, 26.12.9.8)
      if (e.kind === 'pay') notice(`유료 AI(Claude)를 쓸 수 없어요: ${e.message} → 무료 AI(Gemini)로 번역해요.`);
      else notice(`유료 AI 오류(${e.message}) → 이 쪽은 무료 AI로 번역해요.`);
    }
  }
  const r = await gemini(translateAsk(en), en.length);
  return { list: r.list, by: 'gemini', note: r.model };
}

// ---------- 번역 칸 위 버튼 줄: 무료/유료 AI 또는 AI 검토 ----------
// (26.11.5.6부터 번역 칸 위가 아니라 위쪽 [번역 설정] 버튼을 누르면 뜨는 창 안에 있음 → 번역본을 가리지 않음)
function renderAiBar() {
  const bar = $('#aiBar');
  // 번역 엔진 3가지 중 하나: 유료 AI(Claude) / 무료 AI(Gemini) / 오픈소스 번역 (26.11.8.8)
  const eng = S.settings.mode === 'oss' ? 'oss' : S.settings.aiTier;
  bar.innerHTML = `<div class="setrow"><span class="lbl">번역 방법</span><div class="seg">
      <button data-treng="paid" aria-pressed="${eng === 'paid'}">유료 AI (Claude)</button>
      <button data-treng="free" aria-pressed="${eng === 'free'}">무료 AI (Gemini)</button>
      <button data-treng="oss" aria-pressed="${eng === 'oss'}">오픈소스 번역</button></div></div>`
    + (eng === 'oss'
      ? `<div class="setrow"><span class="lbl">무료 AI 검토</span>
         <button class="switch" data-review aria-pressed="${S.settings.review}"><i></i><span>${S.settings.review ? '켜짐' : '꺼짐'}</span></button>
         <small>오픈소스 번역의 틀린 곳을 무료 AI가 고쳐요</small></div>` : '')
    // 보기 방식: 원문 모양(사진 포함, 기본) / 글만 (글자가 너무 작을 때)
    + `<div class="setrow"><span class="lbl">보기</span><div class="seg">
      <button data-view="page" aria-pressed="${S.settings.trView !== 'text'}">원문 모양</button>
      <button data-view="text" aria-pressed="${S.settings.trView === 'text'}">글만</button></div></div>
    <p class="sub">이미 번역된 쪽은 그대로예요. 오픈소스로 번역한 쪽은 그 쪽의 [AI로 번역]으로 바꿀 수 있어요.</p>
    <button class="btn" data-retr>이 논문 처음부터 다시 번역</button>`;
}
$('#trBtn').onclick = () => { renderAiBar(); $('#trSheet').hidden = false; };
// 창 닫기: [닫기] 버튼 또는 창 바깥 어두운 곳
for (const id of ['#trSheet', '#sumSheet'])
  $(id).addEventListener('click', e => { if (e.target === e.currentTarget || e.target.closest('[data-close]')) e.currentTarget.hidden = true; });
document.addEventListener('click', e => {
  if (e.target.closest('#aiBar [data-retr]')) { retranslateAll(); return; }
  const t = e.target.closest('#aiBar [data-treng]');
  if (t) {
    const v = t.dataset.treng;
    if (v === 'oss') S.settings.mode = 'oss';
    else { S.settings.mode = 'ai'; S.settings.aiTier = v; }
    save(); renderAiBar(); toast('새로 번역하는 쪽부터 적용돼요');
  }
  const v = e.target.closest('#aiBar [data-view]');
  if (v) {
    S.settings.trView = v.dataset.view; save(); renderAiBar();
    trans.classList.toggle('textview', v.dataset.view === 'text');
    for (const n of Object.keys(S.paper.tr || {})) { trBlock(n)?.querySelector('.tbody').replaceChildren(); renderTrPage(+n); }
  }
  if (e.target.closest('#aiBar [data-review]')) { S.settings.review = !S.settings.review; save(); renderAiBar(); toast('새로 번역하는 쪽부터 적용돼요'); }
});

// =====================================================================
// 논문 요약 (26.11.5.6) — 위쪽 [요약] 버튼
// ---------------------------------------------------------------------
// ① AI 요약: 논문 본문 전체를 AI(무료 Gemini / 유료 Claude — 번역 설정과 같은 선택)에 보내
//    한 줄 요약 · 목적 · 방법 · 결과 · 결론 · 논문에 적힌 한계 · 핵심 용어로 정리.
//    항목마다 근거 쪽 (p.3)을 붙이게 하고, 누르면 그 쪽으로 이동 → 직접 확인 가능
// ② AI 없이 요약: AI를 쓰지 않음. 논문에서 자주 나오는 핵심 낱말이 많이 든 문장을 골라
//    원문 그대로 보여 줌 (새 문장을 지어내지 않음). 인터넷 없이 됨.
//    번역을 켠 논문이면 고른 문장을 태블릿 안 번역기로 번역해서 같이 보여 줌
// 만든 요약은 논문에 저장 → 다음에 열면 바로 보임
// =====================================================================
const REF_HEAD = /^\s*(\d+\.?\s*)?(references|bibliography|참고\s*문헌)\s*$/i; // 참고문헌부터는 요약에 안 씀
// 논문 요약 창 (26.11.8.8): 위 줄 = 무엇을 [논문 요약 · 경계조건 및 표 · 방법론]
//                          아래 줄 = 어떻게 [유료 AI(Claude) · 무료 AI(Gemini) · AI 없이(오픈소스)]
// 결과는 "무엇을:어떻게"마다 따로 저장 (예: summary:free, params:none)
let sumKind = 'summary';
const KIND_NAME = { summary: '논문 요약', params: '경계조건 및 표', method: '방법론' };
const ENGINE_NAME = { paid: '유료 AI(Claude)', free: '무료 AI(Gemini)', none: 'AI 없이' };
const sumEngine = () => S.settings.sumEngine || 'free';
// 예전 버전에 저장된 결과를 새 이름으로 옮김 (ai·basic·params·method → 무엇을:어떻게)
function getSum(p, kind, engine) {
  const sm = p.summary ||= {};
  const tierOf = r => r.by === 'claude' ? 'paid' : 'free';
  if (sm.ai) { sm['summary:' + tierOf(sm.ai)] ||= sm.ai; delete sm.ai; }
  if (sm.basic) { sm['summary:none'] ||= sm.basic; delete sm.basic; }
  for (const k of ['params', 'method']) if (sm[k]) { sm[k + ':' + tierOf(sm[k])] ||= sm[k]; delete sm[k]; }
  return sm[kind + ':' + engine];
}
// 진행 중인 정리 작업: "논문번호:종류" → { msg: 지금 하는 일, t0: 시작 시각 }
// (26.11.6.8) 논문마다·종류마다 따로 관리 → 한 논문을 요약하는 중에 다른 논문을 열어도 그 논문은 영향 없음
const sumJobs = new Map();
const jobKey = (p, kind, engine) => `${p.id}:${kind}:${engine}`;

// 논문 본문 모으기: 쪽마다 제목·본문 문단만 (그림 속 글자·표·캡션 제외), 참고문헌에서 멈춤
// all = true: 표·그림 속 글자와 캡션도 넣음 (조건·수치 표는 논문의 표 안에 값이 많아서)
async function paperBody(pdf, all) {
  const out = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    for (const b of await pageBlocks(pdf, n)) {
      if (b.type === 'h' && REF_HEAD.test(b.text)) return out;
      if (b.type === 'p' || b.type === 'h' || all) out.push({ n, type: b.type, text: b.text });
    }
  }
  return out;
}
// AI에 보낼 본문 글: 줄마다 앞에 [p.쪽번호] (제목은 ##, 표·그림 글자는 표시를 붙임)
function bodyText(body) {
  let text = body.map(b => `[p.${b.n}] ${b.type === 'h' ? '## ' : b.type === 'skip' ? '(표·그림 글자) ' : b.type === 'cap' ? '(캡션) ' : ''}${b.text}`).join('\n');
  const cut = text.length > SUM_MAX;
  return { text: cut ? text.slice(0, SUM_MAX) : text, cut };
}
// AI에게 JSON으로 답을 받는 공통 부분: 유료(Claude)를 골랐으면 먼저 시도, 돈·키 문제면 무료(Gemini)로
// tier: 'paid'(유료 Claude) / 'free'(무료 Gemini) — 논문 요약 창의 [만드는 방법] 버튼에서 고름
async function aiJson(system, ask, schema, maxTokens, tier) {
  const parse = t => {
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    try { return JSON.parse(t.slice(a, b + 1)); } catch { throw new AiError('AI 답의 형식이 이상해요. 다시 만들어 주세요', 'other'); }
  };
  if (tier === 'paid') {
    try {
      const r = await claudeCall(system, ask, maxTokens);
      return { data: parse(r.text), by: 'claude', note: `약 $${r.cost.toFixed(3)}` };
    } catch (e) {
      if (e.kind === 'pay') notice(`유료 AI(Claude)를 쓸 수 없어요: ${e.message} → 무료 AI(Gemini)로 만들어요.`);
      else notice(`유료 AI 오류(${e.message}) → 무료 AI로 만들어요.`);
    }
  }
  const r = await geminiCall(system, ask, schema);
  return { data: parse(r.text), by: 'gemini', note: r.model };
}

function sumRules() {
  const g = S.settings.glossary.map(x => `- ${x.en} → ${x.ko ? `${x.en}(${x.ko})` : `${x.en} (영어 그대로)`}`).join('\n');
  return `너는 공학 논문을 읽고 핵심을 정리해 주는 연구 조교다.
규칙:
1. 아래 논문 본문에 적힌 내용만 근거로 쓴다. 본문에 없는 내용, 추측, 외부 지식은 쓰지 않는다. 본문에서 확인할 수 없으면 "본문에 없음"이라고 쓴다.
2. 영어를 모르는 공학 대학원생이 바로 이해할 수 있게 쉬운 한국어 학술체(~다)로 쓴다.
3. 학술 용어: 한국 학계에서 널리 쓰는 한글 용어가 있으면 "영어(한글)" 형태로 쓴다. 없으면 영어 그대로 두고, 직역하거나 새 용어를 지어내지 않는다.
4. 숫자, 단위, 기호, 변수 이름은 원문 그대로 쓴다.
5. 각 항목 끝에 근거가 있는 쪽 번호를 (p.3)처럼 붙인다. 본문 앞의 [p.N] 표시가 쪽 번호다.
6. 한계(limits)는 논문 저자가 직접 적은 한계만 쓴다. 없으면 빈 배열.
7. 정해진 JSON 형식으로만 답한다.
내 용어 사전:
${g || '(없음)'}`;
}
const SUM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    oneLine: { type: 'STRING' }, purpose: { type: 'STRING' },
    method: { type: 'ARRAY', items: { type: 'STRING' } }, results: { type: 'ARRAY', items: { type: 'STRING' } },
    conclusion: { type: 'STRING' }, limits: { type: 'ARRAY', items: { type: 'STRING' } },
    terms: { type: 'ARRAY', items: { type: 'OBJECT', properties: { term: { type: 'STRING' }, meaning: { type: 'STRING' } }, required: ['term', 'meaning'] } },
  },
  required: ['oneLine', 'purpose', 'method', 'results', 'conclusion', 'limits', 'terms'],
};
const SUM_FORMAT = `{"oneLine": "한 줄 요약", "purpose": "연구 목적", "method": ["방법 1", "..."], "results": ["주요 결과 1", "..."], "conclusion": "결론", "limits": ["저자가 적은 한계", "..."], "terms": [{"term": "핵심 용어", "meaning": "쉬운 설명"}]}`;
const SUM_MAX = 120000; // 본문 글자 수 상한 (너무 긴 논문은 앞부분 12만 자까지만 → 무료 한도·비용 보호)

async function aiSummary(pdf, tier) {
  const { text, cut } = bodyText(await paperBody(pdf));
  const r = await aiJson(sumRules(), `다음 논문 본문을 요약해라. 답 형식: ${SUM_FORMAT}\n\n${text}`, SUM_SCHEMA, 16000, tier);
  return { ...r, cut };
}

// =====================================================================
// 방법론 정리 (26.11.5.8)
// ① 조건·수치 표: 경계조건 · 형상·치수 · 재료 물성 · 운전 조건 · 격자 · 해석 설정 · 실험 조건을
//    논문에 적힌 값 그대로(계산·단위 변환 없이) 분류별 표로. 행마다 근거 쪽
// ② 연구 방법: 연구 대상 · 방식(해석/실험/이론) · 사용 도구 · 핵심 기법(예: CFD의 MRF) · 진행 순서 · 검증
//    기법마다 "논문에서 어떻게 썼나"(논문 내용)와 "AI 일반 설명"(이해를 돕는 일반 설명)을 나눠서 보여 줌
// 둘 다 AI(번역 설정과 같은 무료/유료)를 쓰고, 표 안의 글자까지 AI에 보냄
// =====================================================================
const termRule = () => {
  const g = S.settings.glossary.map(x => `- ${x.en} → ${x.ko ? `${x.en}(${x.ko})` : `${x.en} (영어 그대로)`}`).join('\n');
  return `학술 용어: 한국 학계에서 널리 쓰는 한글 용어가 있으면 "영어(한글)" 형태로 쓴다. 없으면 영어 그대로 두고, 직역하거나 새 용어를 지어내지 않는다.
내 용어 사전:
${g || '(없음)'}`;
};
const PARAM_CATS = ['형상·치수', '경계조건', '재료 물성', '운전·하중 조건', '격자(메쉬)', '해석 설정', '실험 조건', '기타'];
const paramRules = () => `너는 공학 논문에서 연구 조건과 수치를 빠짐없이 찾아 표로 정리하는 연구 조교다.
규칙:
1. 논문에 실제로 적힌 값만 쓴다. 계산, 단위 변환, 추정, 반올림을 하지 않는다. 숫자와 단위는 원문 표기 그대로 쓴다.
2. 찾을 것과 분류(category)는 다음 중 하나: ${PARAM_CATS.join(', ')}.
   - 형상·치수: 직경, 길이, 두께, 간극, 슬롯·채널 크기, 극수·슬롯수 등
   - 경계조건: 입구·출구·벽·대칭·주기·접촉 조건과 그 값(온도, 열유속, 압력, 속도, 유량, 열전달계수 등)
   - 재료 물성: 밀도, 비열, 열전도도, 점성 등과 어떤 재료인지
   - 운전·하중 조건: 회전수, 전류, 토크, 출력, 손실·발열량 등
   - 격자(메쉬): 셀 수, 격자 종류, y+, 프리즘층, 격자 독립성 결과
   - 해석 설정: 난류 모델, 정상/비정상, 시간 간격, 수렴 기준, 풀이 방식, 소프트웨어
   - 실험 조건: 장비, 센서, 측정 위치·조건
3. 논문의 표(Table) 안 값도 포함한다. 본문 줄 앞의 [p.N]이 쪽 번호이고, "(표·그림 글자)" 줄은 표나 그림에서 나온 글자다. 표 글자는 줄이 섞여 있을 수 있으니, 항목과 값의 짝이 확실할 때만 쓴다.
4. 각 행에 근거 쪽 번호(page, 숫자)를 넣는다.
5. 항목 이름(item)은 한국어로 쓰고, 비고(note)에는 어디에 적용되는 값인지(예: 입구, 회전자, 냉각수) 짧게 쓴다. 단위가 없으면 unit은 빈 문자열.
6. 값이 하나도 없는 분류는 넣지 않는다.
7. ${termRule()}
8. 정해진 JSON 형식으로만 답한다.`;
const PARAM_SCHEMA = {
  type: 'OBJECT',
  properties: { groups: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    category: { type: 'STRING', enum: PARAM_CATS },
    rows: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      item: { type: 'STRING' }, value: { type: 'STRING' }, unit: { type: 'STRING' }, note: { type: 'STRING' }, page: { type: 'INTEGER' } },
      required: ['item', 'value', 'unit', 'note', 'page'] } } }, required: ['category', 'rows'] } } },
  required: ['groups'],
};
const PARAM_FORMAT = `{"groups": [{"category": "${PARAM_CATS[1]}", "rows": [{"item": "입구 속도", "value": "2.5", "unit": "m/s", "note": "냉각수 입구", "page": 4}]}]}`;
const methodRules = () => `너는 공학 논문이 연구를 어떻게 진행했는지 정리하는 연구 조교다.
규칙:
1. 논문에 적힌 내용만 근거로 쓴다(연구 대상, 방식, 도구, 기법, 절차, 검증). 본문에서 확인할 수 없는 것은 쓰지 않는다.
2. approach에는 연구 방식(수치해석, 실험, 이론 해석, 이들의 조합)을 쓴다.
3. tools에는 논문에 적힌 소프트웨어·장비와 그 용도를 쓴다.
4. techniques에는 연구에 쓴 핵심 기법·모델(예: MRF(Moving Reference Frame), k-ω SST 난류 모델, LPTN, 격자 독립성 검사)을 쓴다.
   - paper: 논문에서 그 기법을 어디에 어떻게 썼는지 (논문 내용)
   - why: 논문에 적힌 선택 이유. 없으면 "본문에 없음"
   - explain: 그 기법이 무엇인지 공학 대학원생을 위한 일반 설명 1~2문장. 이것은 논문 내용이 아니라 일반 설명으로 따로 표시된다. 확실한 교과서적 내용만 쓰고, 확실하지 않으면 빈 문자열로 둔다.
5. steps에는 연구를 진행한 순서를 논문 흐름대로 쓴다.
6. validation에는 결과를 어떻게 검증했는지(실험 비교, 문헌 비교, 격자 독립성 등) 쓴다. 없으면 빈 배열.
7. 모든 항목에 근거 쪽 번호(page, 숫자)를 넣는다. 본문 줄 앞의 [p.N]이 쪽 번호다.
8. 쉬운 한국어 학술체(~다)로 쓴다. 숫자·단위·기호는 원문 그대로.
9. ${termRule()}
10. 정해진 JSON 형식으로만 답한다.`;
const pageItem = props => ({ type: 'OBJECT', properties: { ...props, page: { type: 'INTEGER' } }, required: [...Object.keys(props), 'page'] });
const METHOD_SCHEMA = {
  type: 'OBJECT',
  properties: {
    target: { type: 'STRING' }, approach: { type: 'STRING' },
    tools: { type: 'ARRAY', items: pageItem({ name: { type: 'STRING' }, use: { type: 'STRING' } }) },
    techniques: { type: 'ARRAY', items: pageItem({ name: { type: 'STRING' }, paper: { type: 'STRING' }, why: { type: 'STRING' }, explain: { type: 'STRING' } }) },
    steps: { type: 'ARRAY', items: pageItem({ step: { type: 'STRING' } }) },
    validation: { type: 'ARRAY', items: pageItem({ text: { type: 'STRING' } }) },
  },
  required: ['target', 'approach', 'tools', 'techniques', 'steps', 'validation'],
};
const METHOD_FORMAT = `{"target": "연구 대상", "approach": "연구 방식", "tools": [{"name": "STAR-CCM+", "use": "CFD 해석", "page": 3}], "techniques": [{"name": "MRF (Moving Reference Frame)", "paper": "논문에서 쓴 곳과 방법", "why": "논문에 적힌 이유 또는 본문에 없음", "explain": "일반 설명", "page": 3}], "steps": [{"step": "1단계 내용", "page": 2}], "validation": [{"text": "검증 방법", "page": 6}]}`;
async function aiParams(pdf, tier) {
  const { text, cut } = bodyText(await paperBody(pdf, true));
  const r = await aiJson(paramRules(), `다음 논문에서 조건과 수치를 찾아 표로 정리해라. 답 형식: ${PARAM_FORMAT}\n\n${text}`, PARAM_SCHEMA, 32000, tier);
  return { ...r, cut };
}
async function aiMethod(pdf, tier) {
  const { text, cut } = bodyText(await paperBody(pdf, true));
  const r = await aiJson(methodRules(), `다음 논문이 연구를 어떻게 진행했는지 정리해라. 답 형식: ${METHOD_FORMAT}\n\n${text}`, METHOD_SCHEMA, 24000, tier);
  return { ...r, cut };
}

// ---------- AI 없이 요약: 중요한 문장 고르기 ----------
// 점수 매기는 방법 (H. P. Luhn, 1958, "The Automatic Creation of Literature Abstracts"의 낱말 빈도 아이디어를 단순하게 바꾼 것):
//  ① 논문 전체에서 낱말마다 나온 횟수를 셈 (the, and 같은 흔한 낱말은 뺌)
//  ② 문장 점수 = 그 문장 속 낱말들의 "나온 횟수 ÷ 가장 많이 나온 낱말의 횟수"를 더한 값 ÷ √(낱말 수)
//     · 나누는 이유: 횟수를 0~1로 맞춰서 비교하기 쉽게 하고(÷ 최대 횟수),
//       긴 문장이 낱말이 많아서 저절로 점수가 높아지는 것을 줄이기 위해(÷ √낱말 수)
//  ③ 초록·결론 부분 문장, "we propose / results show" 같은 표현이 든 문장은 점수를 조금 더 줌 (× 1.3~1.6)
//  ④ 점수 높은 순으로 고르되, 이미 고른 문장과 낱말이 절반 넘게 겹치면 건너뜀 → 원래 순서대로 보여 줌
const STOP = new Set(('a an the and or but of to in on at by for with from as is are was were be been being this that these those it its ' +
  'we our us they their them he she his her which who whom whose what when where how than then there here such into onto over under ' +
  'also can could may might will would shall should must do does did done have has had not no nor so very more most less least ' +
  'each other some any all both either neither one two three first second using used use based between within without about above ' +
  'below after before during through while however therefore thus hence fig figure figs table tables eq eqs et al ref refs paper study ' +
  'section shown show shows given respectively i ii iii et').split(' '));
const CUE = /\b(we (propose|present|develop|introduce|show|find|found|demonstrate)|this (paper|study|work|thesis)|results? (show|indicate|reveal|suggest)|in conclusion|it (was|is) found|significant(ly)?|improv\w*|increas\w*|decreas\w*|reduc\w*)\b|본 연구|결과[,는]|결론/i;
const words = t => (t.toLowerCase().match(/[a-z][a-z-]{2,}|[가-힣]{2,}/g) || []).filter(w => !STOP.has(w));
const splitKo = t => t.split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);

async function basicSummary(pdf) {
  const body = await paperBody(pdf);
  const sents = [];
  let sec = '';
  for (const b of body) {
    if (b.type === 'h') { sec = b.text.toLowerCase(); continue; }
    const abs = /^abstract\b/i.test(b.text);
    for (const t of (/[가-힣]/.test(b.text) ? splitKo(b.text) : sentences(b.text))) {
      const w = words(t), len = t.split(/\s+/).length;
      if (len < 8 || len > 70 || w.length < 4) continue; // 너무 짧거나(조각) 너무 긴(줄글이 붙은) 문장 제외
      sents.push({ n: b.n, t, w, sec: abs ? 'abstract' : sec });
    }
  }
  if (!sents.length) return [];
  const freq = new Map();
  for (const s of sents) for (const w of s.w) freq.set(w, (freq.get(w) || 0) + 1);
  const top = Math.max(...freq.values());
  for (const s of sents) {
    let v = new Set(s.w).size ? [...new Set(s.w)].reduce((a, w) => a + freq.get(w) / top, 0) / Math.sqrt(s.w.length) : 0;
    if (/abstract|초록|요약/.test(s.sec)) v *= 1.6;
    else if (/conclu|summary|결론/.test(s.sec)) v *= 1.5;
    if (CUE.test(s.t)) v *= 1.3;
    s.v = v;
  }
  const K = Math.min(10, Math.max(5, Math.round(sents.length * 0.05))); // 전체 문장의 5% (최소 5, 최대 10문장)
  const pick = [];
  for (const s of [...sents].sort((a, b) => b.v - a.v)) {
    if (pick.length >= K) break;
    const ws = new Set(s.w);
    // 겹침 = 같은 낱말 수 ÷ 둘 중 짧은 쪽 낱말 수 (0.5가 넘으면 거의 같은 말이라 건너뜀)
    if (pick.some(p => { const o = p.w.filter(w => ws.has(w)).length; return o / Math.min(p.w.length, ws.size) > 0.5; })) continue;
    pick.push(s);
  }
  return sents.filter(s => pick.includes(s)).map(s => ({ n: s.n, en: s.t }));
}

// ---------- AI 없이: 경계조건 및 표 ----------
// 본문과 표 글자에서 "숫자 + 단위"를 찾아 단위 종류별로 모음 (AI 없이 규칙으로만 찾음)
// 항목 이름은 숫자 바로 앞의 원문 글자(최대 7낱말) → 무슨 값인지 짐작할 수 있게
const UNIT_GROUPS = [
  ['열·열전달', ['W/m²K', 'W/m2K', 'W/(m2·K)', 'W/(m²·K)', 'W/(m2K)', 'W/m·K', 'W/mK', 'W/(m·K)', 'J/kgK', 'J/(kg·K)', 'J/kg·K', 'W/m²', 'W/m2']],
  ['밀도·점성', ['kg/m³', 'kg/m3', 'Pa·s', 'Pa s', 'kg/ms', 'm²/s', 'm2/s']],
  ['유량', ['L/min', 'l/min', 'lpm', 'LPM', 'kg/s', 'g/s', 'm³/s', 'm3/s', 'm³/h', 'm3/h']],
  ['속도', ['m/s', 'km/h', 'mm/s']],
  ['압력', ['MPa', 'kPa', 'GPa', 'Pa', 'mbar', 'bar', 'atm']],
  ['온도', ['°C', '℃', 'K']],
  ['회전·주파수', ['rpm', 'r/min', 'RPM', 'kHz', 'Hz']],
  ['힘·토크', ['N·m', 'N m', 'Nm', 'kN', 'N']],
  ['전기·출력', ['kW', 'MW', 'W', 'kV', 'V', 'mA', 'A', 'mH', 'Ω']],
  ['길이·치수', ['mm', 'cm', 'μm', 'µm', 'nm', 'km', 'm']],
  ['비율', ['%']],
];
const UNIT_RE = (() => {
  const all = UNIT_GROUPS.flatMap(([, us]) => us).sort((a, b) => b.length - a.length)
    .map(u => u.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
  // 숫자(소수·범위 포함) + 띄어쓰기(있어도 없어도) + 단위, 단위 뒤에 영문자가 붙으면(예: "5 more") 제외
  return new RegExp(`(?<![\\w.])(-?\\d+(?:[.,]\\d+)?(?:\\s*(?:[-–~]|to)\\s*-?\\d+(?:[.,]\\d+)?)?)\\s?(${all.join('|')})(?![A-Za-z0-9])`, 'g');
})();
const groupOf = u => UNIT_GROUPS.find(([, us]) => us.includes(u))[0];
async function basicParams(pdf) {
  const rows = [], seen = new Set();
  for (const b of await paperBody(pdf, true)) {
    for (const m of b.text.matchAll(UNIT_RE)) {
      const [, val, unit] = m;
      const key = `${b.n}|${val}|${unit}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const before = b.text.slice(Math.max(0, m.index - 80), m.index).split(/[.;:]\s/).pop().trim().split(/\s+/).slice(-7).join(' ');
      rows.push({ group: groupOf(unit), item: before, value: val, unit, page: b.n });
      if (rows.length >= 300) return rows; // 너무 많으면 앞에서 300개까지
    }
  }
  return rows;
}
function renderBasicParams(rows) {
  if (!rows.length) return '<p class="sumempty">숫자와 단위를 찾지 못했어요.</p>';
  return UNIT_GROUPS.map(([g]) => {
    const rs = rows.filter(r => r.group === g);
    if (!rs.length) return '';
    return `<h4>${g} <small>${rs.length}개</small></h4>
      <div class="tblwrap"><table class="ptable p4"><thead><tr><th>앞 글자(원문)</th><th>값</th><th>단위</th><th>쪽</th></tr></thead><tbody>
      ${rs.map(r => `<tr><td>${esc(r.item)}</td><td class="num">${esc(r.value)}</td><td>${esc(r.unit)}</td><td>${goto(r.page)}</td></tr>`).join('')}
      </tbody></table></div>`;
  }).join('');
}

// ---------- AI 없이: 방법론 ----------
// 알려진 해석 기법·도구 이름 목록에서 논문에 나오는 것을 찾아, 나온 쪽과 첫 문장을 보여 줌
const METHOD_DICT = [
  ['해석·설계 도구', [['ANSYS Fluent', /\b(ansys\s+)?fluent\b/i], ['ANSYS CFX', /\bcfx\b/i], ['ANSYS Mechanical', /\bansys\s+mechanical\b/i], ['ANSYS Maxwell', /\bmaxwell\b/i], ['ANSYS Icepak', /\bicepak\b/i], ['STAR-CCM+', /star-?ccm\+?/i], ['COMSOL', /\bcomsol\b/i], ['OpenFOAM', /\bopenfoam\b/i], ['Abaqus', /\babaqus\b/i], ['LS-DYNA', /\bls-?dyna\b/i], ['Motor-CAD', /\bmotor-?cad\b/i], ['ANSA', /\bANSA\b/], ['HyperMesh', /\bhypermesh\b/i], ['MATLAB/Simulink', /\b(matlab|simulink)\b/i], ['GT-SUITE', /\bgt-?suite\b/i], ['Simcenter Amesim', /\bamesim\b/i], ['FloTHERM', /\bflotherm\b/i], ['SolidWorks', /\bsolidworks\b/i]]],
  ['수치 해석 기법', [['CFD(전산유체역학)', /\bCFD\b|computational fluid dynamics/i], ['FEM/FEA(유한요소법)', /\bFE[MA]\b|finite[- ]element/i], ['FVM(유한체적법)', /\bFVM\b|finite[- ]volume/i], ['MRF(Moving Reference Frame)', /\bMRF\b|(moving|multiple|rotating) reference frame/i], ['Sliding mesh', /sliding mesh/i], ['Frozen rotor', /frozen rotor/i], ['CHT(Conjugate Heat Transfer)', /\bCHT\b|conjugate heat transfer/i], ['LPTN(집중 열 회로망)', /\bLPTN\b|lumped[- ]parameter thermal network|thermal network/i], ['VOF', /\bVOF\b|volume of fluid/i], ['DPM', /\bDPM\b|discrete phase/i], ['SIMPLE 계열 알고리즘', /\bSIMPLE(C)?\b|\bPISO\b/], ['정상 상태(steady)', /\bsteady[- ]state\b/i], ['비정상(transient/unsteady)', /\b(transient|unsteady)\b/i]]],
  ['난류 모델', [['RANS', /\bU?RANS\b|reynolds[- ]averaged/i], ['LES', /\bLES\b|large eddy/i], ['DNS', /\bDNS\b|direct numerical simulation/i], ['k-ε 계열', /k[- ]?(ε|epsilon)/i], ['k-ω 계열', /k[- ]?(ω|omega)/i], ['SST', /\bSST\b|shear stress transport/i], ['Spalart-Allmaras', /spalart/i], ['Reynolds stress model', /reynolds stress model|\bRSM\b/i]]],
  ['격자·검증', [['격자 독립성 검사', /(mesh|grid)[- ](independence|independency|convergence|sensitivity)/i], ['y+', /\by\s?\+/i], ['프리즘(경계층) 격자', /prism layer|inflation layer|boundary layer mesh/i], ['실험 검증', /\b(validat\w*|experiment\w*)\b/i], ['열전대', /thermocouple/i], ['PIV', /\bPIV\b|particle image velocimetry/i], ['적외선 카메라', /infrared (camera|thermograph)|\bIR camera/i]]],
];
async function basicMethod(pdf) {
  const body = await paperBody(pdf, true), found = [];
  for (const [cat, list] of METHOD_DICT) for (const [name, re] of list) {
    const pages = new Set(); let first = null;
    for (const b of body) {
      if (!re.test(b.text)) continue;
      pages.add(b.n);
      if (!first) {
        const ss = /[가-힣]/.test(b.text) ? splitKo(b.text) : sentences(b.text);
        first = { n: b.n, t: (ss.find(x => re.test(x)) || b.text).slice(0, 300) };
      }
    }
    if (pages.size) found.push({ cat, name, pages: [...pages].sort((a, b) => a - b), first });
  }
  return found;
}
function renderBasicMethod(found) {
  if (!found.length) return '<p class="sumempty">목록에 있는 기법·도구 이름을 찾지 못했어요.</p>';
  return METHOD_DICT.map(([cat]) => {
    const fs = found.filter(f => f.cat === cat);
    if (!fs.length) return '';
    return `<h4>${cat}</h4>` + fs.map(f => `<div class="tech">
      <div class="techname">${esc(f.name)} <small class="sub">${f.pages.length}쪽에 나옴</small></div>
      <p>${f.pages.slice(0, 12).map(goto).join('')}${f.pages.length > 12 ? ' …' : ''}</p>
      <p class="explain"><span class="tag gray">처음 나온 문장 (원문)</span>${esc(f.first.t)} ${goto(f.first.n)}</p></div>`).join('');
  }).join('');
}

// ---------- 화면 ----------
const goto = n => `<button class="pgo" data-goto="${n}">p.${n}</button>`;
const withPages = t => esc(t).replace(/\(p\.\s*(\d+)(?:\s*[,~–-]\s*p?\.?\s*(\d+))?\)/g, (_, a, b) => goto(a) + (b ? goto(b) : ''));
function renderSummary() {
  const p = S.paper, kind = sumKind, eng = sumEngine(), sm = getSum(p, kind, eng);
  for (const b of $('#sumKind').children) b.setAttribute('aria-pressed', b.dataset.kind === kind);
  for (const b of $('#sumEngine').querySelectorAll('[data-eng]')) b.setAttribute('aria-pressed', b.dataset.eng === eng);
  const check = ' AI는 틀릴 수 있으니 p.번호를 눌러 원문을 확인하세요.';
  $('#sumHint').textContent = eng === 'none' ? {
    summary: 'AI를 쓰지 않아요. 논문에서 자주 나오는 핵심 낱말이 많이 든 문장을 골라 원문 그대로 보여 줘요(새 문장을 만들지 않음). 인터넷 없이 돼요.',
    params: 'AI를 쓰지 않아요. 본문과 표에서 "숫자 + 단위"(예: 2.5 m/s, 300 K)를 찾아 단위 종류별로 모아요. 항목 이름은 그 숫자 앞의 원문 글자예요. 인터넷 없이 돼요.',
    method: 'AI를 쓰지 않아요. 논문에서 알려진 해석 기법·도구 이름(예: MRF, k-ω SST, ANSYS Fluent)을 찾아 어느 쪽에 나오는지 모아요. 목록에 없는 기법은 못 찾아요.',
  }[kind] : {
    summary: `${ENGINE_NAME[eng]}가 논문 전체를 읽고 목적·방법·결과·결론을 정리해요.` + check,
    params: `${ENGINE_NAME[eng]}가 본문과 표에서 경계조건·치수·물성·격자 같은 조건과 수치를 찾아 표로 정리해요. 값은 논문에 적힌 그대로예요(계산·단위 변환 안 함).` + check,
    method: `${ENGINE_NAME[eng]}가 이 논문이 연구를 어떻게 진행했는지(대상, 도구, 기법, 순서, 검증) 정리해요. 회색 칸 "AI 일반 설명"은 논문 내용이 아니라 기법을 이해하기 위한 일반 설명이에요.` + check,
  }[kind];
  $('#sumMake').lastElementChild.textContent = sm ? '다시 만들기' : '만들기';
  const job = sumJobs.get(jobKey(p, kind, eng));
  $('#sumMake').disabled = !!job;
  if (job) { // 이 논문의 이 정리를 만드는 중 → 기다리는 화면 (몇 초째인지 표시)
    $('#sumBody').innerHTML = `<div class="sumwait"><div class="spin"></div><p>${job.msg}<br><small data-t0="${job.t0}"></small></p></div>`;
    tick();
    return;
  }
  if (!sm) { $('#sumBody').innerHTML = `<p class="sumempty">아직 없어요. 아래 <b>만들기</b>를 눌러 주세요.</p>`; return; }
  const when = `<p class="summeta">${sm.at} · ${sm.by ? (sm.by === 'claude' ? '유료 AI(Claude)' : '무료 AI(Gemini)') + ' · ' + esc(sm.note || '') : 'AI 없이'}${sm.cut ? ' · 논문이 길어 앞부분 12만 자까지만 읽음' : ''}</p>`;
  let html;
  if (eng === 'none') html = kind === 'summary' ? renderBasicSum(sm.items) : kind === 'params' ? renderBasicParams(sm.rows) : renderBasicMethod(sm.found);
  else html = kind === 'summary' ? renderAiSum(sm.data) : kind === 'params' ? renderParams(sm.data) : renderMethod(sm.data);
  $('#sumBody').innerHTML = html + when;
}
function renderAiSum(d) {
  const li = a => (a || []).map(x => `<li>${withPages(x)}</li>`).join('');
  return `
    <div class="oneline">${withPages(d.oneLine || '')}</div>
    <h4>연구 목적</h4><p>${withPages(d.purpose || '')}</p>
    <h4>방법</h4><ul>${li(d.method)}</ul>
    <h4>주요 결과</h4><ul>${li(d.results)}</ul>
    <h4>결론</h4><p>${withPages(d.conclusion || '')}</p>
    ${d.limits?.length ? `<h4>논문에 적힌 한계</h4><ul>${li(d.limits)}</ul>` : ''}
    ${d.terms?.length ? `<h4>핵심 용어</h4><dl>${d.terms.map(t => `<dt>${esc(t.term)}</dt><dd>${withPages(t.meaning)}</dd>`).join('')}</dl>` : ''}`;
}
function renderBasicSum(items) {
  return items.length
    ? '<ol class="keys">' + items.map(it => `<li>${goto(it.n)}<span class="en">${esc(it.en)}</span>${it.ko ? `<span class="ko">${esc(it.ko)}</span>` : ''}</li>`).join('') + '</ol>'
    : '<p class="sumempty">고를 만한 문장을 찾지 못했어요 (글자가 없는 스캔본일 수 있어요).</p>';
}
// 조건·수치 표: 분류마다 표 하나 (항목 | 값 | 단위 | 비고 | 쪽)
function renderParams(d) {
  const groups = (d.groups || []).filter(g => g.rows?.length)
    .sort((a, b) => PARAM_CATS.indexOf(a.category) - PARAM_CATS.indexOf(b.category));
  if (!groups.length) return '<p class="sumempty">논문에서 조건·수치를 찾지 못했어요.</p>';
  return groups.map(g => `<h4>${esc(g.category)} <small>${g.rows.length}개</small></h4>
    <div class="tblwrap"><table class="ptable p5"><thead><tr><th>항목</th><th>값</th><th>단위</th><th>비고</th><th>쪽</th></tr></thead><tbody>
    ${g.rows.map(r => `<tr><td>${esc(r.item)}</td><td class="num">${esc(r.value)}</td><td>${esc(r.unit || '')}</td><td>${esc(r.note || '')}</td><td>${r.page ? goto(r.page) : ''}</td></tr>`).join('')}
    </tbody></table></div>`).join('');
}
// 연구 방법: 대상 · 방식 · 도구(표) · 핵심 기법(카드) · 진행 순서 · 검증
function renderMethod(d) {
  const pg = x => x.page ? goto(x.page) : '';
  return `<div class="oneline">${esc(d.target || '')}</div>
    <h4>연구 방식</h4><p>${esc(d.approach || '')}</p>
    ${d.tools?.length ? `<h4>사용 도구</h4><div class="tblwrap"><table class="ptable p3"><thead><tr><th>도구</th><th>용도</th><th>쪽</th></tr></thead><tbody>
      ${d.tools.map(t => `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.use)}</td><td>${pg(t)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${d.techniques?.length ? `<h4>핵심 기법</h4>${d.techniques.map(t => `<div class="tech">
      <div class="techname">${esc(t.name)} ${pg(t)}</div>
      <p><span class="tag">논문에서</span>${withPages(t.paper)}</p>
      <p><span class="tag">선택 이유</span>${withPages(t.why || '본문에 없음')}</p>
      ${t.explain ? `<p class="explain"><span class="tag gray">AI 일반 설명 · 논문 내용 아님</span>${esc(t.explain)}</p>` : ''}</div>`).join('')}` : ''}
    ${d.steps?.length ? `<h4>연구 진행 순서</h4><ol class="steps">${d.steps.map(s => `<li>${esc(s.step)} ${pg(s)}</li>`).join('')}</ol>` : ''}
    ${d.validation?.length ? `<h4>검증</h4><ul>${d.validation.map(v => `<li>${esc(v.text)} ${pg(v)}</li>`).join('')}</ul>` : ''}`;
}
$('#sumBtn').onclick = () => { renderSummary(); $('#sumSheet').hidden = false; };
$('#sumKind').onclick = e => { const k = e.target.closest('[data-kind]')?.dataset.kind; if (k) { sumKind = k; renderSummary(); } };
// 기다리는 화면의 "N초째" 숫자를 1초마다 고침
function tick() {
  for (const el of document.querySelectorAll('.sumwait small[data-t0]'))
    el.textContent = `${Math.round((Date.now() - +el.dataset.t0) / 1000)}초째 · 다른 논문을 봐도 이 논문의 정리는 계속 만들어져요`;
}
setInterval(tick, 1000);
$('#sumMake').onclick = async () => {
  const p = S.paper, pdf = doc, kind = sumKind, eng = sumEngine(), key = jobKey(p, kind, eng);
  if (!pdf || sumJobs.has(key)) return;
  const job = { msg: eng === 'none' ? '논문에서 찾는 중…' : '논문을 읽고 AI에게 보내는 중… (보통 수십 초~몇 분)', t0: Date.now() };
  sumJobs.set(key, job);
  // 창이 지금 이 논문·이 종류·이 방법을 보여 주고 있을 때만 화면을 고침
  const showing = () => !$('#sumSheet').hidden && S.paper === p && sumKind === kind && sumEngine() === eng;
  const say = m => { job.msg = m; if (showing()) renderSummary(); };
  renderSummary();
  const at = new Date().toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
  let ok = false, saved = eng;
  try {
    let r;
    if (eng !== 'none') {
      r = await { summary: aiSummary, params: aiParams, method: aiMethod }[kind](pdf, eng);
      saved = r.by === 'claude' ? 'paid' : 'free'; // 유료가 안 돼서 무료로 만들었으면 무료 칸에 저장
    } else if (kind === 'summary') {
      const items = await basicSummary(pdf);
      if (p.translate && items.length && !/[가-힣]/.test(items[0].en)) { // 번역 켠 영어 논문: 태블릿 안 번역기로 한국어도
        say('고른 문장을 번역하는 중… (처음엔 번역기 준비로 조금 걸려요)');
        const engn = await ossEngine();
        await Promise.all(items.map(async it => {
          const { text, used } = protect(it.en);
          it.ko = restore((await engn.translate({ from: 'en', to: 'ko', text, html: false })).target.text, used);
        }));
      }
      r = { items };
    } else if (kind === 'params') r = { rows: await basicParams(pdf) };
    else r = { found: await basicMethod(pdf) };
    getSum(p, kind, saved);
    p.summary[kind + ':' + saved] = { ...r, at };
    save();
    ok = true;
  } catch (e) {
    toast(`"${p.name}" ${KIND_NAME[kind]}를 만들지 못했어요: ` + (e.message || e));
  } finally {
    sumJobs.delete(key);
    if (showing() || (saved !== eng && !$('#sumSheet').hidden && S.paper === p)) renderSummary();
    else if (ok) toast(`"${p.name}" ${KIND_NAME[kind]} 완료 — [논문 요약]에서 볼 수 있어요`);
  }
};
$('#sumEngine').onclick = e => {
  const v = e.target.closest('[data-eng]')?.dataset.eng;
  if (v) { S.settings.sumEngine = v; save(); renderSummary(); }
};
// p.번호 → 창을 닫고 원문(세로 화면에서 번역 탭이면 번역본)의 그 쪽으로 이동
$('#sumBody').addEventListener('click', e => {
  const n = e.target.closest('[data-goto]')?.dataset.goto;
  if (!n) return;
  $('#sumSheet').hidden = true;
  const el = (!orig.hidden ? orig.querySelector(`.page[data-n="${n}"]`) : trBlock(n));
  el?.scrollIntoView({ block: 'start' });
});

// =====================================================================
// 설정 화면: 번역 방식 · 내 용어 사전
// =====================================================================
function showSettings() {
  $('#settings').hidden = false;
  for (const r of document.querySelectorAll('[name=mode]')) r.checked = r.value === S.settings.mode;
  for (const r of document.querySelectorAll('[name=tier]')) r.checked = r.value === S.settings.aiTier;
  $('#review').checked = S.settings.review;
  $('#geminiKey').value = S.settings.geminiKey || '';
  $('#claudeKey').value = S.settings.claudeKey || '';
  $('#spent').textContent = '$' + (S.settings.claudeSpent || 0).toFixed(3);
  renderGlossary();
  renderAccount();
}
function renderGlossary() {
  const g = S.settings.glossary;
  $('#glossList').innerHTML = g.length
    ? g.map((x, i) => `<div class="item"><span class="name">${esc(x.en)} → ${x.ko ? esc(x.ko) : '<i>영어 그대로</i>'}</span>
        <button class="gear" data-delg="${i}" aria-label="용어 삭제">${ic('trash')}</button></div>`).join('')
    : '<p class="empty">아직 용어가 없어요.</p>';
}
// 화면마다 있는 설정 버튼 (첫 화면 · 폴더 · 논문)
for (const b of document.querySelectorAll('[data-settings]'))
  b.onclick = () => go((location.hash.slice(1) || 'home').replace(/~set$/, '') + '~set');
$('#settings').addEventListener('change', e => {
  if (e.target.name === 'mode') S.settings.mode = e.target.value;
  if (e.target.name === 'tier') S.settings.aiTier = e.target.value;
  if (e.target.id === 'review') S.settings.review = e.target.checked;
  if (e.target.id === 'geminiKey') S.settings.geminiKey = e.target.value.trim();
  if (e.target.id === 'claudeKey') S.settings.claudeKey = e.target.value.trim();
  save();
});
$('#glossForm').onsubmit = e => {
  e.preventDefault();
  const en = $('#gEn').value.trim(), ko = $('#gKo').value.trim();
  if (!en) return toast('영어 용어를 적어 주세요');
  S.settings.glossary = S.settings.glossary.filter(x => x.en.toLowerCase() !== en.toLowerCase()); // 같은 용어는 새 것으로
  S.settings.glossary.push({ en, ko });
  $('#gEn').value = $('#gKo').value = '';
  save();
  renderGlossary();
};
$('#glossList').onclick = e => {
  const i = e.target.closest('[data-delg]')?.dataset.delg;
  if (i === undefined) return;
  S.settings.glossary.splice(+i, 1);
  save();
  renderGlossary();
};

// ---------- 지우기 전에 한 번 더 묻는 창 ----------
// 누른 버튼에 따라 true(삭제) / false(취소)를 돌려줌
// okLabel: 오른쪽 빨간 버튼 글자 (기본 "삭제")
// safe: true면 빨간 버튼 대신 남색 버튼 (지우는 일이 아닐 때)
function askConfirm(title, detail, okLabel = '삭제', safe = false) {
  $('#confirmTitle').textContent = title;
  $('#confirmDetail').textContent = detail;
  $('#confirm [data-ok="1"]').textContent = okLabel;
  $('#confirm [data-ok="1"]').className = 'btn ' + (safe ? 'primary' : 'danger');
  $('#confirm').hidden = false;
  return new Promise(res => {
    $('#confirm').onclick = e => {
      const b = e.target.closest('[data-ok]');
      if (!b) return;
      $('#confirm').hidden = true;
      res(b.dataset.ok === '1');
    };
  });
}

// =====================================================================
// 공유 · 다운로드 (26.11.3.4)
// ---------------------------------------------------------------------
// 논문 ⚙ → 다운로드 / 공유
//   ① 무엇을: 원본 / 번역본 / 전체
//   ② 전체면: 가. 한 파일 (원문 쪽 → 번역 쪽 번갈아)  /  나. 두 파일 (원본 파일 + 번역본 파일)
//   ③ 표시: 포함 (볼펜·연필·형광펜) / 없음        ※ 메모는 넣지 않음
//   다운로드 → 태블릿의 "문서(Documents) / PaperStudy" 폴더에 저장
//   공유     → 안드로이드 공유 창 (카톡, 메일, 드라이브 등)
// 폴더 ⚙ → 공유: 폴더 안 논문들의 원본 PDF를 한 번에 공유
//
// 만드는 방법
//   - 원본: 원래 PDF를 그대로 씀. 표시 포함이면 펜 선을 PDF 위에 "선"으로 덧그림
//           (글자는 원래대로 남아서 선택·검색 가능)
//   - 번역본: 화면의 "원문 모양 번역"과 같은 모습을 그림으로 그려서 PDF 한 쪽에 넣음
//           (그림이라서 글자 선택·검색은 안 됨)
// 쓰는 도구: pdf-lib (PDF 만들기, MIT 라이선스) · @capacitor/filesystem (파일 저장) · @capacitor/share (공유 창)
// =====================================================================

const busy = (msg) => { const b = $('#busy'); b.hidden = !msg; if (msg) $('#busyText').textContent = msg; };
const safe = name => name.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80); // 파일 이름에 못 쓰는 글자 바꿈

// 논문 PDF 읽기: 원래 파일(바이트)과 pdf.js 문서
async function openPdf(p) {
  const bytes = p.data || await getPdf(p.id);
  if (!bytes) throw new Error('PDF 파일을 찾지 못했어요');
  const pdf = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise; // slice: 원래 파일을 건드리지 않게 복사본을 넘김
  return { bytes, pdf };
}

async function exportPaper(p, dest) {
  if (p.kind === 'docx') { // 워드: 원본 워드 파일만 (펜 표시를 워드 안에 넣는 기능은 없음)
    const bytes = p.data || await getPdf(p.id);
    if (!bytes) return toast('저장된 워드 파일을 찾지 못했어요');
    toast('워드는 원본 파일만 보낼 수 있어요 (펜 표시·메모는 빠져요)');
    return deliver([[safe(p.name) + '.docx', new Uint8Array(bytes)]], dest);
  }
  const what = p.translate
    ? await choose('무엇을 ' + (dest === 'save' ? '다운로드할까요?' : '공유할까요?'), [
      { ic: 'doc', label: '원본', v: 'orig' }, { ic: 'translate', label: '번역본', v: 'tr' }, { ic: 'book', label: '전체 (원본 + 번역본)', v: 'all' }])
    : 'orig'; // 번역을 안 쓰는 논문(한글 논문 등)은 원본만
  if (!what) return;
  let pack = null;
  if (what === 'all') {
    pack = await choose('전체를 어떻게 묶을까요?', [
      { ic: 'doc', label: '가. 한 파일 (원문 쪽 → 번역 쪽 번갈아)', v: 'one' },
      { ic: 'copy', label: '나. 두 파일 (원본 파일 + 번역본 파일)', v: 'two' }]);
    if (!pack) return;
  }
  const marks = await choose('펜 표시를 넣을까요? (메모는 빠져요)', [
    { ic: 'marker', label: '표시 포함 (볼펜·연필·형광펜)', v: true }, { ic: 'doc', label: '표시 없음', v: false }]);
  if (marks === null) return;

  try {
    busy('PDF 여는 중…');
    const { bytes, pdf } = await openPdf(p);
    const N = pdf.numPages;
    // 번역이 필요한데 아직 번역 안 된 쪽이 있으면 물어봄
    if (what !== 'orig') {
      const missing = [];
      for (let n = 1; n <= N; n++) if (!p.tr?.[n]) missing.push(n);
      if (missing.length) {
        busy('');
        const c = await choose(`번역 안 된 쪽이 ${missing.length}쪽 있어요`, [
          { ic: 'translate', label: '남은 쪽을 모두 번역한 뒤 만들기', v: 'tr' },
          { ic: 'doc', label: '그 쪽은 원문 그대로 넣기', v: 'orig' }]);
        if (!c) return;
        if (c === 'tr') await translateAll(p, pdf, missing);
      }
    }
    const base = safe(p.name) + (marks ? '_표시' : '');
    const files = [];
    busy('원본 만드는 중…');
    const origDoc = await buildOrig(bytes, pdf, p, marks); // pdf-lib 문서 (표시 포함/없음)
    if (what === 'orig') files.push([base + '_원본.pdf', await origDoc.save()]);
    else {
      const trDoc = await buildTr(origDoc, pdf, p, marks, what === 'all' && pack === 'one');
      if (what === 'tr') files.push([base + '_번역본.pdf', await trDoc.save()]);
      else if (pack === 'one') files.push([base + '_원본+번역.pdf', await trDoc.save()]);
      else files.push([base + '_원본.pdf', await origDoc.save()], [base + '_번역본.pdf', await trDoc.save()]);
    }
    busy('저장하는 중…');
    await deliver(files, dest);
  } catch (e) {
    toast('만들지 못했어요: ' + (e.message || e));
  } finally { busy(''); }
}

// 남은 쪽 번역 (3쪽씩 동시에)
async function translateAll(p, pdf, list) {
  let done = 0, i = 0;
  const work = async () => {
    while (i < list.length) {
      const n = list[i++];
      try { await translatePage(p, pdf, n, { force: true }); } catch { /* 실패한 쪽은 원문으로 */ }
      busy(`번역하는 중… ${++done}/${list.length}쪽`);
    }
  };
  busy(`번역하는 중… 0/${list.length}쪽`);
  await Promise.all([work(), work(), work()]);
  save();
}

// ---------- 원본 (+ 펜 선) ----------
const rgb = hex => { const v = parseInt(hex.slice(1), 16); return PDFLib.rgb((v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255); };
async function buildOrig(bytes, pdf, p, marks) {
  const out = await PDFLib.PDFDocument.load(bytes.slice(0), { ignoreEncryption: true });
  if (!marks) return out;
  const { LineCapStyle, BlendMode } = PDFLib;
  for (let n = 1; n <= pdf.numPages; n++) {
    const strokes = p.ink?.[n] || [], rects = p.hlT?.[n] || [];
    if (!strokes.length && !rects.length) continue;
    const vp1 = (await pdf.getPage(n)).getViewport({ scale: 1 });
    // 앱이 저장한 위치(화면 기준, 왼쪽 위가 0) → PDF 안의 위치(왼쪽 아래가 0)로 바꿈.
    // pdf-lib의 SVG 경로는 위아래가 뒤집혀 그려지므로(y → -y) 미리 y에 -를 붙여 둠
    const at = ([x, y]) => { const [u, v] = vp1.convertToPdfPoint(x, y); return `${u.toFixed(2)},${(-v).toFixed(2)}`; };
    const page = out.getPage(n - 1);
    // 형광펜을 먼저, 볼펜·연필을 위에 (앱 화면과 같은 순서)
    for (const s of [...strokes].sort((a, b) => (b.tool === 'hl') - (a.tool === 'hl'))) {
      if (!s.pts?.length) continue;
      const pts = s.pts.length === 1 ? [s.pts[0], [s.pts[0][0] + 0.01, s.pts[0][1]]] : s.pts;
      page.drawSvgPath('M' + pts.map(at).join(' L'), {
        x: 0, y: 0,
        borderWidth: s.width, borderColor: rgb(s.color), borderOpacity: s.alpha / 100,
        borderLineCap: s.tool === 'hl' ? LineCapStyle.Butt : LineCapStyle.Round,
        blendMode: s.tool === 'hl' ? BlendMode.Multiply : BlendMode.Normal,
      });
    }
    // 번역본에서 칠해서 원문으로 넘어온 형광펜 네모
    for (const m of rects) for (const [x0, y0, x1, y1] of m.rects) {
      page.drawSvgPath(`M${at([x0, y0])} L${at([x1, y0])} L${at([x1, y1])} L${at([x0, y1])} Z`, {
        x: 0, y: 0, color: rgb(m.c), opacity: m.a / 100, blendMode: BlendMode.Multiply,
      });
    }
  }
  return out;
}

// ---------- 번역본 ----------
// interleave = true: 원문 쪽 다음에 번역 쪽 (가. 한 파일)
async function buildTr(origDoc, pdf, p, marks, interleave) {
  const out = await PDFLib.PDFDocument.create();
  const copies = await out.copyPages(origDoc, origDoc.getPageIndices());
  for (let n = 1; n <= pdf.numPages; n++) {
    busy(`번역본 만드는 중… ${n}/${pdf.numPages}쪽`);
    if (interleave) out.addPage(copies[n - 1]);
    const t = p.tr?.[n];
    const img = t ? await trPageJpeg(pdf, n, t, p, marks) : null;
    if (!img) { if (!interleave) out.addPage(copies[n - 1]); continue; } // 번역 없는 쪽 = 원문 그대로
    const vp1 = (await pdf.getPage(n)).getViewport({ scale: 1 });
    const page = out.addPage([vp1.width, vp1.height]); // 원문 쪽과 같은 크기
    page.drawImage(await out.embedJpg(img), { x: 0, y: 0, width: vp1.width, height: vp1.height });
  }
  return out;
}

// 번역 쪽 한 장을 그림(JPEG)으로: 원문 쪽 그림 위에 문단 자리마다 흰 네모 + 한글
const EXPORT_SCALE = 2; // 1이면 흐릿함, 3이면 파일이 너무 커짐 → 2배로 그림
async function trPageJpeg(pdf, n, t, p, marks) {
  const page = await pdf.getPage(n);
  const vp = page.getViewport({ scale: EXPORT_SCALE });
  const W = vp.width, H = vp.height;
  let blocks = t.blocks;
  if (blocks.some(k => (k.type === 'p' || k.type === 'h') && !k.box)) { // 예전 번역: 자리 정보를 다시 구함
    const fresh = await pageBlocks(pdf, n);
    if (fresh.length !== blocks.length || fresh.some((f, i) => f.text !== blocks[i].text)) return null; // 짝이 안 맞으면 원문으로
    blocks = blocks.map((k, i) => ({ ...k, box: fresh[i].box, h: fresh[i].h }));
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  await page.render({ canvasContext: g, viewport: vp }).promise;
  const marksOf = p.hl?.[n] || [];
  const colorOf = en => { const e = norm(en); return marks ? marksOf.find(m => e.includes(m.t))?.c : null; };
  drawTrText(g, { blocks }, W, H, colorOf); // 화면의 번역 쪽과 같은 그리기
  if (marks) { // 번역본에 직접 그린 펜 선 (위치는 배율 1 기준 → × EXPORT_SCALE)
    for (const s of p.inkT?.[n] || []) {
      g.save();
      if (s.tool === 'hl') g.globalCompositeOperation = 'multiply';
      drawStroke(g, s, EXPORT_SCALE);
      g.restore();
    }
  }
  return new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85))).arrayBuffer());
}

// 네모 안에 글을 줄바꿈해서 넣기. 다 들어가는 가장 큰 글자 크기를 찾음 (화면의 원문 모양 번역과 같은 방식)
function drawFitted(g, runs, x, y, w, h, start, bold) {
  const font = px => `${bold ? '700 ' : ''}${px}px sans-serif`;
  const LH = 1.22; // 줄 간격 = 글자 크기 × 1.22
  // 낱말 단위로 줄바꿈 (한국어는 띄어쓰기 단위). 한 낱말이 너무 길면 글자 단위로 자름
  const layout = px => {
    g.font = font(px);
    const sp = g.measureText(' ').width;
    const lines = [[]];
    let lw = 0;
    runs.forEach((r, ri) => { for (const word of (r.text || '').split(/\s+/).filter(Boolean)) {
      for (let piece of [word]) {
        let ww = g.measureText(piece).width;
        while (ww > w && piece.length > 1) { // 너무 긴 낱말: 들어가는 만큼만 잘라서 한 줄
          let k = piece.length - 1;
          while (k > 1 && g.measureText(piece.slice(0, k)).width > w) k--;
          if (lw) { lines.push([]); lw = 0; }
          lines[lines.length - 1].push({ t: piece.slice(0, k), c: r.color, x: 0, ri });
          lines.push([]);
          piece = piece.slice(k); ww = g.measureText(piece).width;
        }
        if (lw && lw + sp + ww > w) { lines.push([]); lw = 0; }
        const line = lines[lines.length - 1];
        line.push({ t: piece, c: r.color, x: lw ? lw + sp : 0, ri });
        lw = (lw ? lw + sp : 0) + ww;
      }
    } });
    return lines.filter(l => l.length);
  };
  const fits = px => layout(px).length * px * LH <= h + 1;
  let px = start;
  if (!fits(px)) {
    let lo = start * 0.3, hi = start; // 원문 글자 크기의 30%까지만 줄임
    if (fits(lo)) { for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; } }
    px = lo;
  }
  const lines = layout(px);
  const need = Math.max(h, lines.length * px * LH); // 30%로도 안 들어가면 네모를 아래로 늘림
  g.fillStyle = '#fff';
  g.fillRect(x - 2, y - 2, w + 4, need + 4); // 원문 글자를 흰 네모로 덮음 (사방 2픽셀 여유)
  g.textBaseline = 'top';
  const where = runs.map(() => []); // 문장마다 그린 자리 [왼, 위, 오른, 아래] (픽셀)
  lines.forEach((line, i) => {
    const ty = y + i * px * LH;
    for (const it of line) {
      where[it.ri].push([x + it.x, ty, x + it.x + g.measureText(it.t).width, ty + px * LH]);
      if (it.c) { // 형광펜 칠한 문장: 글자 뒤에 색
        g.save(); g.globalAlpha = 0.45; g.fillStyle = it.c;
        g.fillRect(x + it.x, ty, g.measureText(it.t).width, px * LH);
        g.restore();
      }
      g.fillStyle = '#111';
      g.fillText(it.t, x + it.x, ty + px * (LH - 1) / 2);
    }
  });
  return where;
}


// =====================================================================
// 구글 로그인 + 구글 드라이브 저장 (26.12.5.3)
// ---------------------------------------------------------------------
// - 로그인: 각자의 구글 계정. 비밀번호는 구글이 확인하고, 이 앱은 받지도 보관하지도 않음
//   · 갤럭시: 안드로이드 안의 구글 계정 창 (DriveAuth — native/android/DriveAuthPlugin.java)
//   · 윈도우: 기본 인터넷 창에서 구글 로그인 (desktop/main.js)
// - 저장 위치: 그 사람 구글 드라이브의 "PaperStudy" 폴더
//   · state.json = 폴더·논문 목록, 번역, 펜, 형광펜, 메모, 요약, 설정 (AI 키는 빼고)
//   · pdf-논문번호.pdf = 논문 PDF 원본
// - 권한: drive.file — 이 앱이 만든 파일만 보고 고칠 수 있음 (드라이브의 다른 파일은 못 봄)
// - 맞추는 방법(동기화): 지난번에 맞춘 내용을 기억해 두고, 폴더·논문 하나씩
//   "이 기기에서 바뀜 / 드라이브에서 바뀜 / 둘 다 바뀜"을 비교
//   · 한쪽만 바뀜 → 바뀐 쪽을 씀
//   · 둘 다 바뀜 → 이 기기 쪽을 씀 (지금 보고 있는 논문도 이 기기 쪽)
//   · 한쪽에서 지움 → 다른 쪽이 그 뒤로 안 고쳤으면 같이 지움
// =====================================================================
S.sync = null; // 로그인하면 { email, at(마지막 동기화), base(지난번 맞춘 내용 요약), folderId }
const GSCOPE = 'https://www.googleapis.com/auth/drive.file';
const GAuth = {
  native: () => window.Capacitor?.Plugins?.DriveAuth,
  desktop: () => window.paperDesktop,
  // 웹 앱(아이폰·아이패드·맥·아무 브라우저, 26.12.6.4): https 주소에서 열었을 때
  web() { return !this.native() && !this.desktop() && (location.protocol === 'https:' || location.hostname === 'localhost'); },
  can() { return !!(this.native() || this.desktop() || this.web()); },
  tok: null, exp: 0,
  // 접근 열쇠(1시간짜리). interactive=true면 필요할 때 구글 로그인 창을 띄움
  async token(interactive) {
    if (this.tok && Date.now() < this.exp) return this.tok;
    if (this.web()) return webToken(interactive);
    let t;
    try {
      t = this.desktop() ? await this.desktop().googleToken(!!interactive)
        : (await this.native().getToken({ interactive: !!interactive })).accessToken;
    } catch (e) {
      const m = String(e.message || e);
      if (/NEED_LOGIN/.test(m)) throw new Error('구글 로그인이 필요해요 (설정 → 구글 계정)');
      if (/CANCELED/.test(m)) throw new Error('로그인을 취소했어요');
      throw new Error(m.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
    }
    this.tok = t;
    this.exp = Date.now() + 45 * 60e3; // 구글 열쇠는 1시간 → 45분마다 새로 받음
    return t;
  },
  async invalidate() { // 열쇠가 거절되면(401) 버리고 새로 받게
    const t = this.tok;
    this.tok = null;
    if (this.web()) localStorage.removeItem('gtok');
    if (t && this.native()) await this.native().clearToken({ token: t }).catch(() => {});
    if (this.desktop()) await this.desktop().googleInvalidate?.().catch(() => {});
  },
  async logout() {
    const t = this.tok || webCached();
    this.tok = null;
    if (this.desktop()) return this.desktop().googleLogout();
    if (this.web()) {
      localStorage.removeItem('gtok');
      if (t) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t), { method: 'POST', mode: 'no-cors' }).catch(() => {});
      return;
    }
    // 갤럭시: 이 앱에 준 드라이브 권한을 구글에서 거둬들임 → 다음 로그인 때 계정을 다시 고를 수 있음
    if (t) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t), { method: 'POST' }).catch(() => {});
    if (t) await this.native()?.clearToken({ token: t }).catch(() => {});
  },
};


// ---------- 웹 앱의 구글 로그인 (26.12.6.4) ----------
// 아이폰·아이패드의 "홈 화면에 추가"한 앱에서도 되도록, 새 창(팝업) 대신 이 화면이 구글 로그인 페이지로 넘어갔다가
// 돌아오는 방식(구글 문서의 "클라이언트 측 웹 앱" 방식, response_type=token)을 씀
//   https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow
// - 돌아올 때 주소 뒤(# 다음)에 열쇠가 붙어 옴 → 바로 지우고 이 기기에만 1시간 보관
// - 1시간이 지나면: 앱을 켤 때 화면 없이 다시 받아 옴(prompt=none) — 인터넷이 있을 때만
const WEB_CLIENT = '386385869486-8ogkk3cbv0l1vbc0055s5vborftdde85.apps.googleusercontent.com';
const webBase = () => location.origin + location.pathname.replace(/index\.html$/, ''); // 구글에 등록한 돌아올 주소
function webCached() {
  try { const c = JSON.parse(localStorage.getItem('gtok') || 'null'); return c && Date.now() < c.exp ? c.t : null; }
  catch { return null; }
}
// 구글 로그인 페이지로 넘어감. mode: login(처음 로그인) / again(다시 연결) / silent(화면 없이 새 열쇠)
function webRedirect(mode) {
  const st = newId();
  sessionStorage.setItem('gstate', st);
  sessionStorage.setItem('gmode', mode);
  sessionStorage.setItem('gret', location.hash.replace(/~set$/, '')); // 돌아와서 보던 화면으로
  flush();
  const p = new URLSearchParams({
    client_id: WEB_CLIENT, redirect_uri: webBase(), response_type: 'token', scope: GSCOPE, state: st,
    include_granted_scopes: 'true',
  });
  if (mode === 'silent') p.set('prompt', 'none');
  if (S.sync?.email) p.set('login_hint', S.sync.email);
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + p;
}
async function webToken(interactive) {
  const t = webCached();
  if (t) return t;
  if (!interactive) throw new Error('구글 로그인이 필요해요 (설정 → 구글 계정 → 다시 연결)');
  webRedirect(S.sync?.email ? 'again' : 'login');
  return new Promise(() => {}); // 페이지가 넘어가므로 끝나지 않음
}
// 앱이 켜질 때: 구글에서 돌아온 것이면 열쇠를 꺼내 보관하고 주소를 원래대로
function webReturn() {
  const h = location.hash;
  if (!/(^#|&)(access_token|error)=/.test(h)) return null;
  const q = new URLSearchParams(h.slice(1));
  const mode = sessionStorage.getItem('gmode');
  const ok = q.get('state') && q.get('state') === sessionStorage.getItem('gstate');
  history.replaceState(null, '', location.pathname + (sessionStorage.getItem('gret') || ''));
  sessionStorage.removeItem('gstate');
  if (!ok) return { mode, err: '로그인 확인값이 맞지 않아요. 다시 시도해 주세요' };
  if (!q.get('access_token')) return { mode, err: q.get('error') === 'access_denied' ? '로그인을 취소했어요' : '구글 로그인이 필요해요' };
  if (!(q.get('scope') || '').includes('drive.file')) return { mode, err: '드라이브 권한을 허용해야 저장할 수 있어요' };
  localStorage.setItem('gtok', JSON.stringify({ t: q.get('access_token'), exp: Date.now() + ((+q.get('expires_in') || 3600) - 120) * 1000 }));
  return { mode };
}
// 로그인 마무리 (갤럭시·윈도우는 버튼을 누른 그 자리에서, 웹은 구글에서 돌아온 뒤에)
async function finishLogin() {
  const me = await gjson(`${DRV}/about?fields=user(emailAddress)`);
  const first = !S.sync;
  S.sync = { ...(S.sync || {}), email: me.user.emailAddress, base: first ? null : S.sync.base, folderId: first ? null : S.sync.folderId };
  if (first) await renumber();
  toast('로그인했어요. 드라이브와 맞추는 중…');
  await Sync.now(true);
}

// ---------- 드라이브와 주고받기 (Google Drive API v3) ----------
const DRV = 'https://www.googleapis.com/drive/v3', DRV_UP = 'https://www.googleapis.com/upload/drive/v3';
async function gfetch(url, opt = {}, again = true) {
  const t = await GAuth.token(false);
  const r = await fetch(url, { ...opt, headers: { ...opt.headers, Authorization: 'Bearer ' + t } });
  if (r.status === 401 && again) { await GAuth.invalidate(); return gfetch(url, opt, false); }
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    if (r.status === 403 && /storageQuota/i.test(body)) throw new Error('구글 드라이브 저장 공간이 가득 찼어요');
    throw new Error(`드라이브 오류 ${r.status} ${body.slice(0, 120)}`);
  }
  return r;
}
const gjson = async (url, opt) => (await gfetch(url, opt)).json();
const q = s => encodeURIComponent(s);
// PaperStudy 폴더 찾기 (없으면 만들기)
async function driveFolder() {
  if (S.sync.folderId) {
    try {
      const f = await gjson(`${DRV}/files/${S.sync.folderId}?fields=id,trashed`);
      if (!f.trashed) return f.id;
    } catch { /* 지워졌으면 다시 찾음 */ }
  }
  const l = await gjson(`${DRV}/files?q=${q("name='PaperStudy' and mimeType='application/vnd.google-apps.folder' and trashed=false")}&fields=files(id)&spaces=drive`);
  S.sync.folderId = l.files[0]?.id || (await gjson(`${DRV}/files?fields=id`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'PaperStudy', mimeType: 'application/vnd.google-apps.folder' }),
  })).id;
  return S.sync.folderId;
}
// 폴더 안 파일 목록 { 이름: {id, size} }
async function driveList(fid) {
  const out = {};
  let page = '';
  do {
    const l = await gjson(`${DRV}/files?q=${q(`'${fid}' in parents and trashed=false`)}&fields=nextPageToken,files(id,name,size)&pageSize=1000${page ? '&pageToken=' + page : ''}`);
    for (const f of l.files) out[f.name] = f;
    page = l.nextPageToken;
  } while (page);
  return out;
}
// 파일 올리기: 있으면 내용만 바꾸고, 없으면 새로 만듦
async function driveUpload(fid, name, data, type, existing) {
  if (existing) return gjson(`${DRV_UP}/files/${existing.id}?uploadType=media&fields=id,size`, { method: 'PATCH', headers: { 'Content-Type': type }, body: data });
  const b = 'ps' + Math.random().toString(36).slice(2);
  const body = new Blob([
    `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [fid] })}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`,
    data, `\r\n--${b}--`,
  ]);
  return gjson(`${DRV_UP}/files?uploadType=multipart&fields=id,size`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body });
}
const driveDownload = id => gfetch(`${DRV}/files/${id}?alt=media`);
const driveDelete = id => gfetch(`${DRV}/files/${id}`, { method: 'DELETE' }).catch(() => {});

// ---------- 비교용 요약값 ----------
// 글자 묶음 → 짧은 숫자 (같은 내용이면 같은 값) — cyrb53 해시
function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
const PRIVATE = ['geminiKey', 'claudeKey', 'claudeSpent']; // AI 키·사용 금액은 기기마다 따로 (드라이브에 안 올림)
const shareSettings = () => Object.fromEntries(Object.entries(S.settings).filter(([k]) => !PRIVATE.includes(k)));
// 지금 이 기기의 내용을 "폴더 목록 / 논문 목록(어느 폴더인지 표시) / 설정"으로 펼침
function snapshot() {
  return {
    folders: S.folders.map(({ papers, ...f }) => f),
    papers: S.folders.flatMap(f => f.papers.map(({ data, undo, ...p }) => ({ ...p, fid: f.id }))),
    settings: shareSettings(),
  };
}
const H = o => hash(JSON.stringify(o));
const baseOf = snap => ({
  f: Object.fromEntries(snap.folders.map(x => [x.id, H(x)])),
  p: Object.fromEntries(snap.papers.map(x => [x.id, H(x)])),
  s: H(snap.settings),
});
// 목록 하나 맞추기 (L = 이 기기, R = 드라이브, B = 지난번 맞춘 요약값)
function mergeList(L, R, B, keepLocal) {
  const Lm = new Map(L.map(x => [String(x.id), x])), Rm = new Map(R.map(x => [String(x.id), x]));
  const out = [];
  for (const id of new Set([...Lm.keys(), ...Rm.keys()])) { // 이 기기 순서 먼저, 드라이브에만 있는 건 뒤에
    const l = Lm.get(id), r = Rm.get(id), b = B[id];
    if (l && r) out.push(!keepLocal(id) && H(l) === b && H(r) !== b ? r : l); // 드라이브에서만 바뀜 → 드라이브 것
    else if (l) { if (b === undefined || H(l) !== b || keepLocal(id)) out.push(l); } // 드라이브에 없음: 새로 만든 것은 남기고, 드라이브에서 지운 것은 지움 (지금 보는 논문은 남김)
    else if (b === undefined || H(r) !== b) out.push(r); // 이 기기에 없음: 드라이브에서 새로 생긴 것은 가져오고, 여기서 지운 것은 지움
  }
  return out;
}
// 같은 물건(객체)은 그대로 두고 내용만 바꿈 → 열려 있는 화면이 엉키지 않게
function replaceIn(obj, src, keep) {
  for (const k of Object.keys(obj)) if (!keep.includes(k)) delete obj[k];
  Object.assign(obj, src);
  return obj;
}

// ---------- 처음 로그인할 때: 예전 번호표(1, 2, 3…)를 겹치지 않는 번호로 바꿈 ----------
async function renumber() {
  for (const f of S.folders) {
    if (typeof f.id === 'number') f.id = newId();
    for (const p of f.papers) {
      if (typeof p.id !== 'number') continue;
      const old = p.id, wasOpen = S.paper === p && !$('#reader').hidden;
      p.id = newId();
      const pdf = p.data || await loadPdf(old); // PDF도 새 번호로 옮김
      if (pdf) { await savePdf(p.id, pdf); await delPdf(old); }
      if (wasOpen) history.replaceState(null, '', '#paper-' + p.id);
    }
  }
  if (S.folder) history.replaceState(null, '', location.hash.startsWith('#folder-') ? '#folder-' + S.folder.id : location.hash);
  flush();
}

// ---------- 동기화 ----------
const Sync = {
  busy: false, again: false, timer: 0, msg: '',
  on: () => !!S.sync?.email && GAuth.can(),
  later() { if (this.on()) { clearTimeout(this.timer); this.timer = setTimeout(() => this.now(), 15000); } }, // 고친 뒤 15초 조용하면
  async now(loud) {
    if (!this.on()) return;
    clearTimeout(this.timer);
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    this.set('드라이브와 맞추는 중…');
    try {
      await this.run();
      S.sync.at = Date.now();
      S.sync.err = '';
      flush();
      this.set('');
      if (loud) toast('드라이브와 맞췄어요');
    } catch (e) {
      S.sync.err = e.message || String(e);
      this.set('');
      if (loud) toast('동기화 실패: ' + S.sync.err);
    } finally {
      this.busy = false;
      this.set(this.msg); // [지금 맞추기] 버튼 다시 누를 수 있게
      if (this.again) { this.again = false; this.now(); }
    }
  },
  set(m) { this.msg = m; if (!$('#settings').hidden) renderAccount(); },
  async run() {
    const fid = await driveFolder();
    let files = await driveList(fid);
    // ① 드라이브의 목록 받아오기
    const R = files['state.json'] ? await (await driveDownload(files['state.json'].id)).json() : { folders: [], papers: [], settings: null };
    // ② 하나씩 맞추기
    const L = snapshot(), B = S.sync.base || { f: {}, p: {}, s: '' };
    const open = !$('#reader').hidden && S.paper && String(S.paper.id); // 지금 논문 화면에 열려 있는 논문
    const folders = mergeList(L.folders, R.folders, B.f, () => false);
    const papers = mergeList(L.papers, R.papers, B.p, id => id === open);
    const settings = R.settings && H(L.settings) === B.s && H(R.settings) !== B.s ? R.settings : L.settings;
    // ③ 맞춘 결과를 이 기기에 넣기
    const oldF = new Map(S.folders.map(f => [String(f.id), f]));
    const oldP = new Map(S.folders.flatMap(f => f.papers).map(p => [String(p.id), p]));
    const gone = [...oldP.keys()].filter(id => !papers.some(p => String(p.id) === id));
    S.folders = folders.map(m => { const f = oldF.get(String(m.id)); return f ? replaceIn(f, m, ['papers']) : { ...m, papers: [] }; });
    for (const f of S.folders) f.papers = [];
    for (const { fid: pf, ...m } of papers) {
      let f = S.folders.find(x => x.id === pf);
      if (!f) S.folders.push(f = { id: pf, name: '가져온 논문', papers: [] }); // 폴더가 지워졌는데 논문이 남은 경우
      const o = oldP.get(String(m.id));
      f.papers.push(o ? (String(o.id) === open || H({ ...m }) === H((({ data, undo, ...x }) => x)(o)) ? o : replaceIn(o, m, ['data'])) : m);
    }
    Object.assign(S.settings, settings);
    for (const id of gone) delPdf(id); // 다른 기기에서 지운 논문의 PDF는 이 기기에서도 지움
    if (S.folder) S.folder = S.folders.find(f => f.id === S.folder.id) || null;
    const merged = snapshot();
    S.sync.base = baseOf(merged);
    // ④ 드라이브에 올리기 (바뀐 것이 있을 때만)
    if (H(merged) !== H({ folders: R.folders, papers: R.papers, settings: R.settings })) {
      const blob = new Blob([JSON.stringify({ app: 'paper-study', ver: 1, saved: new Date().toISOString(), ...merged })], { type: 'application/json' });
      await driveUpload(fid, 'state.json', blob, 'application/json', files['state.json']);
    }
    // ⑤ PDF: 이 기기에만 있는 것은 올리고, 아무 논문도 안 쓰는 드라이브 PDF는 지움
    const ids = new Set(merged.papers.map(p => String(p.id)));
    for (const [name, f] of Object.entries(files)) {
      const m = name.match(/^(?:pdf-(.+)\.pdf|doc-(.+)\.docx)$/);
      if (m && !ids.has(m[1] || m[2])) { await driveDelete(f.id); delete files[name]; }
    }
    let i = 0;
    for (const p of merged.papers) {
      i++;
      if (files[driveName(p)]) continue;
      const pdf = await loadPdf(p.id);
      if (!pdf) continue; // 이 기기에도 없음 → 가진 기기에서 올림
      this.set(`파일 올리는 중… (${i}/${merged.papers.length}) ${p.name}`);
      files[driveName(p)] = await driveUpload(fid, driveName(p), new Blob([pdf]), mimeOf(driveName(p)));
    }
    S.sync.usage = Object.values(files).reduce((a, f) => a + (+f.size || 0), 0);
    S.sync.files = Object.fromEntries(Object.entries(files).map(([n, f]) => [n, f.id]));
    // 화면 새로 그리기 (논문 화면은 그대로 — 지금 보는 논문은 이 기기 쪽을 썼음)
    if (!$('#home').hidden) showHome();
    else if (!$('#folder').hidden) { if (S.folder) showFolder(); else go('home'); }
  },
};
// 드라이브 안 파일 이름: PDF는 pdf-번호.pdf, 워드는 doc-번호.docx
const driveName = p => p.kind === 'docx' ? `doc-${p.id}.docx` : `pdf-${p.id}.pdf`;
// PDF 가져오기: 이 기기에 없으면 드라이브에서 내려받아 저장
async function getPdf(id, say) {
  const pdf = await loadPdf(id);
  if (pdf || !Sync.on()) return pdf;
  try {
    say?.('다른 기기에서 넣은 논문이에요. 구글 드라이브에서 파일을 받는 중…');
    const names = [`pdf-${id}.pdf`, `doc-${id}.docx`];
    let fileId = names.map(n => S.sync.files?.[n]).find(Boolean);
    if (!fileId) { const l = await driveList(await driveFolder()); fileId = names.map(n => l[n]?.id).find(Boolean); }
    if (!fileId) return null;
    const data = await (await driveDownload(fileId)).arrayBuffer();
    await savePdf(id, data);
    return data;
  } catch (e) {
    say?.('드라이브에서 PDF를 받지 못했어요: ' + e.message);
    return null;
  }
}

// ---------- 설정 화면의 "구글 계정" 칸 ----------
const mb = n => (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB';
function renderAccount() {
  const box = $('#account');
  if (!GAuth.can()) {
    box.innerHTML = '<p class="sub">구글 로그인은 갤럭시 앱, 윈도우 프로그램, 웹 앱(https 주소)에서 돼요. (지금은 시험용 주소)</p>';
    return;
  }
  if (!S.sync?.email) {
    box.innerHTML = `<p class="sub">구글로 로그인하면 넣은 논문·번역·펜·메모가 <b>내 구글 드라이브의 PaperStudy 폴더</b>에 저장되고,
      다른 기기(태블릿·핸드폰·노트북·아이폰·아이패드)에서 같은 계정으로 로그인하면 그대로 불러와져요.
      이 앱은 자기가 만든 파일만 볼 수 있고, 드라이브의 다른 파일은 못 봐요.</p>
      <button class="btn primary" id="gLogin">구글로 로그인</button>`;
    return;
  }
  const at = S.sync.at ? new Date(S.sync.at).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' }) : '아직 안 함';
  box.innerHTML = `<p><b>${esc(S.sync.email)}</b> 로 로그인됨</p>
    <p class="sub">마지막으로 맞춘 때: ${at}${S.sync.usage != null ? ` · 드라이브 PaperStudy 폴더 사용량: ${mb(S.sync.usage)}` : ''}
      ${Sync.msg ? `<br><b>${esc(Sync.msg)}</b>` : ''}${S.sync.err ? `<br><span class="danger">지난번 동기화 실패: ${esc(S.sync.err)}</span>` : ''}</p>
    <div class="row wrap">
      ${GAuth.web() && !webCached() ? '<button class="btn primary" id="gAgain">구글 다시 연결</button>' : ''}
      <button class="btn ${GAuth.web() && !webCached() ? '' : 'primary'}" id="gSync" ${Sync.busy ? 'disabled' : ''}>지금 맞추기</button>
      <button class="btn" id="gLogout">로그아웃</button>
      <button class="btn danger" id="gWipe">드라이브의 내 자료 모두 지우기</button>
    </div>`;
}
$('#account').addEventListener('click', async e => {
  const id = e.target.closest('button')?.id;
  if (id === 'gLogin' || id === 'gAgain') {
    try {
      busy('구글 로그인 창을 여는 중…');
      await GAuth.token(true); // 웹 앱은 여기서 구글 페이지로 넘어갔다가 돌아와서 이어감
      busy('');
      if (id === 'gAgain') await Sync.now(true);
      else await finishLogin();
    } catch (err) {
      busy('');
      S.sync = S.sync?.email ? S.sync : null;
      toast('로그인 실패: ' + (err.message || err));
    }
    renderAccount();
  } else if (id === 'gSync') Sync.now(true);
  else if (id === 'gLogout') {
    if (!await askConfirm('로그아웃할까요?', '이 기기의 논문·필기는 그대로 남아요. 다시 로그인하면 드라이브와 다시 맞춰요.', '로그아웃')) return;
    await GAuth.logout().catch(() => {});
    S.sync = null;
    flush();
    renderAccount();
    toast('로그아웃했어요');
  } else if (id === 'gWipe') {
    if (!await askConfirm('드라이브의 내 자료를 모두 지울까요?', '구글 드라이브의 PaperStudy 폴더와 그 안의 논문·필기가 모두 지워지고 로그아웃돼요. 이 기기의 자료는 남아요. 되살릴 수 없어요.', '모두 지우기')) return;
    try {
      busy('드라이브에서 지우는 중…');
      await gfetch(`${DRV}/files/${await driveFolder()}`, { method: 'DELETE' }); // 폴더를 지우면 안의 파일도 함께 지워짐
      await GAuth.logout().catch(() => {});
      S.sync = null;
      flush();
      toast('드라이브의 자료를 지우고 로그아웃했어요');
    } catch (err) { toast('지우지 못했어요: ' + (err.message || err)); }
    busy('');
    renderAccount();
  }
});

// ---------- 저장 / 공유 ----------
function toBase64(bytes) { // 큰 파일도 되도록 조금씩(32KB) 나눠서 변환
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const mimeOf = name => /\.docx$/i.test(name) ? DOCX_MIME : 'application/pdf';
async function deliver(files, dest) {
  const P = window.Capacitor?.Plugins || {};
  if (!P.Filesystem) {
    // 웹 앱(아이폰·아이패드 등): [공유]는 기기의 공유 창으로 (카톡·메일·파일 앱)
    const fl = files.map(([name, bytes]) => new File([bytes], name, { type: mimeOf(name) }));
    if (dest !== 'save' && navigator.canShare?.({ files: fl })) {
      busy('');
      try { await navigator.share({ files: fl, title: files[0][0] }); } catch (e) { if (e.name !== 'AbortError') throw e; }
      return;
    }
    // 그 밖에는 내려받기 (아이폰: 파일 앱 → 다운로드 폴더)
    for (const [name, bytes] of files) {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([bytes], { type: mimeOf(name) })), download: name });
      a.click();
    }
    toast(`${files.length}개 파일을 만들었어요`);
    return;
  }
  if (dest === 'save') {
    try { await P.Filesystem.requestPermissions(); } catch { /* 안드로이드 11 이상은 권한 필요 없음 */ }
    for (const [name, bytes] of files)
      await P.Filesystem.writeFile({ path: 'PaperStudy/' + name, data: toBase64(bytes), directory: 'DOCUMENTS', recursive: true });
    toast(`저장했어요: 내 파일 → 문서(Documents) → PaperStudy (${files.length}개)`);
  } else {
    // 공유는 앱의 임시 폴더(캐시)에 파일을 만든 뒤 공유 창에 넘김 (안드로이드는 캐시 폴더 파일만 기본으로 공유 가능)
    const uris = [];
    for (const [name, bytes] of files)
      uris.push((await P.Filesystem.writeFile({ path: 'share/' + name, data: toBase64(bytes), directory: 'CACHE', recursive: true })).uri);
    busy('');
    try { await P.Share.share({ title: files[0][0], files: uris, dialogTitle: '공유하기' }); }
    catch (e) { if (!/cancel/i.test(e.message || '')) throw e; } // 공유 창을 그냥 닫은 것은 오류 아님
  }
}

// 폴더 공유: 안의 논문 원본 PDF를 모두
async function shareFolder(f) {
  if (!f.papers.length) return toast('폴더가 비어 있어요');
  try {
    const files = [];
    for (const [i, p] of f.papers.entries()) {
      busy(`파일 모으는 중… ${i + 1}/${f.papers.length}`);
      const bytes = p.data || await getPdf(p.id);
      if (bytes) files.push([safe(p.name) + (p.kind === 'docx' ? '.docx' : '.pdf'), new Uint8Array(bytes)]);
    }
    await deliver(files, 'share');
  } catch (e) { toast('공유하지 못했어요: ' + (e.message || e)); }
  finally { busy(''); }
}

// =====================================================================
// 저장: 앱을 꺼도 폴더 · 논문 · 펜 선 · 메모가 남도록 폰 안에 보관
// ---------------------------------------------------------------------
// - 폰 앱 안의 저장 창고(IndexedDB)를 써요. 서랍이 2개 있어요.
//     meta 서랍: 폴더 목록, 논문 이름, 번역 설정, 펜 선, 메모 (글자 정보)
//     pdfs 서랍: PDF 파일 자체 (크기가 커서 따로 보관, 논문 번호로 찾음)
// - 무언가 바뀌면 0.4초 기다렸다 한 번에 저장해요 (선 하나 그릴 때마다 여러 번 저장하지 않게).
// - 앱을 내리거나 끌 때는 기다리지 않고 바로 저장해요.
// =====================================================================
let DB = null;
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('paperstudy', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('pdfs'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
// 서랍(store) 하나를 열어 일(fn)을 하고, 끝나면 결과를 돌려줌
function tx(store, mode, fn) {
  return new Promise((res, rej) => {
    const t = DB.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req && req.result);
    t.onerror = () => rej(t.error);
  });
}
const savePdf = (id, data) => DB && tx('pdfs', 'readwrite', s => s.put(data, id)).catch(() => toast('PDF 저장에 실패했어요 (저장 공간 확인)'));
const delPdf = id => DB && tx('pdfs', 'readwrite', s => s.delete(id)).catch(() => {});
const loadPdf = id => DB ? tx('pdfs', 'readonly', s => s.get(id)).catch(() => null) : null;

let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(flush, 400); Sync.later(); }
function flush() {
  clearTimeout(saveT);
  if (!DB) return;
  // PDF 내용(data)과 되돌리기 기록(undo)은 빼고 저장 — PDF는 pdfs 서랍에 따로 있음
  const state = { uid, settings: S.settings, sync: S.sync, folders: S.folders.map(f => ({ ...f, papers: f.papers.map(({ data, undo, ...p }) => p) })) };
  tx('meta', 'readwrite', s => s.put(state, 'state')).catch(() => toast('저장에 실패했어요'));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(); Sync.now(); } });

// 앱 버전 표시 (version.js에 GitHub이 써 넣은 값)
{
  const v = window.APP_VERSION || { name: '알 수 없음' };
  const text = `버전 ${v.name}` + (v.date ? ` · ${v.date} 빌드` : '') + (v.commit ? ` · ${v.commit}` : '');
  $('#verHome').textContent = text;
  $('#verSettings').textContent = text;
}

// ---------- 새 버전 알림 (26.12.8.7) ----------
// 갤럭시 앱·윈도우 프로그램: 켤 때 한 번, 공개 다운로드 주소(paper-study-web의 Releases)의 최신 버전을 확인
// 지금 버전보다 새것이면 첫 화면 위에 [받기]를 보여 줌 → 받아서 덮어 설치하면 업데이트 (자료는 그대로)
// (웹 앱은 주소를 열 때마다 최신판이라 확인하지 않음)
const PUB_REL = 'https://github.com/ParkByeongSeon/paper-study-web/releases/latest';
// 버전 비교: 년.월.수정.추가 네 숫자를 앞에서부터 비교 (달이 바뀌어 뒤 숫자가 1로 돌아가도 월이 커서 새것)
const newerVer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
async function checkUpdate() {
  const cur = window.APP_VERSION?.name || '';
  const android = !!window.Capacitor?.isNativePlatform?.(), desk = !!window.paperDesktop;
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(cur) || !(android || desk)) return; // 개발용·웹 앱은 건너뜀
  try {
    const r = await fetch('https://api.github.com/repos/ParkByeongSeon/paper-study-web/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;
    const v = ((await r.json()).name || '').match(/\d+\.\d+\.\d+\.\d+/)?.[0];
    if (!v || !newerVer(v, cur) || sessionStorage.getItem('updLater') === v) return;
    $('#updText').innerHTML = `새 버전 <b>${esc(v)}</b>이 나왔어요 <small>(지금 ${esc(cur)})</small>`;
    $('#updBar').hidden = false;
    $('#updGet').onclick = () => {
      if (android) location.href = PUB_REL + '/download/paper-study.apk'; // 인터넷 창에서 APK를 받음 → 눌러서 설치
      else window.open(PUB_REL, '_blank'); // 윈도우: 다운로드 페이지(설치 파일은 APK보다 몇 분 늦게 올라옴)
      toast('받은 파일을 눌러 덮어 설치하면 돼요 (자료는 그대로)');
    };
    $('#updLater').onclick = () => { sessionStorage.setItem('updLater', v); $('#updBar').hidden = true; };
  } catch { /* 인터넷이 없으면 다음에 */ }
}

// 앱이 처음 켜질 때: 저장 창고를 열고, 예전 내용을 불러온 뒤 첫 화면을 보여줌
(async () => {
  try {
    DB = await openDB();
    const st = await tx('meta', 'readonly', s => s.get('state'));
    if (st) { S.folders = st.folders; uid = st.uid; S.settings = { ...S.settings, ...st.settings }; S.sync = st.sync || S.sync; }
    // 폰 저장 공간이 부족해도 이 앱 자료를 지우지 말아 달라고 요청
    navigator.storage?.persist?.();
  } catch {
    toast('저장 공간을 열 수 없어서 이번에는 저장되지 않아요');
  }
  const back = GAuth.web() ? webReturn() : null; // 웹 앱: 구글 로그인에서 돌아왔는지
  route();
  if (back?.err) {
    if (back.mode === 'silent') { if (S.sync) S.sync.err = '구글 연결 시간이 지났어요 → 설정 → 구글 계정 → [구글 다시 연결]'; }
    else toast('로그인 실패: ' + back.err);
  } else if (back?.mode === 'login') finishLogin().catch(e => toast('로그인 실패: ' + (e.message || e)));
  else if (GAuth.web() && S.sync?.email && !webCached() && navigator.onLine && !back && !sessionStorage.getItem('gtried')) {
    sessionStorage.setItem('gtried', '1'); // 웹 앱: 열쇠가 끝났으면 화면 없이 새로 받아 옴 (켤 때 한 번만)
    return webRedirect('silent');
  }
  Sync.now(); // 로그인되어 있으면 켜자마자 드라이브와 맞춤
  checkUpdate();
})();
}
