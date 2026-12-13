/* =========================================================================
   Tab 3: 기록 (월간 공부시간 · 캘린더 읽기 전용 연동 + 정확한 반복일정 엔진)
   ========================================================================= */
const STUDY_DAILY_GOAL = 7.0;
const STUDY_SUBJ_SCALE_MAX = 4.0;
const STUDY_SUBJECTS = [
  { key: 'v', name: '언이', full: '언어이해', fill: '#E2E5EE', seg: '#CFD4E4', dot: '#9DA5BA', tagBg: '#E8EAF1', text: '#4A5161' },
  { key: 'r', name: '추논', full: '추리논증', fill: '#EBE3EE', seg: '#DCD0E2', dot: '#B7A6BF', tagBg: '#F2EDF4', text: '#5B4F61' },
  { key: 'b', name: '독서', full: '독서',     fill: '#E4EDE2', seg: '#CFDEC9', dot: '#9DB29A', tagBg: '#EFF4ED', text: '#4A5A48' }
];

function parseHMToMin(hm) {
  if (!hm) return null;
  const m = String(hm).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function calcEventMinutes(ev) {
  const s = parseHMToMin(ev.startTime);
  const e = parseHMToMin(ev.endTime);
  if (s === null || e === null) return 0;
  let diff = e - s;
  if (diff <= 0) diff += 1440;
  return Math.max(0, diff);
}

function fmtStudyH(hours) { return Number(hours || 0).toFixed(1) + 'h'; }
function fmtStudyNum(hours) { return Number(hours || 0).toFixed(1); }
function ymdFromParts(y, m, d) { return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }

function parseYMDLocal(str) {
  const p = String(str || '').split('-').map(Number);
  if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
  return new Date(p[0], p[1] - 1, p[2]);
}

function getMondayOfLocal(dateObj) {
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

/* 100% aligned with calendar/app.js matchesRecurrenceOnDate */
function matchesStudyRecurrence(item, targetDateStr) {
  const rec = item.recurrence;
  if (!rec || !item.date || targetDateStr < item.date) return false;
  if (Array.isArray(item.excludedDates) && item.excludedDates.includes(targetDateStr)) return false;
  if (rec.endType === 'on' && rec.endDate && targetDateStr > rec.endDate) return false;

  const sp = item.date.split('-').map(Number);
  const tp = targetDateStr.split('-').map(Number);
  const sDate = new Date(sp[0], sp[1] - 1, sp[2]);
  const tDate = new Date(tp[0], tp[1] - 1, tp[2]);
  const interval = Math.max(1, parseInt(rec.interval, 10) || 1);
  let occIndex = 0;

  if (rec.freq === 'daily') {
    const diffDays = Math.round((tDate - sDate) / 86400000);
    if (diffDays % interval !== 0) return false;
    occIndex = Math.floor(diffDays / interval) + 1;
  } else if (rec.freq === 'weekly') {
    const wdays = (Array.isArray(rec.weekdays) && rec.weekdays.length) ? rec.weekdays.map(Number) : [sDate.getDay()];
    if (!wdays.includes(tDate.getDay())) return false;
    const sMon = getMondayOfLocal(sDate);
    const tMon = getMondayOfLocal(tDate);
    const diffWeeks = Math.round((tMon - sMon) / (7 * 86400000));
    if (diffWeeks < 0 || diffWeeks % interval !== 0) return false;
    if (rec.endType === 'after') {
      let cnt = 0;
      const maxCount = Math.max(1, parseInt(rec.count, 10) || 1);
      for (let w = 0; w <= diffWeeks; w += interval) {
        const wMon = new Date(sMon.getFullYear(), sMon.getMonth(), sMon.getDate() + w * 7);
        for (let d = 0; d < 7; d++) {
          const cur = new Date(wMon.getFullYear(), wMon.getMonth(), wMon.getDate() + d);
          if (cur < sDate || cur > tDate) continue;
          if (wdays.includes(cur.getDay())) cnt++;
        }
        if (cnt > maxCount) return false;
      }
      occIndex = cnt;
    }
  } else if (rec.freq === 'monthly') {
    const diffMonths = (tp[0] - sp[0]) * 12 + (tp[1] - sp[1]);
    if (diffMonths < 0 || diffMonths % interval !== 0) return false;
    const lastDayOfTarget = new Date(tp[0], tp[1], 0).getDate();
    if (tp[2] !== Math.min(sp[2], lastDayOfTarget)) return false;
    occIndex = Math.floor(diffMonths / interval) + 1;
  } else if (rec.freq === 'yearly') {
    const diffYears = tp[0] - sp[0];
    if (diffYears < 0 || diffYears % interval !== 0) return false;
    if (tp[1] !== sp[1]) return false;
    const lastDayOfTarget = new Date(tp[0], tp[1], 0).getDate();
    if (tp[2] !== Math.min(sp[2], lastDayOfTarget)) return false;
    occIndex = Math.floor(diffYears / interval) + 1;
  } else {
    return false;
  }

  if (rec.endType === 'after' && occIndex > (parseInt(rec.count, 10) || 1)) return false;
  return true;
}

function expandStudyEventsForMonth(year, month) {
  const events = Array.isArray(STATE.data.studyEvents) ? STATE.data.studyEvents : [];
  const daysInMonth = new Date(year, month, 0).getDate();
  const byDate = {};
  for (let d = 1; d <= daysInMonth; d++) {
    byDate[ymdFromParts(year, month, d)] = { v: 0, r: 0, b: 0, totalMin: 0, items: [] };
  }
  const monthStartStr = ymdFromParts(year, month, 1);
  const monthEndStr = ymdFromParts(year, month, daysInMonth);

  events.forEach(ev => {
    if (!ev || !ev.date || !ev.subject) return;
    const mins = calcEventMinutes(ev);
    if (mins <= 0) return;
    const excluded = new Set(Array.isArray(ev.excludedDates) ? ev.excludedDates : []);

    const pushHit = (dateKey) => {
      if (!byDate[dateKey] || excluded.has(dateKey)) return;
      const bucket = byDate[dateKey];
      if (ev.subject === 'v' || ev.subject === 'r' || ev.subject === 'b') {
        bucket[ev.subject] += mins;
        bucket.totalMin += mins;
        bucket.items.push({ subject: ev.subject, title: ev.title || '(제목 없음)', startTime: ev.startTime, endTime: ev.endTime, mins });
      }
    };

    if (!ev.recurrence || !ev.recurrence.freq) {
      const endStr = ev.endDate && ev.endDate >= ev.date ? ev.endDate : ev.date;
      if (endStr < monthStartStr || ev.date > monthEndStr) return;
      for (let d = 1; d <= daysInMonth; d++) {
        const dk = ymdFromParts(year, month, d);
        if (dk >= ev.date && dk <= endStr) pushHit(dk);
      }
      return;
    }

    if (ev.date > monthEndStr) return;
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = ymdFromParts(year, month, d);
      if (matchesStudyRecurrence(ev, dk)) pushHit(dk);
    }
  });

  Object.keys(byDate).forEach(k => {
    byDate[k].items.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  });
  return byDate;
}

function changeStudyMonth(delta) {
  let y = STATE.studyYear;
  let m = STATE.studyMonth + delta;
  if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
  STATE.studyYear = y; STATE.studyMonth = m;
  const tStr = todayStr();
  const prefix = y + '-' + String(m).padStart(2, '0');
  STATE.studySelectedDate = tStr.startsWith(prefix) ? tStr : (prefix + '-01');
  renderAll();
}

function getStudyTotalMeta(totalHours) {
  if (totalHours >= STUDY_DAILY_GOAL) return { cls: 'lvl-high', prefix: '✦ ', gaugeColor: '#8E98AD' };
  if (totalHours >= 3.0) return { cls: 'lvl-mid', prefix: '', gaugeColor: '#BDC4D3' };
  return { cls: 'lvl-low', prefix: '', gaugeColor: '#D9DCE3' };
}

function renderRecordTab() {
  const y = STATE.studyYear;
  const m = STATE.studyMonth;
  const tStr = todayStr();
  const byDate = expandStudyEventsForMonth(y, m);
  const daysInMonth = new Date(y, m, 0).getDate();

  const monthPrefix = y + '-' + String(m).padStart(2, '0');
  if (!STATE.studySelectedDate || !STATE.studySelectedDate.startsWith(monthPrefix)) {
    STATE.studySelectedDate = tStr.startsWith(monthPrefix) ? tStr : (monthPrefix + '-01');
  }

  let sumV = 0, sumR = 0, sumB = 0, studiedDays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dk = ymdFromParts(y, m, d);
    if (STATE.studyRange === 'today' && dk > tStr) continue;
    const b = byDate[dk];
    if (b && b.totalMin > 0) { sumV += b.v; sumR += b.r; sumB += b.b; studiedDays++; }
  }
  const totMin = sumV + sumR + sumB;
  const totH = totMin / 60, vH = sumV / 60, rH = sumR / 60, bH = sumB / 60;
  const avgH = studiedDays > 0 ? (totH / studiedDays) : 0;
  const vPct = totMin > 0 ? (sumV / totMin * 100).toFixed(1) : '0';
  const rPct = totMin > 0 ? (sumR / totMin * 100).toFixed(1) : '0';
  const bPct = totMin > 0 ? (sumB / totMin * 100).toFixed(1) : '0';

  const firstDowMon = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const prevMonthDays = new Date(y, m - 1, 0).getDate();
  const totalCells = Math.ceil((firstDowMon + daysInMonth) / 7) * 7;

  let cellsHtml = '';
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - firstDowMon + 1;
    if (dayNum < 1) {
      cellsHtml += `<div class="st-cell other"><div class="st-gauge-track empty"></div><div class="st-cell-top"><span class="st-day-num tnum">${prevMonthDays + dayNum}</span></div></div>`;
      continue;
    }
    if (dayNum > daysInMonth) {
      cellsHtml += `<div class="st-cell other"><div class="st-gauge-track empty"></div><div class="st-cell-top"><span class="st-day-num tnum">${dayNum - daysInMonth}</span></div></div>`;
      continue;
    }
    const dk = ymdFromParts(y, m, dayNum);
    const isToday = dk === tStr;
    const isSelected = dk === STATE.studySelectedDate;
    const rec = (STATE.studyRange === 'today' && dk > tStr) ? null : byDate[dk];
    const dayTotH = rec ? (rec.totalMin / 60) : 0;
    const meta = getStudyTotalMeta(dayTotH);
    const gaugePct = Math.min(100, (dayTotH / STUDY_DAILY_GOAL) * 100).toFixed(1);

    let pillsHtml = '';
    if (rec && rec.totalMin > 0) {
      STUDY_SUBJECTS.forEach(s => {
        const mins = rec[s.key] || 0;
        if (mins > 0) {
          const hrs = mins / 60;
          const fillPct = Math.min(100, Math.max(10, (hrs / STUDY_SUBJ_SCALE_MAX) * 100)).toFixed(1);
          pillsHtml += `
            <div class="st-pill">
              <div class="st-pill-fill" style="width:${fillPct}%;background:${s.fill};"></div>
              <span class="st-pill-lbl" style="color:${s.text};">${s.name}</span>
              <span class="st-pill-val tnum" style="color:${s.text};">${fmtStudyH(hrs)}</span>
              <span class="st-pill-mval tnum" style="color:${s.text};">${fmtStudyNum(hrs)}</span>
            </div>`;
        }
      });
    }

    cellsHtml += `
      <div class="st-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" onclick="STATE.studySelectedDate='${dk}';renderAll()">
        <div class="st-gauge-track ${dayTotH > 0 ? '' : 'empty'}">
          ${dayTotH > 0 ? `<div class="st-gauge-fill" style="width:${gaugePct}%;background:${meta.gaugeColor};"></div>` : ''}
        </div>
        <div class="st-cell-top">
          <span class="st-day-num tnum">${dayNum}</span>
          ${dayTotH > 0 ? `<span class="st-day-total tnum ${meta.cls}">${meta.prefix}${fmtStudyH(dayTotH)}</span>` : ''}
        </div>
        <div class="st-pills">${pillsHtml}</div>
      </div>`;
  }

  const selBucket = byDate[STATE.studySelectedDate] || { totalMin: 0, items: [] };
  const selDateObj = parseYMDLocal(STATE.studySelectedDate);
  const koDow = ['일', '월', '화', '수', '목', '금', '토'];
  const selLabel = selDateObj ? `${selDateObj.getMonth() + 1}월 ${selDateObj.getDate()}일 (${koDow[selDateObj.getDay()]})` : STATE.studySelectedDate;
  const selTotH = selBucket.totalMin / 60;
  const selMeta = getStudyTotalMeta(selTotH);

  const detailListHtml = selBucket.items.length > 0
    ? selBucket.items.map(item => {
        const s = STUDY_SUBJECTS.find(x => x.key === item.subject) || STUDY_SUBJECTS[0];
        return `
          <div class="st-ev-row">
            <div class="st-ev-left">
              <span class="st-ev-tag" style="background:${s.tagBg};color:${s.text};">${s.name}</span>
              <span class="st-ev-title">${esc(item.title)}</span>
            </div>
            <div class="st-ev-right tnum">
              <span>${esc(item.startTime)}–${esc(item.endTime)}</span>
              <span class="st-ev-dur">${fmtStudyH(item.mins / 60)}</span>
            </div>
          </div>`;
      }).join('')
    : `<div class="st-empty-msg">해당 날짜에 등록된 공부 일정이 없습니다.</div>`;

  let bannerHtml = '';
  if (STATE.data.studySyncError) {
    bannerHtml = `<div class="st-err-banner"><span>📅 ${esc(STATE.data.studySyncError)}</span><button type="button" class="btn btn-sm" onclick="openSettingsModal()">설정 확인</button></div>`;
  } else if (STATE.isDemoRecord) {
    bannerHtml = `<div class="st-err-banner"><span>미리보기 데모 데이터 표시 중 · 설정에서 캘린더 GAS URL을 연결하면 <strong>읽기 전용</strong>으로 자동 집계됩니다.</span><button type="button" class="btn btn-sm" onclick="openSettingsModal()">캘린더 연결</button></div>`;
  }

  return `
    <div class="st-wrap">
      ${bannerHtml}
      <div class="st-head-bar">
        <div class="st-month-nav">
          <button type="button" class="st-mbtn" onclick="changeStudyMonth(-1)" aria-label="이전 달">‹</button>
          <span class="st-mlabel tnum">${y}년 ${m}월</span>
          <button type="button" class="st-mbtn" onclick="changeStudyMonth(1)" aria-label="다음 달">›</button>
        </div>
        <div class="st-range-seg">
          <button type="button" class="st-range-btn ${STATE.studyRange === 'today' ? 'active' : ''}" onclick="STATE.studyRange='today';renderAll()">오늘까지</button>
          <button type="button" class="st-range-btn ${STATE.studyRange === 'all' ? 'active' : ''}" onclick="STATE.studyRange='all';renderAll()">월 전체</button>
        </div>
      </div>

      <div class="st-summary-card">
        <div class="st-sum-top">
          <div class="st-sum-main">
            <span class="st-sum-lbl">${m}월 누적</span>
            <span class="st-sum-val tnum">${fmtStudyH(totH)}</span>
          </div>
          <span class="st-sum-meta tnum">일 평균 ${fmtStudyH(avgH)} · 목표 ${STUDY_DAILY_GOAL}h</span>
        </div>
        <div class="st-sum-bar">
          <div class="st-sum-seg" style="width:${vPct}%;background:${STUDY_SUBJECTS[0].seg};"></div>
          <div class="st-sum-seg" style="width:${rPct}%;background:${STUDY_SUBJECTS[1].seg};"></div>
          <div class="st-sum-seg" style="width:${bPct}%;background:${STUDY_SUBJECTS[2].seg};"></div>
        </div>
        <div class="st-sum-legend tnum">
          <span class="st-leg-item"><span class="st-leg-dot" style="background:${STUDY_SUBJECTS[0].dot};"></span>언이 <span class="st-leg-num">${fmtStudyH(vH)}</span></span>
          <span class="st-leg-item"><span class="st-leg-dot" style="background:${STUDY_SUBJECTS[1].dot};"></span>추논 <span class="st-leg-num">${fmtStudyH(rH)}</span></span>
          <span class="st-leg-item"><span class="st-leg-dot" style="background:${STUDY_SUBJECTS[2].dot};"></span>독서 <span class="st-leg-num">${fmtStudyH(bH)}</span></span>
        </div>
      </div>

      <div class="st-cal-card">
        <div class="st-cal-dow-row">
          <div class="st-cal-dow">월</div><div class="st-cal-dow">화</div><div class="st-cal-dow">수</div>
          <div class="st-cal-dow">목</div><div class="st-cal-dow">금</div>
          <div class="st-cal-dow sat">토</div><div class="st-cal-dow sun">일</div>
        </div>
        <div class="st-cal-grid">${cellsHtml}</div>
      </div>

      <div class="st-detail-card">
        <div class="st-detail-head">
          <span class="st-detail-date tnum">${selLabel}</span>
          <span class="st-detail-tot tnum">${selTotH > 0 ? (selMeta.prefix + '총 ' + fmtStudyH(selTotH)) : '0.0h'}</span>
        </div>
        <div>${detailListHtml}</div>
      </div>
    </div>
  `;
}
