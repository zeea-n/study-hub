/* =========================================================================
   Tab 1: 계획 (Exact 연간계획_mockup.html Flat Notes-Style Layout)
   ========================================================================= */
const PLAN_MONTHS_15 = [
  { key: '2026-12', y: 2026, m: 12, label: '26.12', opt: '26.12월' },
  { key: '2027-01', y: 2027, m: 1,  label: '27.1',  opt: '27.1월' },
  { key: '2027-02', y: 2027, m: 2,  label: '2',     opt: '2월' },
  { key: '2027-03', y: 2027, m: 3,  label: '3',     opt: '3월' },
  { key: '2027-04', y: 2027, m: 4,  label: '4',     opt: '4월' },
  { key: '2027-05', y: 2027, m: 5,  label: '5',     opt: '5월' },
  { key: '2027-06', y: 2027, m: 6,  label: '6',     opt: '6월' },
  { key: '2027-07', y: 2027, m: 7,  label: '7',     opt: '7월' },
  { key: '2027-08', y: 2027, m: 8,  label: '8',     opt: '8월' },
  { key: '2027-09', y: 2027, m: 9,  label: '9',     opt: '9월' },
  { key: '2027-10', y: 2027, m: 10, label: '10',    opt: '10월' },
  { key: '2027-11', y: 2027, m: 11, label: '11',    opt: '11월' },
  { key: '2027-12', y: 2027, m: 12, label: '12',    opt: '12월' },
  { key: '2028-01', y: 2028, m: 1,  label: '28.1',  opt: '28.1월' },
  { key: '2028-02', y: 2028, m: 2,  label: '2',     opt: '2월' }
];

const PLAN_PALETTE = [
  { swatch: '#7D97B8', bg: '#E8EEF5', fg: '#334663', label: '블루' },
  { swatch: '#6E9B7D', bg: '#E8F2EC', fg: '#355440', label: '민트' },
  { swatch: '#8E7DB3', bg: '#EFEBF7', fg: '#4D3F6B', label: '라벤더' },
  { swatch: '#C48B85', bg: '#F7EFE4', fg: '#6E5233', label: '샌드' },
  { swatch: '#8C909C', bg: '#F1F1F3', fg: '#52525b', label: '그레이' }
];

function getCurrentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getPlanPaletteItem(colorHex) {
  const low = String(colorHex || '').toLowerCase();
  return PLAN_PALETTE.find(p => p.swatch.toLowerCase() === low || p.bg.toLowerCase() === low) || PLAN_PALETTE[4];
}

function normalizePlanDateInput(raw, fallbackMonthKey) {
  const s = String(raw || '').trim();
  if (!s) return { valid: true, value: '' };
  const digits = s.replace(/\D/g, '');
  let y, m, d;
  if (digits.length === 8) {
    y = Number(digits.slice(0, 4));
    m = Number(digits.slice(4, 6));
    d = Number(digits.slice(6, 8));
  } else if (digits.length === 6) {
    y = 2000 + Number(digits.slice(0, 2));
    m = Number(digits.slice(2, 4));
    d = Number(digits.slice(4, 6));
  } else if (digits.length === 4) {
    y = Number(String(fallbackMonthKey || '2027-01').slice(0, 4)) || 2027;
    m = Number(digits.slice(0, 2));
    d = Number(digits.slice(2, 4));
  } else {
    return { valid: false, value: '', error: '날짜는 20270301, 270301 또는 0301 형식으로 입력해주세요.' };
  }
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return { valid: false, value: '', error: '존재하지 않는 날짜입니다: ' + s };
  }
  return {
    valid: true,
    value: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  };
}

function formatPlanDateFieldOnBlur(inp) {
  if (!inp) return;
  const mk = (document.getElementById('fPlanMonth') && document.getElementById('fPlanMonth').value) || getCurrentMonthKey();
  const res = normalizePlanDateInput(inp.value, mk);
  if (res.valid) inp.value = res.value;
}

function fmtPlanDateMeta(p) {
  if (p.startDate && p.endDate && p.endDate !== p.startDate) {
    return `${p.startDate.slice(5).replace('-', '.')}~${p.endDate.slice(5).replace('-', '.')}`;
  }
  if (p.startDate) return p.startDate.slice(5).replace('-', '.');
  return p.date || '';
}

function deriveTimelineSpans(plans) {
  const mKeys = PLAN_MONTHS_15.map(m => m.key);
  const out = [];
  plans.forEach(p => {
    if (p.sub || !p.startDate || !p.endDate) return;
    const sKey = p.startDate.slice(0, 7);
    const eKey = p.endDate.slice(0, 7);
    let sIdx = mKeys.indexOf(sKey);
    let eIdx = mKeys.indexOf(eKey);
    if (sIdx === -1 && sKey < mKeys[0]) sIdx = 0;
    if (eIdx === -1 && eKey > mKeys[mKeys.length - 1]) eIdx = mKeys.length - 1;
    if (sIdx === -1 || eIdx === -1 || eIdx < sIdx) return;
    const pal = getPlanPaletteItem(p.color);
    out.push({
      id: p.id,
      title: p.text,
      startIdx: sIdx,
      span: eIdx - sIdx + 1,
      bg: pal.bg,
      fg: pal.fg
    });
  });

  // Pack non-overlapping bars onto minimal lanes
  out.sort((a, b) => a.startIdx - b.startIdx || b.span - a.span);
  const lanes = [];
  out.forEach(sp => {
    let placed = false;
    for (const lane of lanes) {
      const last = lane[lane.length - 1];
      if (last.startIdx + last.span <= sp.startIdx) {
        lane.push(sp);
        placed = true;
        break;
      }
    }
    if (!placed) lanes.push([sp]);
  });
  return lanes;
}

function buildMiniCalCard(mo, nowKey, tStr) {
  const firstDow = new Date(mo.y, mo.m - 1, 1).getDay();
  const daysInMo = new Date(mo.y, mo.m, 0).getDate();
  const mItems = STATE.data.plans.filter(p => p.month === mo.key);
  const datedMap = {};
  mItems.forEach(p => {
    if (p.startDate && p.startDate.slice(0, 7) === mo.key) {
      const day = Number(p.startDate.slice(8, 10));
      if (day && !datedMap[day]) datedMap[day] = p;
    }
  });
  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += '<span class="mc-day"></span>';
  for (let d = 1; d <= daysInMo; d++) {
    const dk = `${mo.key}-${String(d).padStart(2, '0')}`;
    const isToday = dk === tStr;
    const hit = datedMap[d];
    const cls = isToday ? 'today' : (hit ? 'has-span' : '');
    let styleAttr = '';
    if (!isToday && hit) {
      const pal = getPlanPaletteItem(hit.color);
      styleAttr = `style="background:${pal.bg};color:${pal.fg}"`;
    }
    cells += `<span class="mc-day tnum ${cls}" ${styleAttr} title="${hit ? esc(hit.text) : ''}">${d}</span>`;
  }
  const previewItems = mItems.filter(p => !p.sub);
  return `
    <div class="mc-card ${mo.key === nowKey ? 'is-now' : ''}">
      <div class="mc-head tnum">
        <span class="mc-m">${mo.m}월</span>
        <span class="mc-y">${mo.y}</span>
      </div>
      <div class="mc-dows"><span>일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div>
      <div class="mc-days">${cells}</div>
      ${previewItems.length ? `
        <div class="mc-tags">
          ${previewItems.slice(0, 3).map(it => {
            const pal = getPlanPaletteItem(it.color);
            return `<div class="mc-tag" style="background:${pal.bg};color:${pal.fg}">${it.startDate ? it.startDate.slice(8, 10) + '일 ' : ''}${esc(it.text)}</div>`;
          }).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function renderPlanTab() {
  const nowKey = getCurrentMonthKey();
  const tStr = todayStr();
  const nowIdx = Math.max(0, PLAN_MONTHS_15.findIndex(m => m.key === nowKey));
  const nowLeftPct = ((nowIdx + 0.25) / PLAN_MONTHS_15.length * 100).toFixed(2);
  const lanes = deriveTimelineSpans(STATE.data.plans);

  // 1. Timeline Strip (single-line month labels: 26.12, 27.1, 2, 3...)
  const tlHtml = `
    <div class="timeline-wrap" id="timelineWrap">
      <div class="tl-inner">
        <div class="tl-grid-head tnum">
          ${PLAN_MONTHS_15.map(mo => `
            <button type="button" class="tl-m-btn ${mo.key === nowKey ? 'is-now' : ''} ${STATE.planSelectedMonth === mo.key ? 'is-selected' : ''}" onclick="togglePlanMonthFilter('${mo.key}')" title="${mo.y}년 ${mo.m}월 필터">${mo.label}</button>
          `).join('')}
        </div>
        <div class="tl-tracks">
          <div class="tl-now-line" style="left:${nowLeftPct}%" title="이번 달 (${nowKey})"></div>
          ${lanes.length === 0 ? `<div style="font-size:11px;color:var(--ink-muted);padding:4px 0">기간(시작일~종료일)이 설정된 계획이 타임라인에 표시됩니다.</div>` : lanes.map(lane => `
            <div class="tl-row">
              ${lane.map(sp => `
                <div class="tl-bar" style="grid-column:${sp.startIdx + 1} / span ${sp.span};background:${sp.bg};color:${sp.fg}" onclick="openPlanModal('${sp.id}')" title="${esc(sp.title)}">${esc(sp.title)}</div>
              `).join('')}
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  // 2. Expandable Mini Calendar Drawer
  let calDrawerHtml = '';
  if (STATE.planShowCalendar) {
    const pastCals = PLAN_MONTHS_15.filter(mo => mo.key < nowKey);
    const curCals = PLAN_MONTHS_15.filter(mo => mo.key >= nowKey);
    calDrawerHtml = `
      <div class="cal-drawer">
        <div class="cal-drawer-head">
          <span class="tnum">2026.12 — 2028.02 미니 달력</span>
          <button type="button" class="ghost-btn" onclick="STATE.planShowCalendar=false;renderAll()">닫기</button>
        </div>
        ${pastCals.length ? `
          <button type="button" class="past-toggle tnum" onclick="STATE.planShowPastCals=!STATE.planShowPastCals;renderAll()">
            <span>${STATE.planShowPastCals ? '▾' : '▸'} 지난 달력 ${pastCals.length}개월</span>
            <span style="color:var(--ink-muted)">${STATE.planShowPastCals ? '접기' : '펼치기'}</span>
          </button>
          ${STATE.planShowPastCals ? `<div class="cal-grid" style="margin-bottom:8px;opacity:0.84">${pastCals.map(mo => buildMiniCalCard(mo, nowKey, tStr)).join('')}</div>` : ''}
        ` : ''}
        <div class="cal-grid">${curCals.map(mo => buildMiniCalCard(mo, nowKey, tStr)).join('')}</div>
      </div>
    `;
  }

  // 3. Monthly Plan Blocks (exact 연간계획_mockup.html style)
  const renderMonthBlock = (mo) => {
    const items = STATE.data.plans
      .filter(p => (p.month || (p.startDate ? p.startDate.slice(0, 7) : nowKey)) === mo.key)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const isNow = mo.key === nowKey;
    return `
      <div class="month-block ${STATE.planSelectedMonth === mo.key ? 'is-selected' : ''}">
        <div class="mb-head">
          <div class="mb-label tnum" onclick="togglePlanMonthFilter('${mo.key}')">
            <span>${mo.opt}</span>
            ${isNow ? '<span class="mb-now-mark">NOW</span>' : ''}
            ${!items.length ? '<span class="mb-empty-inline">계획 없음</span>' : ''}
          </div>
          <div class="mb-right">
            <span class="cnt tnum">${items.length ? items.length + '건' : ''}</span>
            <button type="button" class="mb-add" onclick="openPlanModal('', '${mo.key}')" title="이 달에 계획 추가">+</button>
          </div>
        </div>
        ${items.map(p => {
          const exp = !!STATE.planExpandedIds[p.id];
          const pal = getPlanPaletteItem(p.color);
          const meta = fmtPlanDateMeta(p);
          return `
            <div class="p-row ${p.sub ? 'is-sub' : ''} ${exp ? 'is-expanded' : ''}">
              <span class="chk-sq ${p.done ? 'done' : ''}" onclick="togglePlanDone('${p.id}')"></span>
              ${!p.sub ? `<span class="p-swatch" style="background:${pal.swatch}"></span>` : ''}
              <div class="p-body" onclick="togglePlanExpand('${p.id}')" title="클릭하여 펼치기/접기">
                <div class="p-txt ${p.done ? 'done' : ''}">${esc(p.text)}</div>
                ${p.memo ? `<div class="p-memo">${esc(p.memo)}</div>` : ''}
              </div>
              ${meta ? `<span class="p-meta tnum">${meta}</span>` : ''}
              <button type="button" class="p-edit-btn" onclick="openPlanModal('${p.id}')">수정</button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  };

  const matchesVisibility = (mo) => {
    if (STATE.planSelectedMonth) return mo.key === STATE.planSelectedMonth;
    if (STATE.planHideEmpty) {
      return mo.key === nowKey || STATE.data.plans.some(p => p.month === mo.key);
    }
    return true;
  };

  const pastMonths = STATE.planSelectedMonth ? [] : PLAN_MONTHS_15.filter(mo => mo.key < nowKey && matchesVisibility(mo));
  const activeMonths = STATE.planSelectedMonth
    ? PLAN_MONTHS_15.filter(mo => mo.key === STATE.planSelectedMonth)
    : PLAN_MONTHS_15.filter(mo => mo.key >= nowKey && matchesVisibility(mo));
  const pastUndone = pastMonths.reduce((acc, mo) => acc + STATE.data.plans.filter(p => p.month === mo.key && !p.done).length, 0);

  const pastHtml = pastMonths.length ? `
    <button type="button" class="past-toggle tnum" onclick="STATE.planShowPastMonths=!STATE.planShowPastMonths;renderAll()">
      <span>${STATE.planShowPastMonths ? '▾' : '▸'} 지난 계획 ${pastMonths.length}개월${pastUndone ? ` · 미완료 ${pastUndone}건` : ''}</span>
      <span style="color:var(--ink-muted)">${STATE.planShowPastMonths ? '접기' : '펼치기'}</span>
    </button>
    ${STATE.planShowPastMonths ? `<div class="past-wrap">${pastMonths.map(renderMonthBlock).join('')}</div>` : ''}
  ` : '';

  const inboxItems = STATE.data.inbox || [];
  const monthOpts = `<option value="">월 배치…</option>` + PLAN_MONTHS_15.map(m => `<option value="${m.key}">${m.opt}</option>`).join('');

  return `
    <div class="app-surface">
      <div class="app-head">
        <div class="app-head-left">
          <span class="app-h1">연간 계획</span>
        </div>
        <div class="ctrl-row">
          <button type="button" class="ghost-btn" onclick="STATE.planHideEmpty=!STATE.planHideEmpty;renderAll()">${STATE.planHideEmpty ? '빈 달 표시' : '빈 달 숨기기'}</button>
          <button type="button" class="ghost-btn ${STATE.planShowCalendar ? 'active' : ''}" onclick="STATE.planShowCalendar=!STATE.planShowCalendar;renderAll()">${STATE.planShowCalendar ? '달력 접기' : '달력 펼치기'}</button>
          <button type="button" class="primary-btn" onclick="openPlanModal('', '${STATE.planSelectedMonth || nowKey}')">+ 계획</button>
        </div>
      </div>

      ${tlHtml}
      ${calDrawerHtml}

      <div class="mobile-subtabs">
        <button type="button" class="m-subtab ${STATE.planMobileSub === 'monthly' ? 'active' : ''}" onclick="STATE.planMobileSub='monthly';renderAll()">월별 계획</button>
        <button type="button" class="m-subtab ${STATE.planMobileSub === 'inbox' ? 'active' : ''}" onclick="STATE.planMobileSub='inbox';renderAll()">미정 보관함 <span class="tnum">(${inboxItems.length})</span></button>
      </div>

      <div class="body-split">
        <div class="col-plan ${STATE.planMobileSub !== 'monthly' ? 'mobile-hide' : ''}">
          <div class="col-head">
            <div class="col-title">월별 계획 <span class="cnt tnum">${STATE.data.plans.filter(p => !p.done).length}</span></div>
            ${STATE.planSelectedMonth ? `<button type="button" class="ghost-btn" onclick="STATE.planSelectedMonth='';renderAll()">${STATE.planSelectedMonth} 필터 해제 ×</button>` : ''}
          </div>
          ${pastHtml}
          ${activeMonths.map(renderMonthBlock).join('')}
        </div>

        <div class="col-inbox ${STATE.planMobileSub !== 'inbox' ? 'mobile-hide' : ''}">
          <div class="col-head">
            <div class="col-title">미정 · 추후 구체화 <span class="cnt tnum">${inboxItems.length}</span></div>
          </div>
          <div class="quick-form">
            <input id="inboxQuickInput" class="quick-inp" placeholder="막연한 할 일 빠르게 메모…" onkeydown="if(event.key==='Enter')addInboxItem()" />
            <button type="button" class="primary-btn" onclick="addInboxItem()">추가</button>
          </div>
          <div class="inbox-list">
            ${inboxItems.length ? inboxItems.map(it => `
              <div class="inbox-row ${STATE.planExpandedIds[it.id] ? 'is-expanded' : ''}">
                <span class="chk-sq ${it.done ? 'done' : ''}" onclick="toggleInboxDone('${it.id}')"></span>
                <div class="p-body" onclick="togglePlanExpand('${it.id}')">
                  <div class="p-txt ${it.done ? 'done' : ''}">${esc(it.text)}</div>
                  ${it.memo ? `<div class="p-memo">${esc(it.memo)}</div>` : ''}
                </div>
                <select class="month-select tnum" onchange="assignInboxToMonth('${it.id}', this.value)" title="월별 계획으로 배치">${monthOpts}</select>
                <button type="button" class="inbox-del-btn" onclick="deleteInboxItem('${it.id}')" title="삭제">✕</button>
              </div>
            `).join('') : '<div style="padding:18px 0;text-align:center;font-size:11.5px;color:var(--ink-muted)">미정 항목이 모두 배치되었습니다.</div>'}
          </div>
        </div>
      </div>
    </div>
  `;
}

function togglePlanMonthFilter(mk) {
  STATE.planSelectedMonth = (STATE.planSelectedMonth === mk) ? '' : mk;
  renderAll();
}
function togglePlanDone(id) {
  const p = STATE.data.plans.find(x => x.id === id);
  if (!p) return;
  p.done = !p.done;
  markHubDirty(); renderAll();
}
function togglePlanExpand(id) {
  STATE.planExpandedIds[id] = !STATE.planExpandedIds[id];
  renderAll();
}
function addInboxItem() {
  const inp = document.getElementById('inboxQuickInput');
  if (!inp) return;
  const text = inp.value.trim();
  if (!text) return;
  STATE.data.inbox.unshift({ id: uid('in'), text, memo: '', done: false });
  markHubDirty(); renderAll();
}
function toggleInboxDone(id) {
  const it = STATE.data.inbox.find(x => x.id === id);
  if (!it) return;
  it.done = !it.done;
  markHubDirty(); renderAll();
}
function deleteInboxItem(id) {
  STATE.data.inbox = STATE.data.inbox.filter(x => x.id !== id);
  markHubDirty(); renderAll();
}
function assignInboxToMonth(id, monthKey) {
  if (!monthKey) return;
  const idx = STATE.data.inbox.findIndex(x => x.id === id);
  if (idx === -1) return;
  const [it] = STATE.data.inbox.splice(idx, 1);
  STATE.data.plans.push({
    id: uid('pl'), month: monthKey, startDate: '', endDate: '',
    text: it.text, memo: it.memo || '', color: '#8C909C', sub: false, done: !!it.done,
    sortOrder: STATE.data.plans.length + 1
  });
  markHubDirty(); renderAll();
  showToast(`${monthKey} 월별 계획으로 배치했습니다.`);
}
function selectHubPlanColor(hex, btnEl) {
  const inp = document.getElementById('fPlanColor');
  if (inp) inp.value = hex;
  document.querySelectorAll('#hubPlanSwatches .c-swatch').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
}
function openPlanModal(id, defaultMonth) {
  const item = id
    ? STATE.data.plans.find(p => p.id === id)
    : { month: defaultMonth || getCurrentMonthKey(), text: '', memo: '', startDate: '', endDate: '', color: '#8C909C', sub: false };
  if (!item) return;
  const curSwatch = getPlanPaletteItem(item.color).swatch;

  openModal(`
    <div class="modal-head">
      <h3 class="modal-title">${id ? '계획 수정' : '계획 추가'}</h3>
      <button type="button" class="btn btn-sm" onclick="closeModal()">닫기</button>
    </div>
    <div class="form-group">
      <label class="form-label">제목</label>
      <input id="fPlanText" class="input" value="${esc(item.text)}" placeholder="계획 내용을 입력하세요" />
    </div>
    <div class="form-group">
      <label class="form-label">배치할 월</label>
      <select id="fPlanMonth" class="select tnum">
        ${PLAN_MONTHS_15.map(mo => `<option value="${mo.key}" ${item.month === mo.key ? 'selected' : ''}>${mo.y}년 ${mo.m}월</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">세부 기간 (숫자 입력 · 예: 270301 또는 0301)</label>
      <div class="date-range-bar">
        <input id="fPlanStart" type="text" inputmode="numeric" maxlength="10" class="tnum" value="${esc(item.startDate || '')}" placeholder="시작일 (270301)" onblur="formatPlanDateFieldOnBlur(this)" />
        <span>~</span>
        <input id="fPlanEnd" type="text" inputmode="numeric" maxlength="10" class="tnum" value="${esc(item.endDate || '')}" placeholder="종료일 (선택)" onblur="formatPlanDateFieldOnBlur(this)" />
        <button type="button" class="date-range-clear" onclick="document.getElementById('fPlanStart').value='';document.getElementById('fPlanEnd').value='';">✕</button>
      </div>
    </div>
    <div class="form-group">
      <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer">
        <input id="fPlanSub" type="checkbox" ${item.sub ? 'checked' : ''} /> 하위 세부 항목으로 들여쓰기
      </label>
    </div>
    <div class="form-group">
      <label class="form-label">메모</label>
      <textarea id="fPlanMemo" class="textarea" rows="3" placeholder="참고 사항 (선택)">${esc(item.memo || '')}</textarea>
    </div>
    <div class="form-group">
      <label class="form-label">색상</label>
      <input id="fPlanColor" type="hidden" value="${curSwatch}" />
      <div class="color-swatch-row" id="hubPlanSwatches">
        ${PLAN_PALETTE.map(c => `<button type="button" class="c-swatch ${curSwatch.toLowerCase() === c.swatch.toLowerCase() ? 'active' : ''}" style="background:${c.bg}" title="${c.label}" onclick="selectHubPlanColor('${c.swatch}', this)"></button>`).join('')}
      </div>
    </div>
    <div class="modal-actions">
      ${id ? `<button type="button" class="btn btn-soft-rose" style="margin-right:auto" onclick="deleteHubPlan('${id}')">삭제</button>` : ''}
      <button type="button" class="btn btn-primary" onclick="saveHubPlan('${id || ''}')">저장</button>
    </div>
  `);
}
function saveHubPlan(id) {
  const text = document.getElementById('fPlanText').value.trim();
  if (!text) return showToast('계획 제목을 입력해주세요.');
  const month = document.getElementById('fPlanMonth').value;
  const sRes = normalizePlanDateInput(document.getElementById('fPlanStart').value, month);
  if (!sRes.valid) return showToast(sRes.error);
  const eRes = normalizePlanDateInput(document.getElementById('fPlanEnd').value, month);
  if (!eRes.valid) return showToast(eRes.error);

  let startDate = sRes.value;
  let endDate = eRes.value;
  if (startDate && endDate && endDate < startDate) { const tmp = startDate; startDate = endDate; endDate = tmp; }
  if (!startDate && endDate) { startDate = endDate; endDate = ''; }
  const sub = document.getElementById('fPlanSub').checked;
  const memo = document.getElementById('fPlanMemo').value.trim();
  const color = document.getElementById('fPlanColor').value || '#8C909C';

  if (id) {
    const p = STATE.data.plans.find(x => x.id === id);
    if (p) Object.assign(p, { month, text, startDate, endDate, sub, memo, color });
  } else {
    STATE.data.plans.push({ id: uid('pl'), month, startDate, endDate, text, memo, color, sub, done: false, sortOrder: STATE.data.plans.length + 1 });
  }
  markHubDirty(); closeModal(); renderAll();
}
function deleteHubPlan(id) {
  STATE.data.plans = STATE.data.plans.filter(x => x.id !== id);
  markHubDirty(); closeModal(); renderAll();
  showToast('계획을 삭제했습니다.');
}
