/*
 * AI 모의면접 화면 배치.
 * 기능은 다른 스크립트가 그대로 맡고, 여기서는 단계별로 보이는 순서와 숨김만 정한다.
 * footer.html에서 이 파일을 빼면 이전 배치로 돌아간다.
 */
(() => {
  const init = () => {
    const body = document.body;
    const card = document.querySelector('[data-aii-card]');
    const deviceCard = document.querySelector('.aii-device-card');
    const form = document.querySelector('[data-aii-form]');
    const answer = card?.querySelector('[data-aii-answer]');
    const answerStart = card?.querySelector('[data-aii-answer-start]');
    const nextButton = card?.querySelector('[data-aii-next]');
    const result = card?.querySelector('[data-aii-result]');
    const progress = card?.querySelector('[data-aii-progress]');
    if (!body.classList.contains('aii-ux-v2') || !deviceCard || !form || !answer || !answerStart || !nextButton || !result || !progress) return;

    const answerRow = answerStart.closest('.aii-actions');
    const navRow = nextButton.closest('.aii-actions');
    const voiceControls = card.querySelector('.aii-voice-controls');
    const questionFit = card.querySelector('[data-aii-question-fit]');
    const goRecord = card.querySelector('.aii-go-record');
    const repeat = card.querySelector('[data-aii-repeat-practice]');
    const deviceStart = deviceCard.querySelector('[data-aii-device-start]');
    const deviceStop = deviceCard.querySelector('[data-aii-device-stop]');
    const recordDownload = deviceCard.querySelector('[data-aii-record-download]');

    // 질문 → 답하기 → 답변 칸 → 다음 순서로 붙이고, 가끔 쓰는 것은 그 아래에 접어 둔다.
    answerRow.classList.add('aii-answer-row');
    answerRow.prepend(answerStart);
    navRow.classList.add('aii-nav-row');
    const more = document.createElement('details');
    more.className = 'aii-more';
    more.innerHTML = '<summary>질문 음성 설정·질문 평가</summary>';
    if (voiceControls) more.appendChild(voiceControls);
    if (questionFit) more.appendChild(questionFit);
    navRow.insertAdjacentElement('afterend', more);
    if (goRecord) navRow.insertAdjacentElement('afterend', goRecord);
    // 다시 연습하기는 연습 중에는 답변 아래에 접혀 있고, 결과가 나오면 피드백 바로 아래에 펼쳐진다.
    const resultActions = result.querySelector(':scope > .aii-actions');
    const placeRepeat = () => {
      if (!repeat) return;
      if (!result.hidden && resultActions) {
        if (repeat.parentElement === result) return;
        resultActions.insertAdjacentElement('beforebegin', repeat);
        repeat.open = true;
      } else if (repeat.parentElement !== card) {
        result.insertAdjacentElement('afterend', repeat);
        repeat.open = false;
      }
    };
    if (repeat) result.insertAdjacentElement('afterend', repeat);
    placeRepeat();
    new MutationObserver(placeRepeat).observe(result, { attributes: true, attributeFilter: ['hidden'] });

    const syncDevice = () => {
      const on = Boolean(deviceStop && !deviceStop.disabled);
      const hasRecording = Boolean(recordDownload && !recordDownload.disabled);
      deviceCard.classList.toggle('is-idle', !on);
      body.classList.toggle('aii-device-in-use', on || hasRecording);
    };
    // 연결을 누르면 카메라 화면 자리를 먼저 보여 준다.
    deviceStart?.addEventListener('click', () => deviceCard.classList.remove('is-idle'), true);
    [deviceStop, recordDownload].filter(Boolean).forEach((button) => {
      new MutationObserver(syncDevice).observe(button, { attributes: true, attributeFilter: ['disabled'] });
    });
    syncDevice();

    const isOpen = () => /[1-9]\d*\s*\/\s*\d+/.test(progress.textContent || '') || !result.hidden;
    const syncStarted = () => body.classList.toggle('aii-started', isOpen() || body.classList.contains('is-session-active'));
    new MutationObserver(syncStarted).observe(progress, { childList: true, characterData: true, subtree: true });
    new MutationObserver(syncStarted).observe(result, { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(syncStarted).observe(body, { attributes: true, attributeFilter: ['class'] });
    syncStarted();

    // 결과를 본 뒤 같은 질문을 다시 연습하면 질문과 답변 칸을 다시 보여 준다.
    const endRetry = () => body.classList.remove('aii-retrying');
    repeat?.querySelector('[data-aii-repeat-same]')?.addEventListener('click', () => {
      if (result.hidden) return;
      body.classList.add('aii-retrying');
      // 완료한 뒤에는 받아쓰기가 꺼져 있으므로 할 수 있는 방법을 알려 준다.
      const voiceStatus = card.querySelector('[data-aii-voice-status]');
      window.setTimeout(() => {
        if (voiceStatus) voiceStatus.textContent = '카메라로 녹화하거나 답변을 직접 적어 다시 연습하세요. 마이크 받아쓰기는 새 연습에서 쓸 수 있습니다.';
      }, 0);
    }, true);
    form.addEventListener('submit', endRetry);
    new MutationObserver(() => { if (result.hidden) endRetry(); }).observe(result, { attributes: true, attributeFilter: ['hidden'] });

    const style = document.createElement('style');
    style.id = 'aiiLayout';
    style.textContent = `
      .aii-ux-v2:not(.aii-started):not(.aii-focus-mode):not(.aii-case-practice-entry) .aii-block-demo{display:none}
      .aii-ux-v2 .aii-case-recording-tip{display:none}
      .aii-ux-v2.aii-started .aii-stage{display:none!important}
      .aii-ux-v2 .aii-answer-row [data-aii-answer-start]:not(:disabled){background:#e3f2e9;border-color:#2d6a4f;color:#174e33}
      .aii-ux-v2 .aii-more{border:1px solid #e1e9e4;border-radius:12px;padding:.7rem .85rem;background:#fff}
      .aii-ux-v2 .aii-more summary{cursor:pointer;font-size:.84rem;font-weight:700;color:#3c5849}
      .aii-ux-v2 .aii-more[open] summary{margin-bottom:.6rem}
      .aii-ux-v2 .aii-go-record{margin:0}
      .aii-ux-v2 .aii-repeat-practice{margin:0}
      .aii-ux-v2:not(.aii-started) .aii-more,.aii-ux-v2:not(.aii-started) .aii-repeat-practice{display:none}
      .aii-ux-v2 .aii-device-card.is-idle .aii-video,.aii-ux-v2 .aii-device-card.is-idle .aii-meter-wrap{display:none}
      .aii-ux-v2.aii-focus-reviewing:not(.aii-retrying) .aii-card>:not(.aii-result):not(.aii-repeat-practice):not(.aii-booking-conversion){display:none!important}
      .aii-ux-v2.aii-focus-reviewing.aii-retrying .aii-card>.aii-actions.aii-actions.aii-answer-row,.aii-ux-v2.aii-focus-reviewing.aii-retrying .aii-card>.aii-actions.aii-actions.aii-nav-row,.aii-ux-v2.aii-retrying .mobile-sticky-cta,.aii-ux-v2.aii-focus-reviewing.aii-retrying .aii-more{display:none!important}
      .aii-ux-v2.aii-focus-reviewing .aii-result{margin-top:0!important;padding:0!important;border-top:0!important}
      .aii-ux-v2.aii-focus-reviewing:not(.aii-retrying):not(.aii-device-in-use) .aii-device-card{display:none!important}
      .aii-ux-v2.aii-focus-reviewing:not(.aii-retrying):not(.aii-device-in-use) .aii-live-layout{grid-template-columns:minmax(0,820px)!important;justify-content:center}
      .aii-ux-v2.aii-focus-reviewing .aii-result>.aii-repeat-practice{margin:.85rem 0}
      @media(max-width:820px){
        .aii-ux-v2.aii-focus-reviewing:not(.aii-retrying) .aii-back-to-question{display:none}
        .aii-ux-v2 .aii-answer:focus~.aii-nav-row{position:static!important}
        .aii-ux-v2.aii-retrying .aii-go-record{display:block!important}
        .aii-ux-v2 .aii-page p.aii-disclaimer{font-size:.8rem!important;line-height:1.6!important}
      }
    `;
    document.head.appendChild(style);
  };

  // 시간 제한 연습 패널이 DOMContentLoaded에서 들어가므로 그 뒤에 자리를 옮긴다.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
