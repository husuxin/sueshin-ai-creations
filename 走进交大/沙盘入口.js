(() => {
  const panel = document.getElementById('atlasPanel');
  const host = document.getElementById('atlasFrame');
  let opener;
  function openAtlas(campus, button) {
    opener = button;
    const frame = document.createElement('iframe');
    frame.title = '交大全校三维沙盘';
    if (window.campusAtlas) {
      frame.srcdoc = window.campusAtlas.replace('<!-- PAYLOAD-START -->',
        '<script>window.CAMPUS_START=' + JSON.stringify(campus) + '</script>');
    } else {
      frame.src = '全校模型/全校沙盘.html#campus=' + campus + '&view=1';
    }
    host.replaceChildren(frame);
    panel.showModal();
  }
  document.querySelectorAll('[data-atlas]').forEach(button => {
    button.addEventListener('click', () => {
      const current = document.getElementById('campusName').textContent.includes('闵行') ? 'mh' : 'xh';
      openAtlas(button.dataset.atlas || current, button);
    });
  });
  document.getElementById('exitAtlas').onclick = () => panel.close();
  panel.addEventListener('close', () => {host.replaceChildren();opener?.focus()});
})();
