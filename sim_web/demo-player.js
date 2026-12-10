// The original product simulator exposes its frame loop only in the distributed bundle.
if (new URLSearchParams(location.search).get('view') === 'demo' && parent !== window) {
  const hostOrigin = 'https://yang-ci.github.io';
  const style = document.createElement('style');
  style.textContent = 'html,body,.app,#viewport {width:100%;height:100%;min-height:0;margin:0;padding:0} #viewport > :not(canvas):not(.loading-overlay) {display:none!important}';
  document.head.append(style);
  let start, lastState;
  const player = {
    paused: false,
    ready(startStack) {
      start = startStack;
      if (new URLSearchParams(location.search).get('autoplay') !== '0') start();
      this.update(!document.getElementById('cancel-grasp').disabled);
    },
    update(running) {
      const state = this.paused ? 'paused' : running ? 'running' : 'idle';
      if (state !== lastState) {
        lastState = state;
        parent.postMessage({ type: 'rebot:classic-state', state }, hostOrigin);
      }
    }
  };
  window.rebotClassicPlayer = player;
  window.addEventListener('message', event => {
    if (!start || event.origin !== hostOrigin || event.source !== parent || event.data?.type !== 'rebot:classic-control') return;
    if (event.data.action === 'start') {
      if (player.paused) player.paused = false;
      else if (lastState === 'idle') start();
    } else if (event.data.action === 'pause' && lastState === 'running') {
      player.paused = true;
    }
    player.update(!document.getElementById('cancel-grasp').disabled);
  });
}
