/* =========================================================================
   Study Hub · Core State, Storage, Unified GAS Sync & Read-Only Calendar Sync
   ========================================================================= */
const HUB_KEYS = {
  DATA: 'study_hub_data_v1',
  CFG: 'study_hub_cfg_v1',
  TAB: 'study_hub_tab_v1',
  UPDATED: 'study_hub_updated_v1'
};

const todayStr = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const uid = (p) => (p || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);

const fmtMMSS = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
};

const fmtHMS = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

function getDemoStudyEvents() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const ym = y + '-' + String(m).padStart(2, '0');
  const maxD = Math.min(now.getDate(), 28);
  const evs = [];
  for (let d = 1; d <= maxD; d++) {
    const dk = ym + '-' + String(d).padStart(2, '0');
    const dow = new Date(y, m - 1, d).getDay();
    if (dow === 0) continue; // Sunday rest in demo
    evs.push({ id: 'demo_v_' + d, subject: 'v', title: '언어이해 기출 3지문 + 분석', date: dk, startTime: '09:00', endTime: '11:30' });
    evs.push({ id: 'demo_r_' + d, subject: 'r', title: '추리논증 유형별 풀이', date: dk, startTime: '13:30', endTime: '16:30' });
    if (d % 2 === 1) {
      evs.push({ id: 'demo_b_' + d, subject: 'b', title: '배경지식 독서 (법학/철학)', date: dk, startTime: '19:30', endTime: '21:00' });
    }
  }
  return evs;
}

function getDemoSeedData() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const ym = `${y}-${m}`;
  const nextMDate = new Date(y, now.getMonth() + 1, 1);
  const ymNext = `${nextMDate.getFullYear()}-${String(nextMDate.getMonth() + 1).padStart(2, '0')}`;
  const next2Date = new Date(y, now.getMonth() + 2, 1);
  const ymNext2 = `${next2Date.getFullYear()}-${String(next2Date.getMonth() + 1).padStart(2, '0')}`;

  return {
    examDate: '2027-07-18',
    plans: [
      { id: 'pl_1', month: ym, startDate: `${ym}-01`, endDate: `${ymNext}-28`, text: '기출 1회독 (언어이해·추리논증 기본)', memo: '오답 선지 구조화 노트 병행', color: '#E8EAF1', sub: false, done: false, sortOrder: 1 },
      { id: 'pl_2', month: ym, startDate: '', endDate: '', text: '강화·약화 논증 구조 정리', memo: '이론 노트 정리 후 기출 20문항 적용', color: '#E8EAF1', sub: true, done: true, sortOrder: 2 },
      { id: 'pl_3', month: ymNext, startDate: `${ymNext}-05`, endDate: `${ymNext2}-20`, text: '기출 2회독 + 시간 재고 실전 훈련', memo: '타이머 탭으로 지문별 독해시간 기록', color: '#F2EDF4', sub: false, done: false, sortOrder: 3 },
      { id: 'pl_4', month: ymNext2, startDate: `${ymNext2}-10`, endDate: `${ymNext2}-25`, text: '하프 모의고사 주 2회 실전 감각 유지', memo: '취약 유형(법학 규범·경제 그래프) 집중 보완', color: '#EFF4ED', sub: false, done: false, sortOrder: 4 }
    ],
    inbox: [
      { id: 'in_1', text: '2024~2026 최근 3개년 기출 3회독 일정 잡기', memo: '', done: false },
      { id: 'in_2', text: '법학 지문 빈출 용어 50선 총정리', memo: '', done: false }
    ],
    timers: [
      {
        id: 'tm_demo1',
        createdAt: todayStr() + ' 10:15',
        subject: '언어이해',
        examName: '26-1회독 (데모)',
        totalQuestions: 30,
        limitMinutes: 70,
        elapsedSec: 3960,
        memo: '3지문 법학 독해에서 시간 초과. 선지 소거 속도 개선 필요.',
        lapsJson: JSON.stringify([
          { order: 1, qNum: 1, passageNum: 1, durSec: 210, cumSec: 210, tag: '', reading: true },
          { order: 2, qNum: 1, durSec: 65, cumSec: 275, tag: '○' },
          { order: 3, qNum: 2, durSec: 95, cumSec: 370, tag: '○' },
          { order: 4, qNum: 3, durSec: 145, cumSec: 515, tag: '△' },
          { order: 5, qNum: 4, passageNum: 2, durSec: 240, cumSec: 755, tag: '', reading: true },
          { order: 6, qNum: 4, durSec: 80, cumSec: 835, tag: '○' },
          { order: 7, qNum: 5, durSec: 175, cumSec: 1010, tag: '✕' },
          { order: 8, qNum: 6, durSec: 90, cumSec: 1100, tag: '○' }
        ])
      }
    ],
    studyEvents: getDemoStudyEvents(),
    studySyncError: '',
    lexicon: [
      { rowIndex: 6, status: '오답', term: '기속행위 (羈束行爲)', koreanTerm: '기속행위', hanja: '羈束行爲', definition: '법규가 행정청에 재량의 여지를 주지 않고 요건 충족 시 반드시 일정한 행위를 하도록 구속하는 행정행위', antonyms: '재량행위', example: '요건이 충족되면 행정청은 기속행위로서 허가를 발급하여야 한다.' },
      { rowIndex: 7, status: '애매', term: '소급효 (遡及效)', koreanTerm: '소급효', hanja: '遡及效', definition: '법률이나 행정행위의 효력이 성립 시점 이전의 과거로 거슬러 올라가 미치는 효력', antonyms: '장래효', example: '형벌 법규의 불이익한 변경은 원칙적으로 소급효가 금지된다.' },
      { rowIndex: 8, status: '오답', term: '반증 (反證)', koreanTerm: '반증', hanja: '反證', definition: '상대방이 증명책임을 지는 사실의 존부를 의심스럽게 만들기 위해 제출하는 증거', antonyms: '본증', example: '피고는 원고의 주장을 흔들기 위해 유력한 반증을 제시하였다.' },
      { rowIndex: 9, status: '숙지', term: '형량 (衡量)', koreanTerm: '형량', hanja: '衡量', definition: '서로 충돌하는 법익이나 가치를 비교·저울질하여 어느 쪽에 우선순위를 둘지 판단하는 작용', antonyms: '', example: '기본권 충돌 시 법원은 이익 형량을 통해 조화로운 해결을 모색한다.' },
      { rowIndex: 10, status: '애매', term: '개연성 (蓋然性)', koreanTerm: '개연성', hanja: '蓋然性', definition: '절대적 확실성은 아니나 사물의 성질상 그러할 가능성이 상당히 높은 정도', antonyms: '필연성', example: '과학적 가설은 반증 가능성을 전제로 높은 개연성을 확보한다.' }
    ],
    paraphrasing: [
      { no: '1', mainType: '유형 1. 양화사·범위 변환', subType: '전칭 ↔ 부정+존재', sourceText: '모든 규범이 예외 없이 보편적 타당성을 지니는 것은 아니다.', targetText: '보편적 타당성을 지니지 않는 규범이 적어도 하나 존재한다.', direction: '↔', principle: '부분부정(¬∀x P(x))은 반례 존재(∃x ¬P(x))와 논리적 동치', trapMemo: '전칭부정(어떠한 규범도 ~않다)으로 바꾸면 과도한 일반화 함정', wrongChoice: '어떠한 규범도 보편적 타당성을 지닐 수 없다.' },
      { no: '2', mainType: '유형 2. 조건문·대우 변환', subType: '필요조건 ↔ 충분조건', sourceText: '정당한 절차를 거치지 않으면 그 처분은 효력을 가질 수 없다.', targetText: '처분이 효력을 갖기 위해서는 정당한 절차를 거치는 것이 필수적이다.', direction: '↔', principle: '¬P → ¬Q 는 Q → P (P는 Q의 필요조건)와 동치', trapMemo: '정당한 절차만 거치면 반드시 효력이 생긴다(충분조건)로 뒤집는 함정 주의', wrongChoice: '정당한 절차만 거치면 그 처분은 항상 유효하다.' },
      { no: '3', mainType: '유형 3. 인과·상관 구분', subType: '역인과 함정', sourceText: '소득 불평등이 심화된 국가일수록 사회적 신뢰 지수가 낮게 관찰된다.', targetText: '소득 불평등 정도와 사회적 신뢰 사이에는 음의 상관관계가 나타난다.', direction: '≈', principle: '관찰된 공변 관계는 인과 단정 대신 상관관계로 치환', trapMemo: '불평등이 신뢰 하락의 직접 원인이라고 단정하는 선지 주의', wrongChoice: '사회적 신뢰가 낮아지면 반드시 소득 불평등이 심화된다.' }
    ],
    refTable: [
      { type: '유형 1. 양화사·범위 변환', direction: '↔ 동치', principle: '부분부정(모두 ~인 것은 아니다) = 일부는 ~이 아니다', examples: '¬∀x P(x) ≡ ∃x ¬P(x)', caution: '전칭부정(하나도 없다)과 혼동 금지' },
      { type: '유형 2. 조건문·대우 변환', direction: '↔ 동치', principle: 'P → Q ≡ ¬Q → ¬P (필요/충분 조건 방향 유지)', examples: 'A해야만 B한다 = B하려면 A가 필수', caution: '역(Q → P)이나 이(¬P → ¬Q)로 뒤집히는 선지 경계' },
      { type: '유형 3. 인과·상관 구분', direction: '≈ 대응', principle: '통계적 경향·동반 현상은 상관관계로 서술', examples: '~할수록 ~경향이 있다 ↔ 양/음의 상관관계', caution: '단일 원인 단정·역인과 선지 소거' }
    ]
  };
}

const STATE = {
  tab: localStorage.getItem(HUB_KEYS.TAB) || 'plan',
  cfg: {
    hubGasUrl: '',
    hubGasToken: '',
    calGasUrl: '',
    calGasToken: ''
  },
  data: getDemoSeedData(),
  localUpdatedAt: Number(localStorage.getItem(HUB_KEYS.UPDATED) || 0),
  syncStatus: 'demo', // 'demo' | 'ok' | 'busy' | 'err'
  syncMsg: '로컬 데모',
  isDemoQuiz: true,
  isDemoRecord: true,

  // Plan tab UI state
  planSelectedMonth: '',
  planShowCalendar: false,
  planHideEmpty: true,
  planShowPastMonths: false,
  planShowPastCals: false,
  planMobileSub: 'monthly', // 'monthly' | 'inbox'
  planExpandedIds: {},

  // Timer tab UI state
  timerSub: 'live',
  selectedTimerId: null,
  timerSort: 'order',

  // Record tab UI state
  studyYear: new Date().getFullYear(),
  studyMonth: new Date().getMonth() + 1,
  studyRange: 'today',
  studySelectedDate: todayStr(),

  // Quiz tab UI state
  quizSub: 'lexicon', // 'lexicon' | 'para'
  lexFilter: 'weak',  // 'all' | 'weak' | '오답' | '애매' | '숙지'
  lexMode: 'flash',   // 'flash' | 'mc' | 'blank'
  lexIdx: 0,
  lexRevealed: false,
  lexAnswered: false,
  lexPicked: null,
  lexChoices: [],
  paraMode: 'ox',     // 'ox' | 'type' | 'ref'
  paraTypeFilter: 'ALL',
  paraIdx: 0,
  paraAnswered: false,
  paraPicked: null,
  paraOxIsTrue: true,
  paraChoices: [],
  refOpenIdx: 0
};

/* ==================== Persistence & Sync ==================== */
function loadLocalState() {
  try {
    const rawCfg = localStorage.getItem(HUB_KEYS.CFG);
    if (rawCfg) Object.assign(STATE.cfg, JSON.parse(rawCfg));
  } catch (e) {}

  try {
    const rawData = localStorage.getItem(HUB_KEYS.DATA);
    if (rawData) {
      const parsed = JSON.parse(rawData);
      if (parsed && typeof parsed === 'object') {
        Object.assign(STATE.data, parsed);
        if (Array.isArray(parsed.lexicon) && parsed.lexicon.length && STATE.cfg.hubGasUrl) {
          STATE.isDemoQuiz = false;
        }
        if (STATE.cfg.calGasUrl) {
          STATE.isDemoRecord = false;
        }
      }
    }
  } catch (e) {}
}

function saveLocalData() {
  try {
    localStorage.setItem(HUB_KEYS.DATA, JSON.stringify(STATE.data));
    localStorage.setItem(HUB_KEYS.UPDATED, String(STATE.localUpdatedAt));
  } catch (e) {}
}

function saveCfg() {
  try {
    localStorage.setItem(HUB_KEYS.CFG, JSON.stringify(STATE.cfg));
  } catch (e) {}
}

function setSyncBadge(status, text) {
  STATE.syncStatus = status;
  STATE.syncMsg = text;
  const el = document.getElementById('hubSyncBadge');
  if (!el) return;
  el.className = 'hub-sync-tag ' + (status === 'demo' ? '' : status);
  el.textContent = text;
}

let hubPushTimer = null;
function markHubDirty() {
  STATE.localUpdatedAt = Date.now();
  saveLocalData();
  if (!STATE.cfg.hubGasUrl) {
    setSyncBadge('demo', '로컬 저장됨');
    return;
  }
  setSyncBadge('busy', '저장 중...');
  clearTimeout(hubPushTimer);
  hubPushTimer = setTimeout(pushHubJsonToGas, 650);
}

async function callGasPost(url, bodyObj) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(bodyObj)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch (e) { throw new Error('응답 JSON 파싱 실패'); }
  if (json && json.ok === false) throw new Error(json.error || '서버 오류');
  return json;
}

async function pushHubJsonToGas() {
  if (!STATE.cfg.hubGasUrl) return;
  try {
    await callGasPost(STATE.cfg.hubGasUrl, {
      token: STATE.cfg.hubGasToken || '',
      fn: 'saveHubJson',
      payload: {
        examDate: STATE.data.examDate,
        plans: STATE.data.plans,
        inbox: STATE.data.inbox,
        timers: STATE.data.timers,
        updatedAt: STATE.localUpdatedAt
      }
    });
    setSyncBadge('ok', '동기화됨');
  } catch (err) {
    setSyncBadge('err', '저장 실패');
    showToast('Study Hub 저장 실패: ' + err.message);
  }
}

async function pullHubFromGas(force = false) {
  if (!STATE.cfg.hubGasUrl) return;
  setSyncBadge('busy', '동기화 중...');
  try {
    const res = await callGasPost(STATE.cfg.hubGasUrl, {
      token: STATE.cfg.hubGasToken || '',
      fn: 'getAllData'
    });
    const d = res.data || res;
    if (d.hubJson) {
      const remoteUpdated = Number(d.hubJson.updatedAt || 0);
      if (force || remoteUpdated > STATE.localUpdatedAt) {
        if (Array.isArray(d.hubJson.plans)) STATE.data.plans = d.hubJson.plans;
        if (Array.isArray(d.hubJson.inbox)) STATE.data.inbox = d.hubJson.inbox;
        if (Array.isArray(d.hubJson.timers)) STATE.data.timers = d.hubJson.timers;
        if (d.hubJson.examDate) STATE.data.examDate = d.hubJson.examDate;
        STATE.localUpdatedAt = remoteUpdated || Date.now();
      }
    }
    if (Array.isArray(d.lexicon)) {
      STATE.data.lexicon = d.lexicon;
      STATE.isDemoQuiz = false;
    }
    if (Array.isArray(d.paraphrasing)) STATE.data.paraphrasing = d.paraphrasing;
    if (Array.isArray(d.refTable)) STATE.data.refTable = d.refTable;
    saveLocalData();
    setSyncBadge('ok', '동기화됨');
  } catch (err) {
    setSyncBadge('err', '연동 오류');
    showToast('Study Hub 동기화 실패: ' + err.message);
  }
}

/* Read-only fetch from Calendar GAS API — NEVER writes/modifies Calendar */
function mapCalendarCategoryToSubject(catId, catName) {
  const n = String(catName || '');
  if (/언이|언어/.test(n)) return 'v';
  if (/추논|추리/.test(n)) return 'r';
  if (/독서/.test(n)) return 'b';
  if (catId === 'ev2') return 'v';
  if (catId === 'ev3') return 'r';
  if (catId === 'ev4') return 'b';
  return '';
}

async function pullCalendarStudyEventsReadOnly() {
  if (!STATE.cfg.calGasUrl) {
    STATE.isDemoRecord = true;
    STATE.data.studySyncError = '';
    return;
  }
  try {
    const res = await callGasPost(STATE.cfg.calGasUrl, {
      token: STATE.cfg.calGasToken || '',
      fn: 'getInitialData',
      args: []
    });
    const payload = res.result || res.data || res;
    const items = Array.isArray(payload.items) ? payload.items : [];
    const cats = (payload.settings && Array.isArray(payload.settings.eventCategories))
      ? payload.settings.eventCategories : [];
    const catNameById = {};
    cats.forEach(c => { catNameById[c.id] = c.name; });

    const studyEvents = [];
    items.forEach(it => {
      if (!it || it.type !== 'event' || it.isAllDay) return;
      if (!it.date || !it.startTime || !it.endTime) return;
      const subj = mapCalendarCategoryToSubject(it.categoryId, catNameById[it.categoryId]);
      if (!subj) return;
      studyEvents.push({
        id: it.id,
        subject: subj,
        title: it.title || '(제목 없음)',
        date: it.date,
        endDate: it.endDate || it.date,
        startTime: it.startTime,
        endTime: it.endTime,
        recurrence: it.recurrence || null,
        excludedDates: Array.isArray(it.excludedDates) ? it.excludedDates : []
      });
    });

    STATE.data.studyEvents = studyEvents;
    STATE.data.studySyncError = '';
    STATE.isDemoRecord = false;
    saveLocalData();
  } catch (err) {
    STATE.data.studySyncError = '캘린더 읽기 실패: ' + err.message;
  }
}

async function syncAllNow(force = false) {
  if (!STATE.cfg.hubGasUrl && !STATE.cfg.calGasUrl) {
    showToast('설정(⚙)에서 GAS URL을 입력하면 동기화됩니다.');
    return;
  }
  setSyncBadge('busy', '동기화 중...');
  await Promise.all([
    pullHubFromGas(force),
    pullCalendarStudyEventsReadOnly()
  ]);
  if (STATE.syncStatus !== 'err') setSyncBadge('ok', '동기화됨');
  renderAll();
}

/* ==================== UI Helpers ==================== */
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('hubToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function openModal(html) {
  const bd = document.getElementById('hubModalBackdrop');
  const box = document.getElementById('hubModalBox');
  if (!bd || !box) return;
  box.innerHTML = html;
  bd.classList.remove('hidden');
}

function closeModal() {
  const bd = document.getElementById('hubModalBackdrop');
  if (bd) bd.classList.add('hidden');
}

function calcDdayText() {
  if (!STATE.data.examDate) return '';
  const p = STATE.data.examDate.split('-').map(Number);
  if (p.length !== 3) return '';
  const target = new Date(p[0], p[1] - 1, p[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((target - today) / 86400000);
  if (diff > 0) return `본시험 D-${diff}`;
  if (diff === 0) return '본시험 D-DAY';
  return `본시험 D+${Math.abs(diff)}`;
}

function setTab(tab) {
  STATE.tab = tab;
  try { localStorage.setItem(HUB_KEYS.TAB, tab); } catch (e) {}
  renderAll();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderAll() {
  // Update nav active states
  document.querySelectorAll('.hub-nav-btn, .hub-mnav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === STATE.tab);
  });

  // Update D-Day pill
  const ddayEl = document.getElementById('hubDdayPill');
  if (ddayEl) ddayEl.textContent = calcDdayText();

  // Mount active tab
  const main = document.getElementById('hubMain');
  if (!main) return;
  if (STATE.tab === 'plan' && typeof renderPlanTab === 'function') {
    main.innerHTML = renderPlanTab();
  } else if (STATE.tab === 'timer' && typeof renderTimerTab === 'function') {
    main.innerHTML = renderTimerTab();
  } else if (STATE.tab === 'record' && typeof renderRecordTab === 'function') {
    main.innerHTML = renderRecordTab();
  } else if (STATE.tab === 'quiz' && typeof renderQuizTab === 'function') {
    main.innerHTML = renderQuizTab();
  }
}

/* ==================== Settings Modal ==================== */
function openSettingsModal() {
  openModal(`
    <div class="modal-head">
      <h3 class="modal-title">Study Hub 설정 및 연동</h3>
      <button type="button" class="btn btn-sm" onclick="closeModal()">닫기</button>
    </div>

    <div class="form-group">
      <label class="form-label">1. Study Hub 통합 GAS URL (계획·타이머 Drive JSON + 퀴즈 시트)</label>
      <input id="cfgHubUrl" class="input" value="${esc(STATE.cfg.hubGasUrl)}" placeholder="https://script.google.com/macros/s/.../exec" />
    </div>
    <div class="form-group">
      <label class="form-label">Study Hub 보안 토큰</label>
      <input id="cfgHubToken" type="password" class="input" value="${esc(STATE.cfg.hubGasToken)}" placeholder="Code.gs에 설정한 API_TOKEN" />
    </div>

    <hr style="border:none;border-top:1px solid var(--border);margin:14px 0" />

    <div class="form-group">
      <label class="form-label">2. 캘린더 앱 GAS URL (기록 탭 · 읽기 전용)</label>
      <input id="cfgCalUrl" class="input" value="${esc(STATE.cfg.calGasUrl)}" placeholder="캘린더 앱 설정의 GAS URL을 그대로 입력" />
      <div class="form-hint">캘린더 데이터는 오직 조회(읽기)만 수행하며 절대 수정·삭제하지 않습니다.</div>
    </div>
    <div class="form-group">
      <label class="form-label">캘린더 앱 보안 토큰</label>
      <input id="cfgCalToken" type="password" class="input" value="${esc(STATE.cfg.calGasToken)}" placeholder="캘린더 앱의 비밀 토큰" />
    </div>

    <hr style="border:none;border-top:1px solid var(--border);margin:14px 0" />

    <div class="form-group">
      <label class="form-label">3. 본시험 목표일 (D-Day 자동 계산)</label>
      <input id="cfgExamDate" type="date" class="input tnum" value="${esc(STATE.data.examDate || '2027-07-18')}" />
    </div>

    <div class="form-group" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
      <button type="button" class="btn btn-sm" onclick="exportHubJsonFile()">JSON 백업 다운로드</button>
      <button type="button" class="btn btn-sm" onclick="triggerImportHubJson()">JSON 복원</button>
      <input type="file" id="hubImportInput" accept=".json" class="hidden" onchange="handleImportHubJson(event)" />
    </div>

    <div class="modal-actions">
      <button type="button" class="btn btn-primary" onclick="saveSettingsFromModal()">저장 및 동기화</button>
    </div>
  `);
}

function saveSettingsFromModal() {
  STATE.cfg.hubGasUrl = document.getElementById('cfgHubUrl').value.trim();
  STATE.cfg.hubGasToken = document.getElementById('cfgHubToken').value.trim();
  STATE.cfg.calGasUrl = document.getElementById('cfgCalUrl').value.trim();
  STATE.cfg.calGasToken = document.getElementById('cfgCalToken').value.trim();
  const newExam = document.getElementById('cfgExamDate').value;
  if (newExam && newExam !== STATE.data.examDate) {
    STATE.data.examDate = newExam;
    markHubDirty();
  }
  saveCfg();
  closeModal();
  if (STATE.cfg.hubGasUrl || STATE.cfg.calGasUrl) {
    syncAllNow(true);
  } else {
    renderAll();
    showToast('설정을 저장했습니다.');
  }
}

function exportHubJsonFile() {
  const blob = new Blob([JSON.stringify({
    examDate: STATE.data.examDate,
    plans: STATE.data.plans,
    inbox: STATE.data.inbox,
    timers: STATE.data.timers,
    exportedAt: new Date().toISOString()
  }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'study-hub-backup-' + todayStr() + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('백업 JSON 파일을 다운로드했습니다.');
}

function triggerImportHubJson() {
  const inp = document.getElementById('hubImportInput');
  if (inp) inp.click();
}

function handleImportHubJson(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (Array.isArray(parsed.plans)) STATE.data.plans = parsed.plans;
      if (Array.isArray(parsed.inbox)) STATE.data.inbox = parsed.inbox;
      if (Array.isArray(parsed.timers)) STATE.data.timers = parsed.timers;
      if (parsed.examDate) STATE.data.examDate = parsed.examDate;
      markHubDirty();
      closeModal();
      renderAll();
      showToast('백업 데이터를 복원했습니다.');
    } catch (err) {
      showToast('올바른 JSON 파일이 아닙니다.');
    }
  };
  reader.readAsText(file);
}

/* ==================== Boot ==================== */
document.addEventListener('DOMContentLoaded', () => {
  loadLocalState();

  document.querySelectorAll('.hub-nav-btn, .hub-mnav-btn').forEach(btn => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });
  document.getElementById('btnHubSettings').addEventListener('click', openSettingsModal);
  document.getElementById('btnHubSync').addEventListener('click', () => syncAllNow(true));
  document.getElementById('hubModalBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'hubModalBackdrop') closeModal();
  });

  if (typeof restoreLiveTimer === 'function') restoreLiveTimer();
  renderAll();

  if (STATE.cfg.hubGasUrl || STATE.cfg.calGasUrl) {
    syncAllNow(false);
  } else {
    setSyncBadge('demo', '로컬 데모');
  }

  // Register Service Worker on HTTPS/localhost (skip file://)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
