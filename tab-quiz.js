/* =========================================================================
   Tab 4: 퀴즈 (LEET 어휘 + 패러프레이징 · AI 출제 삭제, 오답 우선순위 수정, 단축키 지원)
   ========================================================================= */
function getLexQueue() {
  const all = Array.isArray(STATE.data.lexicon) ? STATE.data.lexicon : [];
  let list = all;
  if (STATE.lexFilter === 'weak') list = all.filter(x => x.status === '오답' || x.status === '애매');
  else if (STATE.lexFilter !== 'all') list = all.filter(x => x.status === STATE.lexFilter);

  // Fixed priority bug: use nullish coalescing (??) so '오답' (0) sorts FIRST
  const priority = { '오답': 0, '애매': 1, '미분류': 2, '숙지': 3 };
  return list.slice().sort((a, b) => (priority[a.status] ?? 2) - (priority[b.status] ?? 2));
}

function getParaQueue() {
  const all = Array.isArray(STATE.data.paraphrasing) ? STATE.data.paraphrasing : [];
  if (STATE.paraTypeFilter === 'ALL') return all;
  return all.filter(x => x.mainType === STATE.paraTypeFilter);
}

function shuffleArr(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function prepareLexQuestion(item) {
  STATE.lexRevealed = false;
  STATE.lexAnswered = false;
  STATE.lexPicked = null;
  if (!item) { STATE.lexChoices = []; return; }
  const pool = STATE.data.lexicon.filter(x => x.term !== item.term);
  const distractors = shuffleArr(pool).slice(0, 3).map(x => x.koreanTerm || x.term);
  STATE.lexChoices = shuffleArr([item.koreanTerm || item.term, ...distractors]);
}

function prepareParaQuestion(item) {
  STATE.paraAnswered = false;
  STATE.paraPicked = null;
  if (!item) { STATE.paraChoices = []; return; }
  STATE.paraOxIsTrue = item.wrongChoice ? (Math.random() < 0.5) : true;
  const refTypes = (STATE.data.refTable || []).map(r => r.type).filter(Boolean);
  const poolTypes = Array.from(new Set([...refTypes, ...STATE.data.paraphrasing.map(p => p.mainType)])).filter(t => t && t !== item.mainType);
  STATE.paraChoices = shuffleArr([item.mainType, ...shuffleArr(poolTypes).slice(0, 3)]);
}

function setQuizSub(sub) {
  STATE.quizSub = sub;
  if (sub === 'lexicon') {
    const q = getLexQueue();
    STATE.lexIdx = Math.min(STATE.lexIdx, Math.max(0, q.length - 1));
    prepareLexQuestion(q[STATE.lexIdx]);
  } else {
    const q = getParaQueue();
    STATE.paraIdx = Math.min(STATE.paraIdx, Math.max(0, q.length - 1));
    prepareParaQuestion(q[STATE.paraIdx]);
  }
  renderAll();
}

function setLexFilter(f) {
  STATE.lexFilter = f;
  STATE.lexIdx = 0;
  prepareLexQuestion(getLexQueue()[0]);
  renderAll();
}

function setLexMode(m) {
  STATE.lexMode = m;
  prepareLexQuestion(getLexQueue()[STATE.lexIdx]);
  renderAll();
}

function moveLex(delta) {
  const q = getLexQueue();
  if (!q.length) return;
  STATE.lexIdx = (STATE.lexIdx + delta + q.length) % q.length;
  prepareLexQuestion(q[STATE.lexIdx]);
  renderAll();
}

function pickLexChoice(idx) {
  if (STATE.lexAnswered) return;
  STATE.lexAnswered = true;
  STATE.lexPicked = idx;
  renderAll();
}

async function rateLexStatus(status) {
  const q = getLexQueue();
  const item = q[STATE.lexIdx];
  if (!item) return;
  const prevStatus = item.status;
  item.status = status;
  saveLocalData();
  renderAll();
  showToast(`'${item.koreanTerm || item.term}' → ${status}`);

  if (!STATE.cfg.hubGasUrl) return;
  try {
    await callGasPost(STATE.cfg.hubGasUrl, {
      token: STATE.cfg.hubGasToken || '',
      fn: 'updateLexiconStatus',
      rowIndex: item.rowIndex,
      status: status,
      expectedTerm: item.term
    });
  } catch (err) {
    item.status = prevStatus;
    saveLocalData();
    renderAll();
    showToast('시트 상태 저장 실패: ' + err.message);
  }
}

function setParaMode(m) {
  STATE.paraMode = m;
  prepareParaQuestion(getParaQueue()[STATE.paraIdx]);
  renderAll();
}

function setParaTypeFilter(t) {
  STATE.paraTypeFilter = t;
  STATE.paraIdx = 0;
  prepareParaQuestion(getParaQueue()[0]);
  renderAll();
}

function movePara(delta) {
  const q = getParaQueue();
  if (!q.length) return;
  STATE.paraIdx = (STATE.paraIdx + delta + q.length) % q.length;
  prepareParaQuestion(q[STATE.paraIdx]);
  renderAll();
}

function pickParaOx(val) {
  if (STATE.paraAnswered) return;
  STATE.paraAnswered = true;
  STATE.paraPicked = val;
  renderAll();
}

function pickParaType(idx) {
  if (STATE.paraAnswered) return;
  STATE.paraAnswered = true;
  STATE.paraPicked = idx;
  renderAll();
}

function highlightTermInExample(example, term) {
  if (!example) return '';
  const safeEx = esc(example);
  if (!term) return safeEx;
  const safeTerm = esc(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safeEx.replace(new RegExp(safeTerm, 'g'), `<span class="quiz-highlight">${esc(term)}</span>`);
}

function blankTermInExample(example, term) {
  if (!example) return '(예문 없음)';
  if (!term) return esc(example);
  const safeTerm = esc(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return esc(example).replace(new RegExp(safeTerm, 'g'), '<strong>[ ______ ]</strong>');
}

function renderQuizTab() {
  const lexAll = STATE.data.lexicon || [];
  const okCnt = lexAll.filter(x => x.status === '숙지').length;
  const midCnt = lexAll.filter(x => x.status === '애매').length;
  const badCnt = lexAll.filter(x => x.status === '오답').length;
  const pct = lexAll.length ? Math.round((okCnt / lexAll.length) * 100) : 0;

  const demoBanner = STATE.isDemoQuiz
    ? `<div class="st-err-banner" style="margin-bottom:12px"><span>데모 어휘·패러프레이징 표시 중 · 설정에서 Study Hub 통합 GAS URL을 연결하면 내 시트 데이터로 학습합니다.</span><button type="button" class="btn btn-sm" onclick="openSettingsModal()">시트 연결</button></div>`
    : '';

  const summaryBar = `
    <div class="quiz-inline-stats tnum">
      <div>
        <span>암기율 <strong>${pct}%</strong></span>
        <span class="quiz-inline-sep">|</span>
        <span>어휘 <strong>${lexAll.length}</strong> (숙지 ${okCnt})</span>
        <span class="quiz-inline-sep">|</span>
        <span>취약 <strong style="color:var(--rose-text)">${badCnt + midCnt}</strong> (${badCnt}/${midCnt})</span>
        <span class="quiz-inline-sep">|</span>
        <span>PP <strong>${(STATE.data.paraphrasing || []).length}</strong>건</span>
      </div>
    </div>
  `;

  const types = Array.from(new Set((STATE.data.paraphrasing || []).map(x => x.mainType).filter(Boolean)));
  const dropdownsHtml = STATE.quizSub === 'lexicon' ? `
    <div class="quiz-dropdowns">
      <select class="quiz-select" aria-label="어휘 필터" onchange="setLexFilter(this.value)">
        <option value="weak" ${STATE.lexFilter === 'weak' ? 'selected' : ''}>필터: 오답+애매</option>
        <option value="all" ${STATE.lexFilter === 'all' ? 'selected' : ''}>필터: 전체</option>
        <option value="오답" ${STATE.lexFilter === '오답' ? 'selected' : ''}>필터: 오답</option>
        <option value="애매" ${STATE.lexFilter === '애매' ? 'selected' : ''}>필터: 애매</option>
        <option value="숙지" ${STATE.lexFilter === '숙지' ? 'selected' : ''}>필터: 숙지</option>
      </select>
      <select class="quiz-select" aria-label="풀이 방식" onchange="setLexMode(this.value)">
        <option value="flash" ${STATE.lexMode === 'flash' ? 'selected' : ''}>모드: 플래시카드</option>
        <option value="mc" ${STATE.lexMode === 'mc' ? 'selected' : ''}>모드: 4지선다</option>
        <option value="blank" ${STATE.lexMode === 'blank' ? 'selected' : ''}>모드: 예문 빈칸</option>
      </select>
    </div>
  ` : `
    <div class="quiz-dropdowns">
      <select class="quiz-select" aria-label="PP 모드" onchange="setParaMode(this.value)">
        <option value="ox" ${STATE.paraMode === 'ox' ? 'selected' : ''}>모드: 선지 정오(OX)</option>
        <option value="type" ${STATE.paraMode === 'type' ? 'selected' : ''}>모드: 유형 분류</option>
        <option value="ref" ${STATE.paraMode === 'ref' ? 'selected' : ''}>모드: 7대 기준표</option>
      </select>
      ${STATE.paraMode !== 'ref' && types.length > 1 ? `
        <select class="quiz-select" aria-label="PP 유형 필터" onchange="setParaTypeFilter(this.value)">
          <option value="ALL" ${STATE.paraTypeFilter === 'ALL' ? 'selected' : ''}>유형: 전체</option>
          ${types.map(t => `<option value="${esc(t)}" ${STATE.paraTypeFilter === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        </select>
      ` : ''}
    </div>
  `;

  const toolbar = `
    <div class="quiz-toolbar">
      <div class="segment">
        <button type="button" class="seg-btn ${STATE.quizSub === 'lexicon' ? 'active' : ''}" onclick="setQuizSub('lexicon')">어휘</button>
        <button type="button" class="seg-btn ${STATE.quizSub === 'para' ? 'active' : ''}" onclick="setQuizSub('para')">PP</button>
      </div>
      ${dropdownsHtml}
    </div>
  `;

  return demoBanner + summaryBar + toolbar + (STATE.quizSub === 'lexicon' ? renderLexiconSection() : renderParaSection());
}

function renderLexiconSection() {
  const q = getLexQueue();
  if (STATE.lexIdx >= q.length) STATE.lexIdx = 0;
  const item = q[STATE.lexIdx];
  if (item && !STATE.lexChoices.length) prepareLexQuestion(item);

  if (!item) {
    return `<div class="empty-state">선택한 필터에 해당하는 어휘가 없습니다.</div>`;
  }

  const targetName = item.koreanTerm || item.term;
  let bodyHtml = '';

  if (STATE.lexMode === 'flash') {
    bodyHtml = `
      <div class="quiz-term-main">${esc(targetName)}</div>
      ${item.hanja ? `<div class="quiz-term-hanja">(${esc(item.hanja)})</div>` : '<div style="height:12px"></div>'}
      ${!STATE.lexRevealed ? `
        <button type="button" class="btn btn-primary" style="width:100%;padding:12px" onclick="STATE.lexRevealed=true;renderAll()">뜻 · 예문 확인 (Space)</button>
      ` : `
        <div class="quiz-reveal-box">
          <div style="font-weight:700;margin-bottom:6px">${esc(item.definition)}</div>
          ${item.antonyms ? `<div style="font-size:12.5px;color:var(--rose-text);margin-bottom:6px">↔ 대립쌍: ${esc(item.antonyms)}</div>` : ''}
          ${item.example ? `<div style="font-size:13px;color:var(--text-sub);border-top:1px solid var(--border);padding-top:8px;margin-top:8px">${highlightTermInExample(item.example, targetName)}</div>` : ''}
        </div>
      `}
    `;
  } else {
    const promptTitle = STATE.lexMode === 'mc' ? '정의에 맞는 어휘를 고르세요' : '빈칸에 들어갈 어휘를 고르세요';
    const promptBody = STATE.lexMode === 'mc'
      ? `<div>${esc(item.definition)}</div>${item.antonyms ? `<div style="font-size:12.5px;color:var(--rose-text);margin-top:6px">↔ 대립쌍: ${esc(item.antonyms)}</div>` : ''}`
      : `<div>${blankTermInExample(item.example, targetName)}</div>`;

    bodyHtml = `
      <div class="quiz-prompt-box">
        <div class="quiz-prompt-lbl">${promptTitle}</div>
        ${promptBody}
      </div>
      <div class="quiz-choices">
        ${STATE.lexChoices.map((ch, idx) => {
          let cls = '';
          if (STATE.lexAnswered) {
            if (ch === targetName) cls = 'correct';
            else if (STATE.lexPicked === idx) cls = 'wrong';
          }
          return `
            <button type="button" class="quiz-choice ${cls}" onclick="pickLexChoice(${idx})" ${STATE.lexAnswered ? 'disabled' : ''}>
              <span class="quiz-choice-num tnum">${idx + 1}</span>
              <span>${esc(ch)}</span>
            </button>
          `;
        }).join('')}
      </div>
      ${STATE.lexAnswered ? `
        <div class="quiz-reveal-box">
          <div style="font-weight:700">${esc(targetName)} ${item.hanja ? `(${esc(item.hanja)})` : ''}</div>
          <div style="margin-top:4px;color:var(--text-sub)">${esc(item.definition)}</div>
          ${item.example ? `<div style="font-size:12.5px;color:var(--text-sub);margin-top:6px">${highlightTermInExample(item.example, targetName)}</div>` : ''}
        </div>
      ` : ''}
    `;
  }

  return `
    <div class="quiz-card">
      <div class="quiz-card-top tnum">
        <span class="pill ${item.status === '숙지' ? 'pill-sage' : item.status === '오답' ? 'pill-rose' : ''}">${esc(item.status || '미분류')}</span>
        <span>${STATE.lexIdx + 1} / ${q.length}</span>
      </div>
      ${bodyHtml}
      <div class="quiz-rate-bar">
        <button type="button" class="quiz-rate-btn ${item.status === '숙지' ? 'active-ok' : ''}" onclick="rateLexStatus('숙지')">숙지</button>
        <button type="button" class="quiz-rate-btn ${item.status === '애매' ? 'active-mid' : ''}" onclick="rateLexStatus('애매')">애매</button>
        <button type="button" class="quiz-rate-btn ${item.status === '오답' ? 'active-bad' : ''}" onclick="rateLexStatus('오답')">오답</button>
      </div>
      <div class="quiz-nav-foot">
        <button type="button" class="btn btn-sm" onclick="moveLex(-1)">← 이전</button>
        <button type="button" class="btn btn-sm btn-primary" onclick="moveLex(1)">다음 문제 →</button>
      </div>
      <div class="quiz-kbd-hint">PC 단축키: Space(정답 확인) · 1~4(선지 선택) · ← / →(이전·다음)</div>
    </div>
  `;
}

function renderParaSection() {
  if (STATE.paraMode === 'ref') {
    const refs = STATE.data.refTable || [];
    if (!refs.length) return `<div class="empty-state">7대 유형 기준표 데이터가 없습니다.</div>`;
    return `
      <div class="ref-accordion">
        ${refs.map((r, idx) => `
          <div class="ref-item">
            <button type="button" class="ref-head" onclick="STATE.refOpenIdx=STATE.refOpenIdx===${idx}?-1:${idx};renderAll()">
              <span>${esc(r.type)}</span>
              <span class="pill">${esc(r.direction || '')}</span>
            </button>
            ${STATE.refOpenIdx === idx ? `
              <div class="ref-body">
                <div><strong>원리:</strong> ${esc(r.principle)}</div>
                ${r.examples ? `<div><strong>대표 공식:</strong> ${esc(r.examples)}</div>` : ''}
                ${r.caution ? `<div style="color:var(--rose-text)"><strong>주의:</strong> ${esc(r.caution)}</div>` : ''}
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  const q = getParaQueue();
  if (STATE.paraIdx >= q.length) STATE.paraIdx = 0;
  const item = q[STATE.paraIdx];
  if (!item) return `<div class="empty-state">등록된 PP 항목이 없습니다.</div>`;
  if (STATE.paraMode === 'type' && !STATE.paraChoices.length) prepareParaQuestion(item);

  let bodyHtml = '';
  if (STATE.paraMode === 'ox') {
    const shownChoice = STATE.paraOxIsTrue ? item.targetText : item.wrongChoice;
    const oCls = STATE.paraAnswered ? (STATE.paraOxIsTrue ? 'correct' : (STATE.paraPicked === true ? 'wrong' : '')) : '';
    const xCls = STATE.paraAnswered ? (!STATE.paraOxIsTrue ? 'correct' : (STATE.paraPicked === false ? 'wrong' : '')) : '';
    bodyHtml = `
      <div class="quiz-prompt-box">
        <div class="quiz-prompt-lbl">지문 원문</div>
        <div>${esc(item.sourceText)}</div>
      </div>
      <div class="quiz-prompt-box" style="background:var(--bg);border-color:var(--border-strong)">
        <div class="quiz-prompt-lbl">변환 선지 (적절하면 O, 함정이면 X)</div>
        <div style="font-weight:600">${esc(shownChoice)}</div>
      </div>
      <div class="quiz-ox-row">
        <button type="button" class="quiz-ox-btn ${oCls}" onclick="pickParaOx(true)" ${STATE.paraAnswered ? 'disabled' : ''}>O (적절)</button>
        <button type="button" class="quiz-ox-btn ${xCls}" onclick="pickParaOx(false)" ${STATE.paraAnswered ? 'disabled' : ''}>X (오답 함정)</button>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="quiz-prompt-box">
        <div class="quiz-prompt-lbl">지문 원문 → 정답 선지</div>
        <div style="margin-bottom:8px">${esc(item.sourceText)}</div>
        <div style="padding-top:8px;border-top:1px dashed var(--border-strong);font-weight:600">→ ${esc(item.targetText)}</div>
      </div>
      <div class="quiz-choices">
        ${STATE.paraChoices.map((ch, idx) => {
          let cls = '';
          if (STATE.paraAnswered) {
            if (ch === item.mainType) cls = 'correct';
            else if (STATE.paraPicked === idx) cls = 'wrong';
          }
          return `
            <button type="button" class="quiz-choice ${cls}" onclick="pickParaType(${idx})" ${STATE.paraAnswered ? 'disabled' : ''}>
              <span class="quiz-choice-num tnum">${idx + 1}</span>
              <span>${esc(ch)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  return `
    <div class="quiz-card">
      <div class="quiz-card-top tnum">
        <span class="pill">${esc(item.subType || '실전 기출')}</span>
        <span>${STATE.paraIdx + 1} / ${q.length}</span>
      </div>
      ${bodyHtml}
      ${STATE.paraAnswered ? `
        <div class="quiz-reveal-box">
          <div style="font-weight:700;margin-bottom:4px">${esc(item.mainType)} ${item.direction ? `(${esc(item.direction)})` : ''}</div>
          ${item.principle ? `<div><strong>변환 원리:</strong> ${esc(item.principle)}</div>` : ''}
          ${item.trapMemo ? `<div style="color:var(--rose-text);margin-top:4px"><strong>함정 메모:</strong> ${esc(item.trapMemo)}</div>` : ''}
          ${!STATE.paraOxIsTrue && STATE.paraMode === 'ox' ? `<div style="color:var(--sage-text);margin-top:4px"><strong>정답 선지:</strong> ${esc(item.targetText)}</div>` : ''}
        </div>
      ` : ''}
      <div class="quiz-nav-foot">
        <button type="button" class="btn btn-sm" onclick="movePara(-1)">← 이전</button>
        <button type="button" class="btn btn-sm btn-primary" onclick="movePara(1)">다음 문제 →</button>
      </div>
    </div>
  `;
}

/* PC Keyboard Shortcuts for Quiz Tab */
document.addEventListener('keydown', (e) => {
  if (STATE.tab !== 'quiz') return;
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  const modalOpen = !document.getElementById('hubModalBackdrop').classList.contains('hidden');
  if (modalOpen) return;

  if (STATE.quizSub === 'lexicon') {
    if (e.code === 'Space' && STATE.lexMode === 'flash' && !STATE.lexRevealed) {
      e.preventDefault();
      STATE.lexRevealed = true;
      renderAll();
    } else if (e.key >= '1' && e.key <= '4' && STATE.lexMode !== 'flash') {
      pickLexChoice(Number(e.key) - 1);
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      if (STATE.lexMode === 'flash' && !STATE.lexRevealed) { STATE.lexRevealed = true; renderAll(); }
      else moveLex(1);
    } else if (e.key === 'ArrowLeft') {
      moveLex(-1);
    }
  } else if (STATE.paraMode !== 'ref') {
    if (e.key === 'ArrowRight') movePara(1);
    else if (e.key === 'ArrowLeft') movePara(-1);
    else if (STATE.paraMode === 'type' && e.key >= '1' && e.key <= '4') pickParaType(Number(e.key) - 1);
  }
});
