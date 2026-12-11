// The original product simulator exposes its frame loop only in the distributed bundle.
if (new URLSearchParams(location.search).get('view') === 'demo' && parent !== window) {
  const simulatorOrigins = ['https://seeed-projects.github.io', 'https://yang-ci.github.io'];
  const referrerOrigin = document.referrer && new URL(document.referrer).origin;
  // A browser may omit the referrer. In that case only the matching parent can receive the report.
  const hostOrigins = simulatorOrigins.includes(referrerOrigin) ? [referrerOrigin] : simulatorOrigins;
  const style = document.createElement('style');
  style.textContent = 'html,body,.app,#viewport {width:100%;height:100%;min-height:0;margin:0;padding:0} #viewport > :not(canvas):not(.loading-overlay) {display:none!important}';
  document.head.append(style);
  let start, lastReport;
  let placed = 0, target = null;
  const player = {
    paused: false,
    ready(startStack) {
      start = startStack;
      if (new URLSearchParams(location.search).get('autoplay') !== '0') start();
      this.update(!document.getElementById('cancel-grasp').disabled);
    },
    layerPlaced() { placed++; },
    update(running, selected, stage) {
      const state = this.paused ? 'paused' : running ? 'running' : 'idle';
      if (!running) target = null;
      else if (stage) {
        const movingBetweenBlocks = stage === 'centering' || stage.startsWith('celebrate') || stage.startsWith('shy');
        target = movingBetweenBlocks ? null : selected;
      }
      if (state === lastReport?.state && placed === lastReport.placed && target === lastReport.target) return;
      lastReport = { type: 'rebot:classic-state', state, placed, target };
      for (const origin of hostOrigins) parent.postMessage(lastReport, origin);
    }
  };
  window.rebotClassicPlayer = player;
  window.addEventListener('message', event => {
    if (!start || !hostOrigins.includes(event.origin) || event.source !== parent || event.data?.type !== 'rebot:classic-control') return;
    if (event.data.action === 'start') {
      if (player.paused) player.paused = false;
      else if (lastReport?.state === 'idle') { placed = 0; target = null; start(); }
    } else if (event.data.action === 'pause' && lastReport?.state === 'running') {
      player.paused = true;
    }
    player.update(!document.getElementById('cancel-grasp').disabled);
  });
}
