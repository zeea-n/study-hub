/* =========================================================================
   Tab 2: 타이머 (LEET 실전 타이머 + 아날로그 시계 + Wake Lock + 복기 차트)
   ========================================================================= */
const TIMER_LIVE_KEY = 'study_hub_timer_live_v1';

const LIVE_TIMER = {
  subject: '언어이해',
  era: '2019~',
  totalQuestions: 30,
  limitMinutes: 70,
  customStartMin: 540,
  running: false,
  paused: false,
  startEpoch: 0,
  accumulatedMs: 0,
  lapStartMs: 0,
  currentQ: 1,
  laps: [],
  skipped: [],
  resetConfirm: false
};

let timerInterval = null;
let wakeLockSentinel = null;
let noSleepVideo = null;
let noSleepCanvas = null;
let noSleepDrawTimer = null;

function getElapsedMs() {
  if (LIVE_TIMER.running && !LIVE_TIMER.paused) {
    return LIVE_TIMER.accumulatedMs + (Date.now() - LIVE_TIMER.startEpoch);
  }
  return LIVE_TIMER.accumulatedMs;
}

function renderTimerTab() {
  const seg = `
    <div class="segment timer-seg">
      <button type="button" class="seg-btn ${STATE.timerSub === 'live' ? 'active' : ''}" onclick="STATE.timerSub='live';renderAll()">실전 타이머</button>
      <button type="button" class="seg-btn ${STATE.timerSub === 'history' ? 'active' : ''}" onclick="STATE.timerSub='history';renderAll()">기록 & 복기 (${STATE.data.timers.length})</button>
    </div>
  `;
  return seg + (STATE.timerSub === 'live' ? viewTimerLive() : viewTimerHistory());
}

function viewTimerLive() {
  const elapsedSec = Math.floor(getElapsedMs() / 1000);
  const limitSec = LIVE_TIMER.limitMinutes * 60;
  const remainSec = limitSec - elapsedSec;
  const curLapSec = Math.floor((getElapsedMs() - LIVE_TIMER.lapStartMs) / 1000);
  const targetPerQ = Math.round(limitSec / Math.max(1, LIVE_TIMER.totalQuestions));
  const lapTone = curLapSec > targetPerQ * 1.5 ? 'over' : curLapSec > targetPerQ ? 'warn' : '';

  const doneSet = new Set(LIVE_TIMER.laps.filter(x => !x.skipped && !x.reading).map(x => x.qNum));
  const skipSet = new Set(LIVE_TIMER.skipped);
  const isActive = LIVE_TIMER.running || LIVE_TIMER.paused;

  const qCells = [];
  for (let i = 1; i <= LIVE_TIMER.totalQuestions; i++) {
    let cls = 'q-cell tnum';
    if (i === LIVE_TIMER.currentQ) cls += ' active';
    else if (doneSet.has(i)) cls += ' done';
    else if (skipSet.has(i)) cls += ' skipped';
    qCells.push(`<button type="button" class="${cls}" onclick="jumpToQuestion(${i})">${i}</button>`);
  }

  const nextQ = findNextQuestion(LIVE_TIMER.currentQ);
  const isPreset = (subj, q, mins) => LIVE_TIMER.subject === subj && LIVE_TIMER.totalQuestions === q && LIVE_TIMER.limitMinutes === mins;
  const isCustom = !isPreset('언어이해', 30, 70) && !isPreset('추리논증', 40, 125) && !isPreset('언어이해', 35, 80) && !isPreset('추리논증', 35, 110);
  const eraBadge = isPreset('언어이해', 35, 80) || isPreset('추리논증', 35, 110)
    ? '~2018'
    : (isPreset('언어이해', 30, 70) || isPreset('추리논증', 40, 125) ? '2019~' : '자유');
  const curPassage = getPassageNum(LIVE_TIMER.currentQ, LIVE_TIMER.totalQuestions);

  return `
    <div class="timer-preset-grid ${LIVE_TIMER.running && !LIVE_TIMER.paused ? 'is-running' : ''}">
      <span class="tp-lbl"><span class="preset-full">2019~ 현행</span><span class="preset-short">현행</span></span>
      <button type="button" class="chip tp-btn ${isPreset('언어이해', 30, 70) ? 'active' : ''}" onclick="applyTimerPreset('언어이해',30,70,'2019~')" ${isActive ? 'disabled' : ''}><span class="preset-full">언어이해 (30문항·70분)</span><span class="preset-short">언어 30·70분</span></button>
      <button type="button" class="chip tp-btn ${isPreset('추리논증', 40, 125) ? 'active' : ''}" onclick="applyTimerPreset('추리논증',40,125,'2019~')" ${isActive ? 'disabled' : ''}><span class="preset-full">추리논증 (40문항·125분)</span><span class="preset-short">추리 40·125분</span></button>
      <button type="button" class="chip tp-custom ${isCustom ? 'active' : ''}" onclick="openTimerCustomModal()" ${isActive ? 'disabled' : ''}>자유</button>

      <span class="tp-lbl"><span class="preset-full">~2018 개편 전</span><span class="preset-short">~18</span></span>
      <button type="button" class="chip tp-btn ${isPreset('언어이해', 35, 80) ? 'active' : ''}" onclick="applyTimerPreset('언어이해',35,80,'~2018')" ${isActive ? 'disabled' : ''}><span class="preset-full">언어이해 (35문항·80분)</span><span class="preset-short">언어 35·80분</span></button>
      <button type="button" class="chip tp-btn ${isPreset('추리논증', 35, 110) ? 'active' : ''}" onclick="applyTimerPreset('추리논증',35,110,'~2018')" ${isActive ? 'disabled' : ''}><span class="preset-full">추리논증 (35문항·110분)</span><span class="preset-short">추리 35·110분</span></button>
    </div>

    ${!isActive ? `
      <label style="display:flex;align-items:center;gap:10px;margin:10px 0;font-size:14px;font-weight:700">
        언어이해
        <select class="input" style="flex:1" onchange="chooseLeetYear(this.value)">
          <option value="">학년도 선택 시 독해 자동 전환</option>
          ${Object.keys(LEET_PASSAGES).sort((a,b)=>parseInt(b)-parseInt(a)).map(y=>`<option value="${y}" ${LIVE_TIMER.examYear===y?'selected':''}>${y}학년도 (${LEET_PASSAGES[y].length}문항)</option>`).join('')}
        </select>
      </label>` : ''}
    <div class="timer-layout">
      <div>
        <div class="timer-face">
          <div class="timer-q-badge">
            <span class="pill ${LIVE_TIMER.subject === '추리논증' ? 'pill-lav' : 'pill-blue'}">${esc(LIVE_TIMER.subject)}</span>
            <span class="pill">${LIVE_TIMER.examYear || eraBadge}</span>
            <span class="tnum">${LIVE_TIMER.currentQ}번 문항 · ${LIVE_TIMER.laps.length + 1}번째</span>
            ${LIVE_TIMER.running && !LIVE_TIMER.paused ? `<span class="wake-badge"><span class="wake-dot"></span>화면유지</span>` : ''}
          </div>

          <div class="analog-clock-wrap">${buildAnalogClockSVG(elapsedSec)}</div>

          <div class="timer-info-strip tnum">
            <div class="timer-info-box">
              <span class="timer-info-lbl">남은 시간 · 권장 ${fmtMMSS(targetPerQ)}</span>
              <span class="timer-info-val" id="tRemainClock" style="color:${remainSec < 0 ? 'var(--rose-text)' : 'var(--text)'}">${remainSec < 0 ? '-' : ''}${fmtHMS(Math.abs(remainSec))}</span>
            </div>
            <div class="timer-info-box lap-box ${lapTone}" id="tLapBox">
              <span class="timer-info-lbl">${needsReading() ? curPassage+"지문 독해" : "현재 문항"}</span>
              <span class="timer-info-val" id="tLapClock">${fmtMMSS(curLapSec)}</span>
            </div>
          </div>

          ${!LIVE_TIMER.running && !LIVE_TIMER.paused ? `
            <button type="button" class="timer-cta start" onclick="timerStart()">타이머 시작</button>
          ` : LIVE_TIMER.paused ? `
            <button type="button" class="timer-cta paused" onclick="timerResume()">이어서 풀기</button>
          ` : `
            <button type="button" class="timer-cta lap" onclick="leetNext()" style="touch-action:manipulation">${needsReading() ? curPassage+'지문 독해 완료 · '+LIVE_TIMER.currentQ+'번 시작' : LIVE_TIMER.currentQ+'번 완료 · '+(LIVE_TIMER.examYear && doneSet.size===LIVE_TIMER.totalQuestions-1 && !doneSet.has(LIVE_TIMER.currentQ) ? '저장' : '다음('+nextQ+'번)으로')}</button>
            ${LIVE_TIMER.examYear ? `<div style="text-align:center;font-size:13px;padding:7px;color:var(--text-sub)">${curPassage ? curPassage+'지문' : '독립 문항'} · 버튼 또는 스페이스바로 기록</div>` : LIVE_TIMER.subject === '언어이해' ? `
              <button type="button" class="btn btn-sm timer-reading-btn" onclick="timerRecordReading()">
                📖 ${curPassage}지문 독해 완료 (독해시간 분리 기록)
              </button>
            ` : ''}
          `}

          <div class="timer-controls">
            <button type="button" class="btn btn-sm" onclick="${LIVE_TIMER.paused ? 'timerResume()' : 'timerPause()'}" ${!isActive ? 'disabled' : ''}>${LIVE_TIMER.paused ? '재개' : '일시정지'}</button>
            <button type="button" class="btn btn-sm btn-soft-gray" onclick="timerSkipQuestion()" ${!LIVE_TIMER.running || LIVE_TIMER.paused ? 'disabled' : ''}>건너뛰기</button>
            <button type="button" class="btn btn-sm btn-soft-gray-strong" onclick="openTimerSaveModal()" ${!isActive && LIVE_TIMER.laps.length === 0 ? 'disabled' : ''}>저장·종료</button>
            <button type="button" class="btn btn-sm btn-soft-rose" onclick="timerResetAsk()" ${!isActive && LIVE_TIMER.laps.length === 0 ? 'disabled' : ''}>${LIVE_TIMER.resetConfirm ? '확인?' : '초기화'}</button>
          </div>
        </div>

        <div class="card" style="margin-top:14px;padding:14px">
          <div class="section-head" style="margin-bottom:6px">
            <span style="font-size:13px;font-weight:700">문항 바로 이동 <span style="font-weight:400;color:var(--text-muted)">(탭하면 현재 문항 기록 후 이동)</span></span>
            <span class="pill tnum">${doneSet.size}/${LIVE_TIMER.totalQuestions}</span>
          </div>
          <div class="q-grid">${qCells.join('')}</div>
        </div>
      </div>

      <div class="card" style="padding:14px">
        <div class="section-head" style="margin-bottom:10px">
          <h3 class="section-title" style="font-size:14.5px">실시간 풀이 기록</h3>
          ${LIVE_TIMER.laps.length > 0 ? `<button type="button" class="btn btn-sm" onclick="timerUndoLap()">직전 취소</button>` : ''}
        </div>
        ${LIVE_TIMER.laps.length === 0 ? `
          <div class="empty-state" style="padding:28px 12px">
            타이머를 시작하고 문항을 풀 때마다<br/>상단 버튼을 누르면 구간 시간이 기록됩니다.<br/>
            <span style="font-size:12px;color:var(--text-muted)">(새로고침해도 자동 복구됩니다)</span>
          </div>
        ` : `
          <div style="max-height:420px;overflow-y:auto">
            <table class="lap-table tnum">
              <thead><tr><th>순서</th><th>번호</th><th>소요시간</th><th>누적시간</th></tr></thead>
              <tbody>
                ${[...LIVE_TIMER.laps].reverse().map(l => `
                  <tr>
                    <td><strong>${String(l.order).padStart(2, '0')}</strong></td>
                    <td>${l.reading ? `<span class="pill pill-sage">${l.passageNum || Math.ceil(l.qNum / 3)}지문 독해</span>` : `<span class="pill ${l.skipped ? '' : 'pill-blue'}">${String(l.qNum).padStart(2, '0')}번${l.skipped ? ' 보류' : ''}</span>`}</td>
                    <td style="${!l.reading && l.durSec > targetPerQ * 1.3 ? 'color:var(--rose-text);font-weight:700' : ''}">${fmtMMSS(l.durSec)}</td>
                    <td style="color:var(--text-sub)">${fmtMMSS(l.cumSec)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    </div>
  `;
}

function viewTimerHistory() {
  const timers = STATE.data.timers || [];
  if (!timers.length) {
    return `<div class="card empty-state">저장된 모의고사 타이머 기록이 없습니다.<br/>실전 타이머에서 풀이 후 [저장·종료]를 눌러 기록을 남겨보세요.</div>`;
  }
  const cur = timers.find(t => t.id === STATE.selectedTimerId) || timers[0];
  STATE.selectedTimerId = cur.id;
  let laps = [];
  try { laps = JSON.parse(cur.lapsJson || '[]'); } catch (e) {}

  const attempts = laps.filter(l => !l.reading);
  const avgSec = attempts.length ? Math.round(attempts.reduce((sum,l)=>sum+l.durSec,0) / new Set(attempts.map(l=>l.qNum)).size) : 0;
  const targetPerQ = Math.round((cur.limitMinutes * 60) / Math.max(1, cur.totalQuestions));
  const slowest = [...laps].filter(x => !x.reading).sort((a, b) => b.durSec - a.durSec).slice(0, 3);

  let sorted = [...laps];
  if (STATE.timerSort === 'qnum') sorted.sort((a, b) => a.qNum - b.qNum || a.order - b.order);
  else if (STATE.timerSort === 'desc') sorted.sort((a, b) => b.durSec - a.durSec);
  else sorted.sort((a, b) => a.order - b.order);

  return `
    <div class="chip-row">
      ${timers.map(t => `
        <button type="button" class="chip ${t.id === cur.id ? 'active' : ''}" onclick="STATE.selectedTimerId='${t.id}';renderAll()">
          ${esc(t.examName)} · ${esc(t.subject)}
        </button>
      `).join('')}
    </div>

    <div class="grid-4" style="margin-bottom:14px">
      <div class="card-soft">
        <div class="stat-label">총 소요 / 제한</div>
        <div class="timer-metric-val tnum">${fmtHMS(cur.elapsedSec)}</div>
        <div class="timer-metric-sub tnum">제한 ${cur.limitMinutes}분</div>
      </div>
      <div class="card-soft">
        <div class="stat-label">문항당 평균</div>
        <div class="timer-metric-val tnum" style="color:${avgSec > targetPerQ ? 'var(--apricot-text)' : 'var(--blue-text)'}">${fmtMMSS(avgSec)}</div>
        <div class="timer-metric-sub tnum">권장 ${fmtMMSS(targetPerQ)}</div>
      </div>
      <div class="card-soft">
        <div class="stat-label">최장 소요 TOP 3</div>
        <div class="timer-top3 tnum">
          ${slowest.length ? slowest.map(s => `<span>${s.qNum}번 (${fmtMMSS(s.durSec)})</span>`).join('') : '<span style="color:var(--text-muted)">-</span>'}
        </div>
      </div>
      <div class="card-soft">
        <div class="stat-label tnum">${esc((cur.createdAt || '').slice(0, 10))}</div>
        <div style="display:flex;gap:6px;margin-top:8px">
          <button type="button" class="btn btn-sm" style="flex:1" onclick="openTimerMemoModal('${cur.id}')">메모</button>
          <button type="button" class="btn btn-sm btn-soft-rose" style="flex:1" onclick="deleteTimerRecord('${cur.id}')">삭제</button>
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom:14px">
      <div class="timer-hist-head">
        <h3 class="section-title" style="font-size:14px">구간별 풀이 시간 & 누적 시간</h3>
        <div style="display:flex;align-items:center;gap:10px;font-size:11.5px;color:var(--text-sub)">
          <span style="display:inline-flex;align-items:center;gap:4px"><span style="width:9px;height:9px;border-radius:3px;background:var(--blue-solid)"></span>구간 시간</span>
          <span style="display:inline-flex;align-items:center;gap:4px"><span style="width:11px;height:2.5px;background:var(--rose-solid)"></span>누적 시간</span>
        </div>
      </div>
      <div class="chart-scroll">${buildComboChartSVG(laps, targetPerQ)}</div>
      ${cur.memo ? `<div style="margin-top:10px;padding:9px 11px;background:var(--surface);border-radius:10px;font-size:12.5px;color:var(--text-sub);white-space:pre-wrap">📝 ${esc(cur.memo)}</div>` : ''}
    </div>

    <div class="card" style="padding:14px">
      <div class="timer-hist-head">
        <div>
          <h3 class="section-title" style="font-size:14px">문제 목록</h3>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px">결과 버튼을 탭하여 ○ / △ / ✕ 표시 · 엑셀에 바로 붙여넣기 가능</div>
        </div>
        <div class="timer-sort-row">
          <button type="button" class="btn btn-sm" onclick="copyTimerForExcel('${cur.id}','qnum')">번호순 시간 복사</button>
          ${cur.subject === '언어이해' ? `<button type="button" class="btn btn-sm" style="background:var(--sage-bg);color:var(--sage-text);border-color:#c6dfce" onclick="copyTimerForExcel('${cur.id}','set3')">${laps[0]?.examYear ? "분석용 3열 복사" : "독해+세트시간 복사"}</button>` : ''}
          <button type="button" class="chip ${STATE.timerSort === 'order' ? 'active' : ''}" onclick="STATE.timerSort='order';renderAll()">풀이 순</button>
          <button type="button" class="chip ${STATE.timerSort === 'qnum' ? 'active' : ''}" onclick="STATE.timerSort='qnum';renderAll()">번호 순</button>
          <button type="button" class="chip ${STATE.timerSort === 'desc' ? 'active' : ''}" onclick="STATE.timerSort='desc';renderAll()">시간 긴 순</button>
        </div>
      </div>
      <table class="lap-table tnum">
        <thead><tr><th>순서</th><th>번호</th><th>소요시간</th><th>누적시간</th><th>결과</th></tr></thead>
        <tbody>
          ${sorted.map(l => {
            const tagCls = l.tag === '○' ? 'o' : l.tag === '△' ? 't' : l.tag === '✕' ? 'x' : '';
            return `
              <tr>
                <td><strong>${String(l.order).padStart(2, '0')}</strong></td>
                <td>${l.reading ? `<span class="pill pill-sage">${l.passageNum || Math.ceil(l.qNum / 3)}지문 독해</span>` : `${String(l.qNum).padStart(2, '0')}번${l.skipped ? ' <span class="pill">보류</span>' : ''}`}</td>
                <td style="${!l.reading && l.durSec > targetPerQ * 1.35 ? 'color:var(--rose-text);font-weight:700' : ''}">${fmtMMSS(l.durSec)}</td>
                <td style="color:var(--text-sub)">${fmtMMSS(l.cumSec)}</td>
                <td>${l.reading ? '<span style="color:var(--text-muted)">-</span>' : `<button type="button" class="tag-btn ${tagCls}" onclick="cycleLapTag('${cur.id}',${l.order})">${l.tag || '·'}</button>`}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function buildComboChartSVG(laps, targetPerQ) {
  if (!laps.length) return '<div class="empty-state">기록된 문항이 없습니다.</div>';
  const ordered = [...laps].sort((a, b) => a.order - b.order);
  const colW = 34;
  const padL = 46, padR = 46, padT = 18, padB = 42;
  const plotW = Math.max(300, ordered.length * colW);
  const W = padL + plotW + padR;
  const H = 228;
  const plotH = H - padT - padB;
  const maxDur = Math.max(targetPerQ * 1.2, ...ordered.map(x => x.durSec), 60);
  const maxCum = Math.max(...ordered.map(x => x.cumSec), 60);

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const y = padT + (plotH * i) / 4;
    const val = Math.round(maxDur * (1 - i / 4));
    const cVal = Math.round(maxCum * (1 - i / 4));
    grid += `<line x1="${padL}" y1="${y}" x2="${padL + plotW}" y2="${y}" stroke="#ECEEF2" stroke-dasharray="3,3"/>`;
    grid += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#9AA1AD">${fmtMMSS(val)}</text>`;
    grid += `<text x="${padL + plotW + 6}" y="${y + 4}" text-anchor="start" font-size="10.5" fill="#946562">${fmtMMSS(cVal)}</text>`;
  }
  const ty = padT + plotH * (1 - targetPerQ / maxDur);
  grid += `<line x1="${padL}" y1="${ty}" x2="${padL + plotW}" y2="${ty}" stroke="#C9B59F" stroke-width="1.2" stroke-dasharray="4,4"/>`;

  let bars = '', pts = [], dots = '', labels = '';
  const step = ordered.length > 20 ? 2 : 1;
  ordered.forEach((l, idx) => {
    const cx = padL + idx * colW + colW / 2;
    const bh = (l.durSec / maxDur) * plotH;
    const by = padT + plotH - bh;
    const isOver = !l.reading && l.durSec > targetPerQ * 1.35;
    const barFill = l.reading ? '#B8D4C2' : (l.skipped ? '#E8D5C0' : (isOver ? '#E2C0BB' : '#CFD4E4'));
    const tipLabel = l.reading ? `${l.passageNum || Math.ceil(l.qNum / 3)}지문 독해` : `${l.qNum}번${l.skipped ? ' 보류' : ''}`;
    bars += `<rect x="${cx - 9}" y="${by}" width="18" height="${Math.max(2, bh)}" rx="5" fill="${barFill}"><title>${l.order}번째 (${tipLabel}): ${fmtMMSS(l.durSec)}</title></rect>`;
    const cy = padT + plotH - (l.cumSec / maxCum) * plotH;
    pts.push(cx.toFixed(1) + ',' + cy.toFixed(1));
    dots += `<circle cx="${cx}" cy="${cy}" r="3" fill="#FFF" stroke="#C69D98" stroke-width="2"><title>누적 ${fmtMMSS(l.cumSec)}</title></circle>`;
    if (idx % step === 0 || idx === ordered.length - 1) {
      labels += `<text x="${cx}" y="${padT + plotH + 16}" text-anchor="middle" font-size="10.5" fill="#656C78">${l.qNum}번</text>`;
      labels += `<text x="${cx}" y="${padT + plotH + 30}" text-anchor="middle" font-size="9.5" fill="#9AA1AD">(${l.order})</text>`;
    }
  });

  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;font-family:inherit">${grid}${bars}<polyline fill="none" stroke="#C69D98" stroke-width="2.2" stroke-linejoin="round" points="${pts.join(' ')}"/>${dots}${labels}</svg>`;
}

function getExamClockConfig() {
  let startMin = 540;
  if (LIVE_TIMER.subject === '추리논증') startMin = 645;
  else if (LIVE_TIMER.subject !== '언어이해' && Number(LIVE_TIMER.customStartMin) >= 0) startMin = Number(LIVE_TIMER.customStartMin);
  const endMin = startMin + (Number(LIVE_TIMER.limitMinutes) || 0);
  const fmtHM = (t) => {
    const m = ((Math.floor(t) % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };
  return { startMin, endMin, label: fmtHM(startMin) + '–' + fmtHM(endMin) };
}

function getAnalogAngles(elapsedSec) {
  const cfg = getExamClockConfig();
  const totalSec = cfg.startMin * 60 + Math.max(0, elapsedSec);
  return { hDeg: ((totalSec / 3600) % 12) * 30, mDeg: ((totalSec % 3600) / 60) * 6, sDeg: (totalSec % 60) * 6, cfg };
}

function buildAnalogClockSVG(elapsedSec) {
  const { hDeg, mDeg, sDeg, cfg } = getAnalogAngles(elapsedSec);
  let ticks = '', nums = '';
  for (let i = 0; i < 60; i++) {
    const isMajor = i % 5 === 0;
    ticks += `<line x1="100" y1="${isMajor ? 12 : 13}" x2="100" y2="${isMajor ? 21 : 18}" stroke="${isMajor ? '#2A2E37' : '#C4CAD4'}" stroke-width="${isMajor ? 2.1 : 1.1}" stroke-linecap="round" transform="rotate(${i * 6} 100 100)"/>`;
  }
  for (let h = 1; h <= 12; h++) {
    const rad = (h * 30 - 90) * Math.PI / 180;
    nums += `<text x="${(100 + 67 * Math.cos(rad)).toFixed(2)}" y="${(100 + 67 * Math.sin(rad)).toFixed(2)}" dy="0.36em" text-anchor="middle" font-size="14" font-weight="600" fill="#2A2E37">${h}</text>`;
  }
  const endRad = ((cfg.endMin % 60) * 6 - 90) * Math.PI / 180;
  const ex = (100 + 89.5 * Math.cos(endRad)).toFixed(2);
  const ey = (100 + 89.5 * Math.sin(endRad)).toFixed(2);
  return `
    <svg class="analog-clock-svg" viewBox="0 0 200 200" aria-label="실제 리트 시험 시간 기준 아날로그 시계">
      <circle cx="100" cy="100" r="95" fill="#FFFFFF" stroke="#DFE3EA" stroke-width="2.2"/>
      <circle cx="100" cy="100" r="91" fill="none" stroke="#F1F3F7" stroke-width="1"/>
      ${ticks}${nums}
      <circle cx="${ex}" cy="${ey}" r="3.4" fill="#C87A75"><title>시험 종료 시각 (${cfg.label.split('–')[1]})</title></circle>
      <text x="100" y="135" text-anchor="middle" font-size="10.5" font-weight="600" fill="#8C93A0" class="tnum">${cfg.label}</text>
      <line id="tAnalogHour" x1="100" y1="108" x2="100" y2="54" stroke="#181A1F" stroke-width="4.4" stroke-linecap="round" transform="rotate(${hDeg.toFixed(2)} 100 100)"/>
      <line id="tAnalogMin" x1="100" y1="110" x2="100" y2="33" stroke="#181A1F" stroke-width="2.9" stroke-linecap="round" transform="rotate(${mDeg.toFixed(2)} 100 100)"/>
      <line id="tAnalogSec" x1="100" y1="116" x2="100" y2="25" stroke="#C87A75" stroke-width="1.5" stroke-linecap="round" transform="rotate(${sDeg.toFixed(2)} 100 100)"/>
      <circle cx="100" cy="100" r="4.4" fill="#181A1F"/><circle cx="100" cy="100" r="1.8" fill="#C87A75"/>
    </svg>
  `;
}

function updateAnalogClockHands(elapsedSec) {
  const hEl = document.getElementById('tAnalogHour');
  const mEl = document.getElementById('tAnalogMin');
  const sEl = document.getElementById('tAnalogSec');
  if (!hEl || !mEl || !sEl) return;
  const { hDeg, mDeg, sDeg } = getAnalogAngles(elapsedSec);
  hEl.setAttribute('transform', 'rotate(' + hDeg.toFixed(2) + ' 100 100)');
  mEl.setAttribute('transform', 'rotate(' + mDeg.toFixed(2) + ' 100 100)');
  sEl.setAttribute('transform', 'rotate(' + sDeg.toFixed(2) + ' 100 100)');
}

function startNoSleepVideoFallback() {
  try {
    if (!noSleepVideo) {
      const canvas = document.createElement('canvas');
      canvas.width = 2; canvas.height = 2;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 2, 2);
      if (typeof canvas.captureStream !== 'function') return false;
      const vid = document.createElement('video');
      vid.setAttribute('playsinline', ''); vid.setAttribute('muted', '');
      vid.muted = true; vid.loop = true;
      vid.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;bottom:0;right:0;';
      vid.srcObject = canvas.captureStream(1);
      document.body.appendChild(vid);
      noSleepVideo = vid; noSleepCanvas = canvas;
    }
    clearInterval(noSleepDrawTimer);
    noSleepDrawTimer = setInterval(() => {
      if (noSleepCanvas) {
        const ctx = noSleepCanvas.getContext('2d');
        ctx.fillStyle = (Date.now() % 2 === 0) ? '#000' : '#010101';
        ctx.fillRect(0, 0, 2, 2);
      }
    }, 15000);
    const p = noSleepVideo.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
    return true;
  } catch (e) { return false; }
}

function stopNoSleepVideoFallback() {
  clearInterval(noSleepDrawTimer);
  noSleepDrawTimer = null;
  if (noSleepVideo) { try { noSleepVideo.pause(); } catch (e) {} }
}

async function acquireWakeLock() {
  if (!LIVE_TIMER.running || LIVE_TIMER.paused) return;
  let nativeOk = false;
  if ('wakeLock' in navigator && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
    try {
      if (wakeLockSentinel) { try { await wakeLockSentinel.release(); } catch (e) {} wakeLockSentinel = null; }
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      nativeOk = true;
      wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
    } catch (e) { nativeOk = false; }
  }
  if (!nativeOk) startNoSleepVideoFallback();
  else stopNoSleepVideoFallback();
}

function releaseWakeLock() {
  if (wakeLockSentinel) { try { wakeLockSentinel.release(); } catch (e) {} wakeLockSentinel = null; }
  stopNoSleepVideoFallback();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && LIVE_TIMER.running && !LIVE_TIMER.paused) acquireWakeLock();
});

function saveLiveTimer() {
  try { localStorage.setItem(TIMER_LIVE_KEY, JSON.stringify(LIVE_TIMER)); } catch (e) {}
}

function restoreLiveTimer() {
  try {
    const raw = localStorage.getItem(TIMER_LIVE_KEY);
    if (!raw) return;
    Object.assign(LIVE_TIMER, JSON.parse(raw));
    if (LIVE_TIMER.running && !LIVE_TIMER.paused) { startTick(); acquireWakeLock(); }
  } catch (e) {}
}

function startTick() {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!LIVE_TIMER.running || LIVE_TIMER.paused) return;
    const elapsedSec = Math.floor(getElapsedMs() / 1000);
    const limitSec = LIVE_TIMER.limitMinutes * 60;
    const remainSec = limitSec - elapsedSec;
    const curLapSec = Math.floor((getElapsedMs() - LIVE_TIMER.lapStartMs) / 1000);
    const targetPerQ = Math.round(limitSec / Math.max(1, LIVE_TIMER.totalQuestions));
    updateAnalogClockHands(elapsedSec);
    const rEl = document.getElementById('tRemainClock');
    const lEl = document.getElementById('tLapClock');
    const lBox = document.getElementById('tLapBox');
    if (rEl) {
      rEl.textContent = (remainSec < 0 ? '-' : '') + fmtHMS(Math.abs(remainSec));
      rEl.style.color = remainSec < 0 ? 'var(--rose-text)' : 'var(--text)';
    }
    if (lEl) lEl.textContent = fmtMMSS(curLapSec);
    if (lBox) lBox.className = 'timer-info-box lap-box' + (curLapSec > targetPerQ * 1.5 ? ' over' : curLapSec > targetPerQ ? ' warn' : '');
    saveLiveTimer();
  }, 250);
}

const LEET_PASSAGES = {"2027": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2026": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2025": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2024": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2023": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2022": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2021": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2020": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2019": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10], "2018": [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 11, 11, 11], "2017": [1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11], "2016": [1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10, 10, 11, 11, 11], "2015": [1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11], "2014": [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 11, 11, 11], "2013": [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 10, 10, 10, 11, 11, 11], "2012": [0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11], "2011": [0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11], "2010": [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11], "2009": [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12], "2009예비": [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12]};
function chooseLeetYear(year) {
  if (LIVE_TIMER.running || LIVE_TIMER.paused) return;
  if (!year) { LIVE_TIMER.examYear = ''; saveLiveTimer(); renderAll(); return; }
  const count = LEET_PASSAGES[year].length;
  applyTimerPreset('언어이해',count, count===40 ? 90 : count===35 ? 80 : 70, count===30?'2019~':'~2018', undefined, year);
}
function needsReading(){
  const t = LIVE_TIMER, p = LEET_PASSAGES[t.examYear]?.[t.currentQ-1];
  return !!p && !t.laps.some(l=>l.reading && l.passageNum===p);
}
function allQuestionsDone(){
  return new Set(LIVE_TIMER.laps.filter(l=>!l.skipped&&!l.reading).map(l=>l.qNum)).size===LIVE_TIMER.totalQuestions;
}
function leetNext(){
  if (!LIVE_TIMER.running || LIVE_TIMER.paused) return;
  if (needsReading()) return timerRecordReading();
  timerRecordLap();
  if (LIVE_TIMER.examYear && allQuestionsDone()) openTimerSaveModal();
}
document.addEventListener('keydown', e=>{
  if (e.code!=='Space'||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
  if (!LIVE_TIMER.examYear || !LIVE_TIMER.running || LIVE_TIMER.paused || STATE.tab!=='timer' || STATE.timerSub!=='live' || !document.querySelector('.timer-cta.lap')) return;
  e.preventDefault();
  if (!e.repeat) leetNext();
});
function getPassageNum(qNum, totalQ) {
  if (LEET_PASSAGES[LIVE_TIMER.examYear]) return LEET_PASSAGES[LIVE_TIMER.examYear][qNum-1];
  const q = Math.max(1, Number(qNum) || 1);
  if (Number(totalQ) === 35) return Math.min(11, Math.ceil(q / 3));
  return Math.ceil(q / 3);
}

function applyTimerPreset(subject, q, mins, era, customStartMin, examYear = "") {
  if (LIVE_TIMER.running || LIVE_TIMER.paused) return;
  LIVE_TIMER.examYear = examYear; LIVE_TIMER.subject = subject;
  LIVE_TIMER.era = era || '2019~';
  LIVE_TIMER.totalQuestions = q;
  LIVE_TIMER.limitMinutes = mins;
  if (typeof customStartMin === 'number') LIVE_TIMER.customStartMin = customStartMin;
  LIVE_TIMER.currentQ = 1; LIVE_TIMER.laps = []; LIVE_TIMER.skipped = []; LIVE_TIMER.resetConfirm = false;
  saveLiveTimer(); renderAll();
}

function timerStart() {
  LIVE_TIMER.running = true; LIVE_TIMER.paused = false; LIVE_TIMER.startEpoch = Date.now();
  LIVE_TIMER.accumulatedMs = 0; LIVE_TIMER.lapStartMs = 0; LIVE_TIMER.laps = []; LIVE_TIMER.skipped = [];
  LIVE_TIMER.currentQ = 1; LIVE_TIMER.resetConfirm = false;
  saveLiveTimer(); startTick(); acquireWakeLock(); renderAll();
}

function timerPause() {
  if (!LIVE_TIMER.running || LIVE_TIMER.paused) return;
  LIVE_TIMER.accumulatedMs = getElapsedMs(); LIVE_TIMER.paused = true;
  clearInterval(timerInterval); releaseWakeLock(); saveLiveTimer(); renderAll();
}

function timerResume() {
  if (!LIVE_TIMER.paused) return;
  LIVE_TIMER.startEpoch = Date.now(); LIVE_TIMER.paused = false;
  saveLiveTimer(); startTick(); acquireWakeLock(); renderAll();
}

function findNextQuestion(fromQ) {
  const done = new Set(LIVE_TIMER.laps.filter(x => !x.skipped && !x.reading).map(x => x.qNum));
  for (let i = fromQ + 1; i <= LIVE_TIMER.totalQuestions; i++) if (!done.has(i)) return i;
  for (let i = 1; i <= LIVE_TIMER.totalQuestions; i++) if (!done.has(i) && i !== fromQ) return i;
  return Math.min(LIVE_TIMER.totalQuestions, fromQ + 1);
}

function timerRecordReading() {
  if (!LIVE_TIMER.running || LIVE_TIMER.paused) return;
  const nowMs = getElapsedMs();
  const durSec = Math.max(1, Math.round((nowMs - LIVE_TIMER.lapStartMs) / 1000));
  const cumSec = Math.max(1, Math.round(nowMs / 1000));
  const qNum = LIVE_TIMER.currentQ;
  const passageNum = getPassageNum(qNum, LIVE_TIMER.totalQuestions);
  LIVE_TIMER.laps.push({ order: LIVE_TIMER.laps.length + 1, qNum, passageNum, durSec, cumSec, tag: '', reading: true });
  LIVE_TIMER.lapStartMs = nowMs; LIVE_TIMER.resetConfirm = false;
  saveLiveTimer(); renderAll();
  showToast(`${passageNum}지문 독해 완료 (${fmtMMSS(durSec)}) · ${qNum}번 풀이를 시작하세요.`);
}

function timerRecordLap(nextTargetQ) {
  if (!LIVE_TIMER.running || LIVE_TIMER.paused) return;
  const nowMs = getElapsedMs();
  const durSec = Math.max(1, Math.round((nowMs - LIVE_TIMER.lapStartMs) / 1000));
  const cumSec = Math.max(1, Math.round(nowMs / 1000));
  const qNum = LIVE_TIMER.currentQ;
  LIVE_TIMER.laps.push({ order: LIVE_TIMER.laps.length + 1, qNum, durSec, cumSec, tag: '' });
  LIVE_TIMER.skipped = LIVE_TIMER.skipped.filter(x => x !== qNum);
  LIVE_TIMER.lapStartMs = nowMs; LIVE_TIMER.currentQ = nextTargetQ || findNextQuestion(qNum); LIVE_TIMER.resetConfirm = false;
  saveLiveTimer(); renderAll();
}

function timerSkipQuestion() {
  if (needsReading()) return showToast('독해를 먼저 완료한 뒤 문항을 보류하세요.');
  if (!LIVE_TIMER.running || LIVE_TIMER.paused) return;
  const nowMs = getElapsedMs();
  const durSec = Math.max(1, Math.round((nowMs - LIVE_TIMER.lapStartMs) / 1000));
  const cumSec = Math.max(1, Math.round(nowMs / 1000));
  const qNum = LIVE_TIMER.currentQ;
  LIVE_TIMER.laps.push({ order: LIVE_TIMER.laps.length + 1, qNum, durSec, cumSec, tag: '', skipped: true });
  if (!LIVE_TIMER.skipped.includes(qNum)) LIVE_TIMER.skipped.push(qNum);
  LIVE_TIMER.lapStartMs = nowMs; LIVE_TIMER.currentQ = findNextQuestion(qNum); LIVE_TIMER.resetConfirm = false;
  saveLiveTimer(); renderAll();
  showToast(`${qNum}번 보류(${fmtMMSS(durSec)}) · 다음으로 이동했습니다.`);
}

function jumpToQuestion(qNum) {
  if (qNum === LIVE_TIMER.currentQ) return;
  if (LIVE_TIMER.running && !LIVE_TIMER.paused && needsReading()) {
    timerRecordReading(); LIVE_TIMER.currentQ=qNum; saveLiveTimer(); renderAll(); showToast(qNum+'번으로 이동했습니다.');
  } else if (LIVE_TIMER.running && !LIVE_TIMER.paused) timerRecordLap(qNum);
  else { LIVE_TIMER.currentQ = qNum; saveLiveTimer(); renderAll(); }
}

function timerUndoLap() {
  if (!LIVE_TIMER.laps.length) return;
  const last = LIVE_TIMER.laps.pop();
  if (last.skipped && !LIVE_TIMER.laps.some(x => x.qNum === last.qNum && x.skipped)) {
    LIVE_TIMER.skipped = LIVE_TIMER.skipped.filter(x => x !== last.qNum);
  }
  LIVE_TIMER.currentQ = last.qNum;
  LIVE_TIMER.lapStartMs = LIVE_TIMER.laps.length ? LIVE_TIMER.laps[LIVE_TIMER.laps.length - 1].cumSec * 1000 : 0;
  saveLiveTimer(); renderAll();
  showToast(`${last.qNum}번 기록을 취소했습니다.`);
}

function timerResetAsk() {
  if (!LIVE_TIMER.resetConfirm) {
    LIVE_TIMER.resetConfirm = true; renderAll();
    setTimeout(() => {
      if (LIVE_TIMER.resetConfirm) { LIVE_TIMER.resetConfirm = false; if (STATE.tab === 'timer' && STATE.timerSub === 'live') renderAll(); }
    }, 3500);
    return;
  }
  clearInterval(timerInterval); releaseWakeLock();
  LIVE_TIMER.running = false; LIVE_TIMER.paused = false; LIVE_TIMER.accumulatedMs = 0;
  LIVE_TIMER.lapStartMs = 0; LIVE_TIMER.currentQ = 1; LIVE_TIMER.laps = []; LIVE_TIMER.skipped = []; LIVE_TIMER.resetConfirm = false;
  localStorage.removeItem(TIMER_LIVE_KEY); renderAll();
  showToast('타이머를 초기화했습니다.');
}

function openTimerCustomModal() {
  const curStart = Number(LIVE_TIMER.customStartMin) || 540;
  openModal(`
    <div class="modal-head"><h3 class="modal-title">타이머 자유 설정</h3><button type="button" class="btn btn-sm" onclick="closeModal()">닫기</button></div>
    <div class="form-group"><label class="form-label">총 문항 수</label><input id="fTQ" type="number" class="input tnum" value="${LIVE_TIMER.totalQuestions}" min="1" max="100"/></div>
    <div class="form-group"><label class="form-label">제한 시간 (분)</label><input id="fTM" type="number" class="input tnum" value="${LIVE_TIMER.limitMinutes}" min="1" max="300"/></div>
    <div class="form-group">
      <label class="form-label">시계 시작 시각</label>
      <select id="fTStart" class="select">
        <option value="540" ${curStart === 540 ? 'selected' : ''}>09:00 (1교시 언어이해 기준)</option>
        <option value="645" ${curStart === 645 ? 'selected' : ''}>10:45 (2교시 추리논증 기준)</option>
      </select>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn btn-primary" onclick="applyTimerPreset('자유설정', Math.max(1, +document.getElementById('fTQ').value||10), Math.max(1, +document.getElementById('fTM').value||30), 'custom', +document.getElementById('fTStart').value||540); closeModal();">적용</button>
    </div>
  `);
}

function openTimerSaveModal() {
  if (LIVE_TIMER.running && !LIVE_TIMER.paused) timerPause();
  openModal(`
    <div class="modal-head"><h3 class="modal-title">타이머 기록 저장</h3><button type="button" class="btn btn-sm" onclick="closeModal()">취소</button></div>
    <div class="form-group"><label class="form-label">회차 / 모의고사 이름</label><input id="fExamName" class="input" value="${LIVE_TIMER.examYear ? LIVE_TIMER.examYear+'학년도 1회독' : 'YY-N회독'}" placeholder="예: 26-1회독, 25-2회독"/></div>
    <div class="form-group"><label class="form-label">복기 메모 (선택)</label><textarea id="fExamMemo" class="textarea" rows="3" placeholder="시간 배분 총평, 어려웠던 지문 번호 등"></textarea></div>
    <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-sub);margin-top:8px">
      <input type="checkbox" id="fIncludeCur" ${allQuestionsDone()?'disabled':'checked'}/> ${allQuestionsDone()?'모든 문항 기록 완료':(needsReading()?'현재 독해':LIVE_TIMER.currentQ+'번 풀이')+' 시간 포함'}
    </label>
    <div class="modal-actions"><button type="button" class="btn btn-primary" onclick="confirmSaveTimer()">저장하고 복기 보기</button></div>
  `);
}

function confirmSaveTimer() {
  const name = document.getElementById('fExamName').value.trim() || 'YY-N회독';
  const memo = document.getElementById('fExamMemo').value.trim();
  const incCur = document.getElementById('fIncludeCur').checked;
  const nowMs = getElapsedMs();
  const laps = [...LIVE_TIMER.laps];
  if (incCur && nowMs - LIVE_TIMER.lapStartMs >= 1000) {
    laps.push({ order: laps.length + 1, ...(needsReading()?{reading:true,passageNum:getPassageNum(LIVE_TIMER.currentQ,LIVE_TIMER.totalQuestions)}:{}), qNum: LIVE_TIMER.currentQ, durSec: Math.max(1, Math.round((nowMs - LIVE_TIMER.lapStartMs) / 1000)), cumSec: Math.max(1, Math.round(nowMs / 1000)), tag: '' });
  }
  const rec = {
    id: uid('tm'),
    createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    subject: LIVE_TIMER.subject,
    examName: name,
    totalQuestions: LIVE_TIMER.totalQuestions,
    limitMinutes: LIVE_TIMER.limitMinutes,
    elapsedSec: Math.round(nowMs / 1000),
    lapsJson: JSON.stringify(LIVE_TIMER.examYear ? laps.map(l=>({...l,examYear:LIVE_TIMER.examYear})) : laps),
    memo
  };
  STATE.data.timers.unshift(rec);
  STATE.selectedTimerId = rec.id;
  markHubDirty();

  clearInterval(timerInterval); releaseWakeLock();
  LIVE_TIMER.running = false; LIVE_TIMER.paused = false; LIVE_TIMER.accumulatedMs = 0;
  LIVE_TIMER.lapStartMs = 0; LIVE_TIMER.currentQ = 1; LIVE_TIMER.laps = []; LIVE_TIMER.skipped = [];
  localStorage.removeItem(TIMER_LIVE_KEY);

  closeModal(); STATE.timerSub = 'history'; renderAll();
  showToast('타이머 기록이 저장되었습니다.');
}

function openTimerMemoModal(id) {
  const rec = STATE.data.timers.find(t => t.id === id);
  if (!rec) return;
  openModal(`
    <div class="modal-head"><h3 class="modal-title">복기 메모 수정</h3><button type="button" class="btn btn-sm" onclick="closeModal()">닫기</button></div>
    <div class="form-group"><label class="form-label">회차명</label><input id="fTMName" class="input" value="${esc(rec.examName)}"/></div>
    <div class="form-group"><label class="form-label">메모</label><textarea id="fTMMemo" class="textarea" rows="4">${esc(rec.memo)}</textarea></div>
    <div class="modal-actions"><button type="button" class="btn btn-primary" onclick="saveTimerMemo('${id}')">저장</button></div>
  `);
}

function saveTimerMemo(id) {
  const rec = STATE.data.timers.find(t => t.id === id);
  if (!rec) return;
  rec.examName = document.getElementById('fTMName').value.trim() || rec.examName;
  rec.memo = document.getElementById('fTMMemo').value.trim();
  markHubDirty(); closeModal(); renderAll();
}

function cycleLapTag(timerId, order) {
  const rec = STATE.data.timers.find(t => t.id === timerId);
  if (!rec) return;
  const laps = JSON.parse(rec.lapsJson || '[]');
  const target = laps.find(l => l.order === order);
  if (!target) return;
  const seq = ['', '○', '△', '✕'];
  target.tag = seq[(seq.indexOf(target.tag || '') + 1) % seq.length];
  rec.lapsJson = JSON.stringify(laps);
  markHubDirty(); renderAll();
}

function copyTimerForExcel(timerId, mode) {
  const rec = STATE.data.timers.find(t => t.id === timerId);
  if (!rec) return;
  let laps = [];
  try { laps = JSON.parse(rec.lapsJson || '[]'); } catch (e) {}
  const totalQ = Math.max(1, Number(rec.totalQuestions) || 0);
  const byQ = {}, readByP = {};
  laps.forEach(l => {
    const dur = Number(l.durSec) || 0;
    if (l.reading) {
      const p = Number(l.passageNum) || Math.ceil((Number(l.qNum) || 1) / 3);
      readByP[p] = (readByP[p] || 0) + dur;
    } else {
      const q = Number(l.qNum);
      if (q) byQ[q] = (byQ[q] || 0) + dur;
    }
  });
  let lines = [], label = '';
  const map = LEET_PASSAGES[laps[0]?.examYear];
  if (mode === 'set3' && map && map.length === totalQ) {
    lines = map.map((p,i)=>{
      const first = p && map.indexOf(p)===i;
      const reading = first ? (readByP[p]||'') : '';
      const group = first ? map.flatMap((v,j)=>v===p?[byQ[j+1]]:[]) : [];
      const total = reading && group.every(v=>v!==undefined) ? group.reduce((sum,v)=>sum+v,reading) : '';
      return [byQ[i+1]??'',reading,total].join('\t');
    });
    label = laps[0].examYear+'학년도 1번 행 · 1회 E열 / 2회 H열 / 3회 K열 / 4회 N열';
  } else if (mode === 'set3') {
    const numSets = totalQ === 35 ? 11 : Math.ceil(totalQ / 3);
    for (let s = 0; s < numSets; s++) {
      const pno = s + 1;
      const rSec = readByP[pno] || 0;
      let qSec = 0, hasAny = rSec > 0;
      const qEnd = (totalQ === 35 && pno === 11) ? 35 : Math.min(totalQ, s * 3 + 3);
      for (let q = s * 3 + 1; q <= qEnd; q++) if (byQ[q] !== undefined) { qSec += byQ[q]; hasAny = true; }
      lines.push((rSec > 0 ? String(rSec) : '') + '\t' + (hasAny ? String(rSec + qSec) : ''));
    }
    label = `${numSets}개 지문 [독해+세트총시간] 복사 완료`;
  } else {
    for (let q = 1; q <= totalQ; q++) lines.push(byQ[q] !== undefined ? String(byQ[q]) : '');
    label = `1~${totalQ}번 소요시간(초) 복사 완료`;
  }
  const text = lines.join('\n');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => showToast('복사 실패'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showToast(label); } catch (e) { showToast('복사 실패'); }
    document.body.removeChild(ta);
  }
}

function deleteTimerRecord(id) {
  if (!confirm('이 타이머 기록을 삭제할까요?')) return;
  STATE.data.timers = STATE.data.timers.filter(t => t.id !== id);
  STATE.selectedTimerId = STATE.data.timers[0] ? STATE.data.timers[0].id : null;
  markHubDirty(); renderAll();
  showToast('타이머 기록을 삭제했습니다.');
}

