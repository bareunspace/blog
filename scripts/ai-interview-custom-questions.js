(() => {
  const form = document.querySelector('[data-aii-form]');
  if (!form) return;

  const escapeHtml = (value) => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

  const practiceMode = form.querySelector('[data-aii-mode]');
  const questionCount = form.querySelector('select[name="question_count"]');
  const interviewType = form.querySelector('[data-aii-type-select]');
  const questionNode = document.querySelector('[data-aii-question]');
  const progressNode = document.querySelector('[data-aii-progress]');
  const resultListNode = document.querySelector('[data-aii-result-list]');
  if (!practiceMode || !questionCount || !interviewType || !questionNode || !progressNode) return;

  const sourceLabel = document.createElement('label');
  sourceLabel.className = 'aii-custom-source';
  sourceLabel.innerHTML = `
    <span>질문 방식</span>
    <select name="question_source" data-aii-question-source>
      <option value="ai">AI 추천 질문</option>
      <option value="custom">내 질문 직접 입력</option>
    </select>
  `;

  const customLabel = document.createElement('label');
  customLabel.className = 'aii-custom-questions';
  customLabel.hidden = true;
  customLabel.innerHTML = `
    <span>내 질문 <small>(한 줄에 하나, 최대 10개)</small></span>
    <textarea data-aii-custom-questions rows="6" placeholder="예: 자기소개 해주세요.\n왜 이 회사에 지원했나요?\n갈등을 해결한 경험을 말해주세요."></textarea>
    <small data-aii-custom-status>입력한 질문 문장을 그대로 사용하고, 답변은 기존 AI 피드백으로 분석합니다.</small>
  `;

  const firstLabel = form.querySelector('label');
  if (firstLabel && firstLabel.nextSibling) form.insertBefore(sourceLabel, firstLabel.nextSibling);
  else form.prepend(sourceLabel);

  const actionRow = form.querySelector('.aii-actions');
  form.insertBefore(customLabel, actionRow || null);

  const sourceSelect = sourceLabel.querySelector('[data-aii-question-source]');
  const customTextarea = customLabel.querySelector('[data-aii-custom-questions]');
  const statusNode = customLabel.querySelector('[data-aii-custom-status]');
  const companyInput = form.querySelector('[data-aii-company-input]');
  const roleInput = form.querySelector('[data-aii-role-input]');
  const interviewTypeSelect = form.querySelector('[data-aii-type-select]');
  const demoSection = document.querySelector('.aii-block-demo');
  const interviewCard = document.querySelector('[data-aii-card]');
  const resultCopyNode = document.querySelector('.aii-result-copy');
  const deviceCopyNode = document.querySelector('.aii-device-copy');
  const storageKey = 'aii:prefill-from-case';
  const searchParams = new URLSearchParams(window.location.search);
  const isCasePracticeEntry = searchParams.get('focus') === '1' && searchParams.get('source') === 'case-practice';

  const style = document.createElement('style');
  style.textContent = `
    .aii-form .aii-custom-questions{grid-column:1/-1;display:grid;gap:.4rem}
    .aii-form .aii-custom-questions[hidden]{display:none}
    .aii-form .aii-custom-questions textarea{width:100%;min-height:150px;border:1px solid #ced7d1;border-radius:12px;padding:.8rem .9rem;font:inherit;line-height:1.6;resize:vertical;background:#fff}
    .aii-form .aii-custom-questions textarea:focus{outline:2px solid #6abf91;outline-offset:2px;border-color:#3d8b63}
    .aii-form .aii-custom-questions small{font-weight:500;color:#64746b;line-height:1.45}
    .aii-form .aii-custom-questions span small{font-size:.78em}
    .aii-case-prefill-note{grid-column:1/-1;display:grid;gap:.3rem;padding:.9rem 1rem;border:1px solid #d7e8de;border-radius:14px;background:#f5fbf7;color:#305240}
    .aii-case-prefill-note strong{font-size:.95rem}
    .aii-case-prefill-note p{margin:0;font-size:.88rem;line-height:1.55}
    .aii-case-recording-tip{margin:.55rem 0 0;font-size:.8rem;color:#5f7067;line-height:1.5}
    .aii-case-start-panel{display:grid;gap:.5rem;margin:0 0 1rem;padding:1rem 1.05rem;border:1px solid #cfe4d7;border-radius:16px;background:#f4faf6;color:#244a36}
    .aii-case-start-panel[hidden]{display:none!important}
    .aii-case-start-eyebrow{margin:0;font-size:.76rem;font-weight:800;letter-spacing:.04em;color:#3d7457}
    .aii-case-start-panel strong{font-size:1rem;line-height:1.45;color:#1f3f2f}
    .aii-case-start-panel p{margin:0;font-size:.86rem;line-height:1.55;color:#5a6d62}
    .aii-case-start-panel .btn-primary{width:100%;min-height:50px;margin-top:.2rem;font-size:1rem;font-weight:800}
  `;
  document.head.appendChild(style);

  let activeCustomQuestions = [];
  let customModeActive = false;
  let casePracticeWaitingToStart = false;
  let caseStartPanel = null;
  let caseStartButton = null;
  let caseStartTitle = null;
  const originalFetch = window.fetch.bind(window);
  const NativeUtterance = window.SpeechSynthesisUtterance;

  const parseCustomQuestions = () => Array.from(new Set(
    String(customTextarea.value || '')
      .split(/\n+/)
      .map((row) => row.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
      .filter(Boolean)
  )).slice(0, 10);

  const ensureQuestionCountOption = (count) => {
    const value = String(Math.min(Math.max(Number(count) || 1, 1), 10));
    if (!Array.from(questionCount.options).some((option) => option.value === value)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = `${value}개`;
      option.setAttribute('data-aii-custom-count-option', 'true');
      questionCount.appendChild(option);
    }
    questionCount.value = value;
  };

  const ensureCaseStartPanel = (payload) => {
    if (!isCasePracticeEntry || !interviewCard) return;

    casePracticeWaitingToStart = true;
    document.body.classList.add('aii-case-practice-entry');

    if (!caseStartPanel) {
      caseStartPanel = document.createElement('div');
      caseStartPanel.className = 'aii-case-start-panel';
      caseStartPanel.setAttribute('data-aii-case-start-panel', 'true');
      caseStartPanel.innerHTML = `
        <p class="aii-case-start-eyebrow">검증 사례 연습</p>
        <strong data-aii-case-start-title>연습 질문이 준비되었습니다.</strong>
        <p>연습 시작을 누르면 첫 질문이 표시되고 음성으로 재생됩니다.</p>
        <button type="button" class="btn-primary" data-aii-case-start>연습 시작</button>
      `;
      const stageNode = interviewCard.querySelector('[data-aii-stage]');
      interviewCard.insertBefore(caseStartPanel, stageNode || interviewCard.firstChild);
      caseStartButton = caseStartPanel.querySelector('[data-aii-case-start]');
      caseStartTitle = caseStartPanel.querySelector('[data-aii-case-start-title]');

      caseStartButton.addEventListener('click', () => {
        if (caseStartButton.disabled) return;
        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }

        casePracticeWaitingToStart = false;
        caseStartButton.disabled = true;
        caseStartButton.textContent = '질문 준비 중...';

        if (typeof form.requestSubmit === 'function') {
          form.requestSubmit();
          return;
        }

        const submitButton = form.querySelector('button[type="submit"], input[type="submit"]');
        if (submitButton) submitButton.click();
      });
    }

    const companyLabel = String(payload?.company || '').trim() || '검증 사례';
    const preparedCount = Math.min(Array.isArray(payload?.questions) ? payload.questions.length : 0, 10);
    if (caseStartTitle) {
      caseStartTitle.textContent = `${companyLabel} 연습 질문 ${preparedCount}개가 준비되었습니다.`;
    }
    caseStartPanel.hidden = false;
    if (caseStartButton) {
      caseStartButton.disabled = false;
      caseStartButton.textContent = '연습 시작';
    }
    questionNode.textContent = '연습 시작을 누르면 첫 질문이 표시됩니다.';
  };

  const syncCaseStartState = () => {
    if (!caseStartPanel || caseStartPanel.hidden) return;
    const match = String(progressNode.textContent || '').match(/질문\s*(\d+)\s*\/\s*(\d+)/);
    if (match && Number(match[1]) > 0) {
      caseStartPanel.hidden = true;
    }
  };

  if (demoSection && !demoSection.querySelector('[data-aii-recording-tip]')) {
    const tip = document.createElement('p');
    tip.className = 'aii-case-recording-tip';
    tip.setAttribute('data-aii-recording-tip', 'true');
    tip.textContent = '답변이 정리되면 카메라·마이크를 켜고 녹화까지 해 보세요. 저장한 영상을 다시 보면 말의 속도와 반복 표현을 더 쉽게 점검할 수 있습니다.';
    const toolbar = demoSection.querySelector('.aii-live-toolbar');
    if (toolbar) toolbar.insertAdjacentElement('afterend', tip);
  }

  // 지원처를 아직 적지 않은 사람도 바로 시작할 수 있게 넣는 값. AI가 실제 회사 이름으로 오해하지 않는 말로 쓴다.
  const UNSET_COMPANY = '회사 미지정';
  const UNSET_ROLE = '직무 미지정';
  const clearUnsetFields = () => {
    if (companyInput?.value === UNSET_COMPANY) companyInput.value = '';
    if (roleInput?.value === UNSET_ROLE) roleInput.value = '';
  };

  // 면접 글의 '이 질문 2개로 무료 연습하기'로 들어오면 정해 둔 질문을 채운다.
  const readPracticeSet = () => {
    const key = String(searchParams.get('practice') || '');
    if (!key) return null;
    try {
      const sets = JSON.parse(document.getElementById('aiiPracticeSets')?.textContent || '{}');
      if (!Object.prototype.hasOwnProperty.call(sets, key)) return null;
      const set = sets[key];
      if (!Array.isArray(set?.questions) || !set.questions.length) return null;
      if (typeof window.gtag === 'function') window.gtag('event', 'ai_interview_practice_set_open', { practice_set: key });
      return { isPracticeSet: true, title: set.name, interviewType: '인성면접', questions: set.questions.map(String) };
    } catch (_error) {
      return null;
    }
  };

  const applyCasePrefill = () => {
    let payload = readPracticeSet();
    try {
      if (!payload) payload = JSON.parse(localStorage.getItem(storageKey) || 'null');
    } catch (_error) {
      payload = null;
    }
    if (!payload || !Array.isArray(payload.questions) || !payload.questions.length) {
      clearUnsetFields();
      return;
    }

    const keepsCompany = String(practiceMode?.value || '') === 'interview';
    if (practiceMode) practiceMode.value = 'interview';
    if (payload.isPracticeSet) {
      // 전에 쓰던 영어·PT 설정이 남아 있으면 면접 유형 목록부터 한국어 면접으로 되돌린다.
      practiceMode.dispatchEvent(new Event('change', { bubbles: true }));
      payload.company = (keepsCompany && String(companyInput?.value || '').trim()) || UNSET_COMPANY;
      payload.role = (keepsCompany && String(roleInput?.value || '').trim()) || UNSET_ROLE;
    }
    if (sourceSelect) sourceSelect.value = 'custom';
    if (companyInput && payload.company) companyInput.value = payload.company;
    if (roleInput && payload.role) roleInput.value = payload.role;
    if (interviewTypeSelect && payload.interviewType) {
      const wanted = String(payload.interviewType);
      if (Array.from(interviewTypeSelect.options).some((option) => option.value === wanted)) {
        interviewTypeSelect.value = wanted;
      }
    }

    let prefillNote = form.querySelector('[data-aii-case-prefill-note]');
    if (!prefillNote) {
      prefillNote = document.createElement('div');
      prefillNote.className = 'aii-case-prefill-note';
      prefillNote.setAttribute('data-aii-case-prefill-note', 'true');
      form.insertBefore(prefillNote, customLabel);
    }
    const prefillLabel = escapeHtml(payload.title || `${payload.company} 사례`);
    prefillNote.innerHTML = `
      <strong>${prefillLabel} 기준 질문이 자동 입력되었습니다.</strong>
      <p>질문 방식은 <b>내 질문 직접 입력</b>으로 맞춰 두었습니다. 답변한 뒤 카메라·마이크를 켜서 녹화하고, 영상을 현재 기기에 저장해 다시 볼 수 있습니다.</p>
    `;

    if (payload.isPracticeSet) {
      prefillNote.innerHTML = `
        <strong>${prefillLabel} 질문 ${payload.questions.length}개를 채워 두었습니다.</strong>
        <p>바로 시작해도 됩니다. 회사와 직무를 실제 지원하는 곳으로 바꾸면 피드백이 더 잘 맞습니다.</p>
      `;
    }

    customTextarea.value = payload.questions.join('\n');
    ensureQuestionCountOption(payload.questions.length);
    activeCustomQuestions = payload.questions.slice(0, 10);
    customModeActive = true;
    statusNode.textContent = `${activeCustomQuestions.length}개 질문이 준비되었습니다. 입력한 문장을 그대로 사용합니다.`;
    if (deviceCopyNode && !payload.isPracticeSet) {
      deviceCopyNode.textContent = '사례 기준 질문에 실제로 답한 뒤 녹화해 보세요. 녹화 영상은 현재 기기에만 저장되고, 다시 보며 속도와 반복 표현을 점검할 수 있습니다.';
    }
    if (resultCopyNode && !payload.isPracticeSet) {
      resultCopyNode.textContent = '아래 요약을 확인한 뒤 영상을 저장해 다시 보고, 바로 2회차를 진행하거나 면접준비 허브에서 답변 구조를 정리해 보세요.';
    }
    syncCustomMode();

    customTextarea.dispatchEvent(new Event('input', { bubbles: true }));
    sourceSelect.dispatchEvent(new Event('change', { bubbles: true }));
    practiceMode.dispatchEvent(new Event('change', { bubbles: true }));

    if (payload.isPracticeSet) return;
    ensureCaseStartPanel(payload);

    try {
      localStorage.removeItem(storageKey);
    } catch (_error) {}

    if (isCasePracticeEntry && caseStartButton) {
      window.setTimeout(() => {
        caseStartPanel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        caseStartButton.focus();
      }, 80);
    } else if (searchParams.get('focus') === '1') {
      window.setTimeout(() => {
        customTextarea.focus();
        customTextarea.setSelectionRange(customTextarea.value.length, customTextarea.value.length);
      }, 80);
    }
  };

  const getCurrentIndex = () => {
    const match = String(progressNode.textContent || '').match(/질문\s*(\d+)\s*\/\s*(\d+)/);
    return match ? Math.max(0, Number(match[1]) - 1) : 0;
  };

  const paintCustomQuestion = () => {
    if (casePracticeWaitingToStart) return;
    if (!customModeActive || !activeCustomQuestions.length) return;
    const index = getCurrentIndex();
    const custom = activeCustomQuestions[index];
    if (custom && questionNode.textContent !== custom) questionNode.textContent = custom;
  };

  const paintResultQuestions = () => {
    if (!customModeActive || !resultListNode || !activeCustomQuestions.length) return;
    const rows = resultListNode.querySelectorAll('li');
    rows.forEach((li, index) => {
      const custom = activeCustomQuestions[index];
      if (!custom) return;
      const text = String(li.textContent || '');
      // 이미 내 질문으로 바꾼 줄은 다시 쓰지 않는다. 그러지 않으면 아래 observer가 자기 변경을 끝없이 다시 받아 화면이 멈춘다.
      const prefix = `Q${index + 1}. ${custom}`;
      if (text === prefix || text.startsWith(`${prefix} / A.`)) return;
      const answerPart = text.includes(' / A.') ? text.slice(text.indexOf(' / A.')) : '';
      li.textContent = `${prefix}${answerPart}`;
    });
  };

  const makeInternalQuestions = (count, type) => {
    const isEnglish = type === '영어면접';
    return Array.from({ length: count }, (_, index) => isEnglish
      ? `Custom interview question ${index + 1}. Please explain your answer with one concrete example, your action, and the result.`
      : `사용자 직접 입력 질문 ${index + 1}입니다. 구체적인 경험이나 사례를 바탕으로 본인의 행동과 결과까지 함께 설명해 주세요.`
    );
  };

  const syncCustomMode = () => {
    const isInterview = String(practiceMode.value || '') === 'interview';
    sourceLabel.hidden = !isInterview;
    if (!isInterview) sourceSelect.value = 'ai';
    const isCustom = isInterview && sourceSelect.value === 'custom';
    customLabel.hidden = !isCustom;
    customTextarea.required = isCustom;
    if (isCustom) {
      const rows = parseCustomQuestions();
      if (rows.length) ensureQuestionCountOption(rows.length);
    }
  };

  customTextarea.addEventListener('input', () => {
    const rows = parseCustomQuestions();
    if (rows.length) ensureQuestionCountOption(rows.length);
    statusNode.textContent = rows.length
      ? `${rows.length}개 질문이 준비되었습니다. 입력한 문장을 그대로 사용합니다.`
      : '입력한 질문 문장을 그대로 사용하고, 답변은 기존 AI 피드백으로 분석합니다.';
  });

  sourceSelect.addEventListener('change', syncCustomMode);
  practiceMode.addEventListener('change', syncCustomMode);

  form.addEventListener('submit', (event) => {
    if (sourceSelect.value !== 'custom' || String(practiceMode.value || '') !== 'interview') {
      customModeActive = false;
      activeCustomQuestions = [];
      return;
    }

    const rows = parseCustomQuestions();
    if (!rows.length) {
      event.preventDefault();
      event.stopImmediatePropagation();
      customTextarea.focus();
      statusNode.textContent = '질문을 1개 이상 입력해 주세요.';
      return;
    }

    activeCustomQuestions = rows;
    customModeActive = true;
    ensureQuestionCountOption(rows.length);

    try {
      Object.keys(localStorage).forEach((key) => {
        if (key.startsWith('aii:question-cache:')) localStorage.removeItem(key);
      });
    } catch (_error) {}

    window.setTimeout(paintCustomQuestion, 0);
    window.setTimeout(paintCustomQuestion, 150);
    window.setTimeout(paintCustomQuestion, 500);
  }, true);

  const observer = new MutationObserver(() => {
    paintCustomQuestion();
    paintResultQuestions();
    syncCaseStartState();
  });
  observer.observe(progressNode, { childList: true, subtree: true, characterData: true });
  observer.observe(questionNode, { childList: true, subtree: true, characterData: true });
  if (resultListNode) observer.observe(resultListNode, { childList: true, subtree: true, characterData: true });

  const isInternalPlaceholderQuestion = (text) =>
    /^(사용자 직접 입력 질문 \d+입니다\.|Custom interview question \d+\.)/.test(String(text || ''));

  if (NativeUtterance) {
    // Only swap the spoken text when it's one of our own internally-generated placeholder
    // questions (see makeInternalQuestions), so this never affects unrelated TTS calls that
    // happen to run elsewhere on the page while custom mode is active.
    window.SpeechSynthesisUtterance = function(text) {
      if (customModeActive && activeCustomQuestions.length && isInternalPlaceholderQuestion(text)) {
        const custom = activeCustomQuestions[getCurrentIndex()];
        return new NativeUtterance(custom || text);
      }
      return new NativeUtterance(text);
    };
    window.SpeechSynthesisUtterance.prototype = NativeUtterance.prototype;
  }

  window.fetch = async (input, init) => {
    try {
      const url = typeof input === 'string' ? input : String(input?.url || '');
      const body = init?.body ? JSON.parse(String(init.body)) : null;

      if (customModeActive && activeCustomQuestions.length && url.includes('/functions/v1/ai-interview-feedback')) {
        if (body?.action === 'generate_questions') {
          const questions = makeInternalQuestions(activeCustomQuestions.length, String(interviewType.value || ''));
          return new Response(JSON.stringify({ questions, source: 'user_custom' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }

        if (!body?.action && Array.isArray(body?.qa)) {
          body.qa = body.qa.map((item, index) => ({
            ...item,
            question: activeCustomQuestions[index] || item.question
          }));
          init = { ...init, body: JSON.stringify(body) };
        }

        if (body?.action === 'question_feedback') {
          body.question = activeCustomQuestions[getCurrentIndex()] || body.question;
          init = { ...init, body: JSON.stringify(body) };
        }
      }
    } catch (_error) {}
    return originalFetch(input, init);
  };

  syncCustomMode();
  applyCasePrefill();
})();
