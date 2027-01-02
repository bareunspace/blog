(() => {
  if (window.location.pathname !== '/ai-interview/') return;

  const card = document.querySelector('[data-aii-card]');
  const answerNode = document.querySelector('[data-aii-answer]');
  const answerStartButton = document.querySelector('[data-aii-answer-start]');
  const answerStopButton = document.querySelector('[data-aii-answer-stop]');
  const questionNode = document.querySelector('[data-aii-question]');
  const progressNode = document.querySelector('[data-aii-progress]');
  const recordStartButton = document.querySelector('[data-aii-record-start]');
  const recordStopButton = document.querySelector('[data-aii-record-stop]');
  const recordDownloadButton = document.querySelector('[data-aii-record-download]');
  const voiceStatusNode = document.querySelector('[data-aii-voice-status]');

  if (!card || !answerNode || !answerStartButton || !questionNode || !progressNode) return;

  const send = (name, params = {}) => {
    if (typeof window.gtag !== 'function') return;
    window.gtag('event', name, {
      page_type: 'ai_interview',
      feature_area: 'repeat_practice',
      page_path: window.location.pathname,
      ...params
    });
  };

  const getQuestionKey = () => {
    // 총 문항 수만 바뀔 때(무료 문항에서 마치기) 같은 질문의 녹화를 지우지 않도록 현재 번호만 쓴다.
    const progress = (String(progressNode.textContent || '').match(/(\d+)\s*\/\s*\d+/) || [])[1] || '0';
    const question = String(questionNode.textContent || '').trim();
    return `${progress}|${question.slice(0, 80)}`;
  };

  const getQuestionNumber = () => {
    const match = String(progressNode.textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
    return match ? Number(match[1]) : 0;
  };

  let selectedFocus = '';
  let retryPending = false;
  let hadRetry = false;
  let recordingCount = 0;
  let lastDownloadDisabled = recordDownloadButton ? recordDownloadButton.disabled : true;
  const answerAttempts = new Map();

  const style = document.createElement('style');
  style.id = 'aiInterviewRepeatPracticeStyles';
  style.textContent = `
    .aii-repeat-practice{margin:.85rem 0 .8rem;padding:.9rem;border:1px solid #dbe8e0;border-radius:14px;background:#f8fbf9}
    .aii-repeat-title{margin:0 0 .3rem;color:#294c39;font-size:.86rem;font-weight:800}
    .aii-repeat-copy{margin:0;color:#69766e;font-size:.78rem;line-height:1.58}
    .aii-repeat-focus{display:flex;flex-wrap:wrap;gap:.42rem;margin:.7rem 0}
    .aii-repeat-focus button{min-height:34px;padding:.38rem .62rem;border:1px solid #ceddd4;border-radius:999px;background:#fff;color:#526159;font:inherit;font-size:.75rem;font-weight:700;cursor:pointer}
    .aii-repeat-focus button:hover{background:#f2f7f4}
    .aii-repeat-focus button.is-selected{border-color:#2d6a4f;background:#edf7f1;color:#24553d}
    .aii-repeat-action{display:flex;align-items:center;gap:.55rem;flex-wrap:wrap}
    .aii-repeat-action button{min-height:42px;padding:.55rem .78rem;border:0;border-radius:11px;background:#2d6a4f;color:#fff;font:inherit;font-size:.8rem;font-weight:800;cursor:pointer}
    .aii-repeat-action button:disabled{background:#cfd8d3;color:#fff;cursor:not-allowed}
    .aii-repeat-status{margin:0;color:#748078;font-size:.74rem;line-height:1.5}
    .aii-repeat-guide{margin:.65rem 0 0;padding-top:.62rem;border-top:1px solid #e4ece7;color:#728078;font-size:.73rem;line-height:1.55}
    .aii-repeat-videos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem;margin-top:.8rem}
    .aii-repeat-video{min-width:0;border:1px solid #dbe8e0;border-radius:12px;padding:.55rem;background:#fff}
    .aii-repeat-video strong{display:block;font-size:.78rem;margin-bottom:.4rem;color:#294c39}
    .aii-repeat-video video{width:100%;display:block;border-radius:8px;background:#15221b;max-height:240px}
    .aii-repeat-video p{font-size:.74rem;color:#617468;overflow-wrap:anywhere}
    .aii-repeat-compare-note{margin:.55rem 0 0;color:#315741;font-size:.78rem;font-weight:650;line-height:1.6}
    .aii-repeat-compare-note:empty{display:none}
    .aii-repeat-practice summary{cursor:pointer}
    .aii-repeat-videos[hidden],.aii-repeat-video[hidden]{display:none}
    @media(max-width:600px){.aii-repeat-videos{grid-template-columns:1fr}}
    @media(max-width:600px){.aii-repeat-focus{display:grid;grid-template-columns:1fr 1fr}.aii-repeat-focus button{width:100%}.aii-repeat-action{display:grid}.aii-repeat-action button{width:100%}}
  `;
  document.head.appendChild(style);

  const panel = document.createElement('details');
  panel.className = 'aii-repeat-practice';
  panel.setAttribute('data-aii-repeat-practice', 'true');
  panel.innerHTML = `
    <summary class="aii-repeat-title">같은 질문에 한 번 더 답해 보기</summary>
    <p class="aii-repeat-copy">한 번 말한 뒤, 가장 먼저 바꿀 한 가지만 골라 다시 답해 보세요.</p>
    <div class="aii-repeat-focus" role="group" aria-label="이번 재답변에서 고칠 항목">
      <button type="button" data-repeat-focus="first_sentence">첫 문장</button>
      <button type="button" data-repeat-focus="pace">말의 속도</button>
      <button type="button" data-repeat-focus="eye_contact">시선</button>
      <button type="button" data-repeat-focus="filler_words">반복어</button>
      <button type="button" data-repeat-focus="answer_length">답변 길이</button>
    </div>
    <div class="aii-repeat-action">
      <button type="button" data-aii-repeat-same disabled>같은 질문 다시 답하기</button>
      <p class="aii-repeat-status" data-aii-repeat-status>먼저 1차 답변을 마치고, 고칠 항목을 하나 선택하세요.</p>
    </div>
    <p class="aii-repeat-guide">녹화 영상은 서버에 업로드하지 않고 이 페이지의 메모리에서만 비교합니다. 페이지를 닫으면 미리보기가 사라집니다. 필요한 영상은 기기에 저장하세요.</p>
    <div class="aii-repeat-videos" data-aii-repeat-videos hidden>
      <div class="aii-repeat-video" data-aii-repeat-first><strong>첫 번째 녹화</strong><video controls playsinline preload="metadata"></video><p data-aii-repeat-first-answer></p></div>
      <div class="aii-repeat-video" data-aii-repeat-second hidden><strong>다시 녹화</strong><video controls playsinline preload="metadata"></video><p data-aii-repeat-second-answer></p></div>
    </div>
    <p class="aii-repeat-compare-note" data-aii-repeat-comparison aria-live="polite"></p>
  `;

  const answerMeta = card.querySelector('.aii-answer-meta');
  if (answerMeta) answerMeta.insertAdjacentElement('afterend', panel);
  else answerNode.insertAdjacentElement('afterend', panel);

  const retryButton = panel.querySelector('[data-aii-repeat-same]');
  const statusNode = panel.querySelector('[data-aii-repeat-status]');
  const focusButtons = Array.from(panel.querySelectorAll('[data-repeat-focus]'));
  const videoPanel = panel.querySelector('[data-aii-repeat-videos]');
  const videoSlots = [panel.querySelector('[data-aii-repeat-first]'), panel.querySelector('[data-aii-repeat-second]')];
  const videoUrls = [];
  let recordingQuestion = '';
  const recordedAnswers = [];
  const compareContent = (first, second) => {
    const signals = [
      ['구체적인 수치', /\d/],
      ['행동·실행', /행동|실행|담당|시도|해결|조치|action|implemented|resolved/i],
      ['성과·결과', /결과|성과|개선|달성|result|outcome|improved|achieved/i]
    ];
    const added = signals.filter(([, pattern]) => !pattern.test(first) && pattern.test(second)).map(([label]) => label);
    const removed = signals.filter(([, pattern]) => pattern.test(first) && !pattern.test(second)).map(([label]) => label);
    return [added.length ? '2차에서 새로 나타난 표현: ' + added.join(', ') : '', removed.length ? '2차에서 빠진 표현: ' + removed.join(', ') : ''].filter(Boolean).join(' / ');
  };
  const clearLocalVideos = () => {
    videoSlots.forEach((slot) => {
      const video = slot.querySelector('video');
      video.pause();
      video.removeAttribute('src');
      video.load();
      slot.hidden = true;
    });
    videoUrls.splice(0).forEach((url) => URL.revokeObjectURL(url));
    recordedAnswers.length = 0;
    videoPanel.hidden = true;
    const comparison = panel.querySelector('[data-aii-repeat-comparison]');
    if (comparison) comparison.textContent = '';
  };
  document.addEventListener('aii:recording-complete', (event) => {
    const blob = event.detail?.blob;
    const question = String(event.detail?.question || '');
    if (!(blob instanceof Blob) || !question) return;
    if (!Number.isInteger(event.detail?.questionIndex) || event.detail.questionIndex !== getQuestionNumber() - 1) return;
    if (recordingQuestion !== question) {
      clearLocalVideos();
      recordingQuestion = question;
    }
    // Keep only the most recent two recordings for the current question.
    if (videoUrls.length === 2) {
      const lastUrl = videoUrls.pop();
      const secondVideo = videoSlots[1].querySelector('video');
      secondVideo.pause();
      secondVideo.removeAttribute('src');
      secondVideo.load();
      videoUrls.forEach((url) => URL.revokeObjectURL(url));
      videoUrls.length = 0;
      videoUrls.push(lastUrl);
      videoSlots[0].querySelector('video').src = lastUrl;
      videoSlots[0].querySelector('p').textContent = videoSlots[1].querySelector('p').textContent;
      recordedAnswers.splice(0, recordedAnswers.length, recordedAnswers[recordedAnswers.length - 1] || '');
    }
    const index = videoUrls.length;
    const url = URL.createObjectURL(blob);
    videoUrls.push(url);
    videoSlots[index].querySelector('video').src = url;
    const answer = String(event.detail?.answer || '').trim();
    recordedAnswers[index] = answer;
    videoSlots[index].querySelector('p').textContent = answer ? `답변 ${answer.length}자` : '답변 텍스트 없음';
    const comparison = panel.querySelector('[data-aii-repeat-comparison]');
    if (comparison) {
      if (videoUrls.length === 2) {
        const before = recordedAnswers[0] || '';
        const after = recordedAnswers[1] || '';
        comparison.textContent = before && after
          ? `답변 길이: 1차 ${before.length}자 → 2차 ${after.length}자 (차이 ${after.length - before.length > 0 ? '+' : ''}${after.length - before.length}자). 길이 변화는 답변의 질을 뜻하지 않습니다.`
          : '두 영상을 직접 비교해 첫 문장, 속도, 시선을 점검하세요.';
        if (before && after) {
          const changes = compareContent(before, after);
          if (changes) comparison.textContent += ' ' + changes + ' (표현 포함 여부 비교이며 AI 품질 평가가 아닙니다.)';
        }
      } else comparison.textContent = '두 번째 녹화를 완료하면 비교 안내가 표시됩니다.';
    }
    videoSlots[index].hidden = false;
    videoPanel.hidden = false;
    panel.open = true;
  });
  window.addEventListener('pagehide', clearLocalVideos);


  const syncRetryButton = () => {
    const hasAnswer = String(answerNode.value || '').trim().length > 0;
    retryButton.disabled = !(hasAnswer && selectedFocus);
    if (retryPending) {
      statusNode.textContent = `이번에는 ${focusButtons.find((button) => button.dataset.repeatFocus === selectedFocus)?.textContent || '선택한 한 가지'}에만 집중해 다시 답해보세요.`;
      return;
    }
    statusNode.textContent = hasAnswer
      ? (selectedFocus ? '같은 질문에 바로 한 번 더 답해보세요.' : '고칠 항목을 하나 선택하세요.')
      : '먼저 1차 답변을 마치고, 고칠 항목을 하나 선택하세요.';
  };

  focusButtons.forEach((button) => {
    button.addEventListener('click', () => {
      selectedFocus = String(button.dataset.repeatFocus || '');
      focusButtons.forEach((item) => item.classList.toggle('is-selected', item === button));
      send('ai_interview_review_focus_select', {
        focus_item: selectedFocus,
        question_number: getQuestionNumber(),
        had_recording: recordingCount > 0
      });
      syncRetryButton();
    });
  });

  answerNode.addEventListener('input', syncRetryButton);

  retryButton.addEventListener('click', () => {
    const previousLength = String(answerNode.value || '').trim().length;
    if (!previousLength || !selectedFocus) return;

    retryPending = true;
    hadRetry = true;
    send('ai_interview_retry_same_question', {
      focus_item: selectedFocus,
      question_number: getQuestionNumber(),
      previous_answer_length: previousLength,
      had_recording: recordingCount > 0
    });

    answerNode.value = '';
    answerNode.dispatchEvent(new Event('input', { bubbles: true }));
    answerNode.focus();
    if (voiceStatusNode) voiceStatusNode.textContent = '같은 질문 재답변 준비 중 · 선택한 한 가지에만 집중하세요.';
    answerStartButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
    syncRetryButton();
  });

  answerStartButton.addEventListener('click', () => {
    const key = getQuestionKey();
    const attempt = (answerAttempts.get(key) || 0) + 1;
    answerAttempts.set(key, attempt);
    send('ai_interview_answer_attempt_start', {
      question_number: getQuestionNumber(),
      attempt_number: attempt,
      is_retry: retryPending || attempt > 1,
      focus_item: retryPending ? selectedFocus : '',
      had_recording: recordingCount > 0
    });
    if (retryPending) retryPending = false;
  }, true);

  answerStopButton?.addEventListener('click', () => {
    const key = getQuestionKey();
    send('ai_interview_answer_attempt_stop', {
      question_number: getQuestionNumber(),
      attempt_number: answerAttempts.get(key) || 1,
      answer_length: String(answerNode.value || '').trim().length,
      had_retry: hadRetry
    });
    window.setTimeout(syncRetryButton, 80);
  }, true);

  recordStartButton?.addEventListener('click', () => {
    send('ai_interview_recording_attempt_start', {
      question_number: getQuestionNumber(),
      recording_number: recordingCount + 1
    });
  }, true);

  if (recordDownloadButton) {
    const syncRecordingCompletion = () => {
      const nowDisabled = recordDownloadButton.disabled;
      if (lastDownloadDisabled && !nowDisabled) {
        recordingCount += 1;
        send('ai_interview_record_complete', {
          question_number: getQuestionNumber(),
          recording_number: recordingCount
        });
        syncRetryButton();
      }
      lastDownloadDisabled = nowDisabled;
    };
    new MutationObserver(syncRecordingCompletion).observe(recordDownloadButton, {
      attributes: true,
      attributeFilter: ['disabled']
    });
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (!href.startsWith('/booking/') && !href.includes('m.place.naver.com/place/2041312316/ticket')) return;
    send('ai_interview_practice_booking_click', {
      had_retry: hadRetry,
      recording_count: recordingCount,
      destination: href.startsWith('/booking/') ? 'booking_hub' : 'naver_booking'
    });
  }, true);

  const resetForNextQuestion = () => {
    selectedFocus = '';
    retryPending = false;
    recordingQuestion = '';
    focusButtons.forEach((button) => button.classList.remove('is-selected'));
    clearLocalVideos();
    syncRetryButton();
  };

  let lastQuestionKey = getQuestionKey();
  const questionObserver = new MutationObserver(() => {
    const nextKey = getQuestionKey();
    if (nextKey === lastQuestionKey) return;
    lastQuestionKey = nextKey;
    resetForNextQuestion();
  });
  questionObserver.observe(questionNode, { childList: true, characterData: true, subtree: true });
  questionObserver.observe(progressNode, { childList: true, characterData: true, subtree: true });

  send('ai_interview_repeat_practice_view');
  syncRetryButton();
})();
