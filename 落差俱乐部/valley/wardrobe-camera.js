// The fitting room uses the resort camera and the dressed athlete in the main scene.
(() => {
  'use strict';
  const framing = {
    portrait: {height: .56, width:.50, azimuth:.19, elevation:.08},
    shell: {height: 1.08, width:1.00, azimuth:-.16, elevation:.09},
    outfit: {height: 2.22, width: 1.28, azimuth: .26, elevation: .09},
    ski:    {height: 1.25, width: 2.14, azimuth: .99, elevation: .77},
    bike:   {height: 1.32, width: 2.13, azimuth: 1.27, elevation: .13},
    snowboard:{height:1.90,width:1.24,azimuth:-.09,elevation:.04},
    skate:  {height: 1.06, width: .67, azimuth: -.06, elevation: .06}
  };
  function create(T, camera, canvas, floor, reduced) {
    const stage = document.getElementById('fitting-stage');
    const subject = new T.Vector3(), focus = new T.Vector3(), eye = new T.Vector3();
    const rect = {width: 1, height: 1, shiftX: 0, shiftY: 0};
    let closeup = '', active = false, category = 'outfit', yaw = 0, pitch = 0, standby = 0;
    let shiftX = 0, shiftY = 0, aimReady = false;
    function measure() {
      if (!active) return;
      const box = stage.getBoundingClientRect(), screen = canvas.getBoundingClientRect();
      if (!box.width || !box.height) return;
      rect.width = box.width;
      rect.height = box.height;
      rect.shiftX = screen.width / 2 - (box.left - screen.left + box.width / 2);
      rect.shiftY = screen.height / 2 - (box.top - screen.top + box.height / 2);
    }
    new ResizeObserver(measure).observe(stage);
    function select(next) {
      if (next !== category) { closeup='';category = next; yaw = pitch = 0; standby = .8; }
    }
    function open() {
      active = true; closeup='';category = 'outfit'; yaw = pitch = 0; standby = .85; aimReady = false;
      shiftX = camera.view?.enabled ? camera.view.offsetX : 0;
      shiftY = camera.view?.enabled ? camera.view.offsetY : 0;
      measure();
    }
    function close() {
      active = false;
      camera.clearViewOffset();
    }
    function rotate(dx, dy) {
      yaw -= dx * .008;
      pitch = T.MathUtils.clamp(pitch + dy * .004, -.48, .84);
      standby = 2.4;
    }
    function frame(next) {
      closeup=next; yaw=pitch=0; standby=1.6;
    }
    function update(s, model, dt) {
      const shot = framing[closeup || category], w = canvas.clientWidth, h = canvas.clientHeight;
      const fov = 37, tangent = Math.tan(T.MathUtils.degToRad(fov / 2));
      const mix = reduced.matches ? 1 : -Math.expm1(-7 * dt);
      if(closeup){
        model.headAnchor.getWorldPosition(subject);
        subject.y-=closeup==='portrait'?.095:.32;
      }else model.focusAnchor(category, subject);
      if (!aimReady) {
        focus.copy(subject);
        // A mid-ride visit starts on the summit without flying through kilometres of terrain.
        if (camera.position.distanceToSquared(subject) > 18 ** 2) {
          camera.position.set(subject.x + 1.6, subject.y + 1.2, subject.z + 5);
        }
        measure(); aimReady = true;
      }
      const radius = Math.max(shot.height * h / rect.height, shot.width * h / rect.width) / (2 * tangent);
      standby -= dt;
      if (!reduced.matches && standby < 0) yaw += dt * .060;
      const angle = s.heading + shot.azimuth + yaw;
      const lift = T.MathUtils.clamp(shot.elevation + pitch, -.28, 1.25);
      const planar = radius * Math.cos(lift);
      eye.set(subject.x + Math.sin(angle) * planar, subject.y + radius * Math.sin(lift), subject.z - Math.cos(angle) * planar);
      eye.y = Math.max(eye.y, floor(eye.x, eye.z) + .13);
      camera.position.lerp(eye, mix);
      camera.position.y = Math.max(camera.position.y, floor(camera.position.x, camera.position.z) + .13);
      focus.lerp(subject, mix);
      camera.up.set(0, 1, 0); camera.lookAt(focus);
      camera.near = .055;
      camera.fov += (fov - camera.fov) * mix;
      shiftX += (rect.shiftX - shiftX) * mix;
      shiftY += (rect.shiftY - shiftY) * mix;
      camera.setViewOffset(w, h, shiftX, shiftY, w, h);
    }
    return {open, close, select, rotate, frame, update, get active() { return active; }};
  }
  globalThis.ValleyWardrobeCamera = {create};
})();
