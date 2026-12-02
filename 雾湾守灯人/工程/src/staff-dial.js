// Enamel dial mounted under the crystal. All twelve engraved faces share one texture.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const marks = {
  fire: 'M3 -31 C13 -14 24 -9 19 9 C29 4 27 -3 26 -6 C41 19 19 35 2 34 C-19 33 -32 18 -24 1 C-23 12 -15 13 -13 7 C-19 -6 3 -14 3 -31Z M3 24 Q-5 13 4 3 Q3 12 12 17 Q11 23 3 24Z',
  frost: 'M0 -33V33 M-29 -17L29 17 M-29 17L29 -17 M-9 -24L0 -16L9 -24 M-9 24L0 16L9 24 M-25 -5L-15 -9L-17 -20 M25 5L15 9L17 20 M-25 5L-15 9L-17 20 M25 -5L15 -9L17 -20',
  wind: 'M-30 -8H10 C28 -8 29 -31 13 -30 Q4 -29 4 -22 M-25 4H19 Q35 4 30 -11 M-18 16H6 C26 16 22 34 9 31 Q4 30 4 25',
  growth: 'M-1 31Q-4 12 8 -7 M-2 19Q-29 17 -30 -6Q-8 -8 -2 13 M3 7Q0 -22 30 -29Q32 -4 3 7Z',
  explosion: 'M0 -33L7 -10L24 -23L15 -4L33 -1L13 7L23 27L4 15L-3 34L-9 13L-29 23L-15 5L-33 -4L-12 -9L-22 -25L-4 -15Z',
  singularity: 'M-31 12C-22 -4 11 -18 28 -14C40 -9 21 9 1 17C-17 25 -38 27 -31 12Z M-14 2A17 17 0 1 1 14 13',
  tornado: 'M-28 -22Q-3 -37 23 -25Q41 -11 4 -9Q-23 -9 -19 -18Q-16 -23 -4 -23 M-21 -2Q10 6 23 -6 M-15 8Q4 15 15 6 M-7 19Q9 20 10 13 M-4 29L3 25',
  time: 'M-21 -28H21 M-21 28H21 M-15 -22C-15 -8 -8 -5 0 0C8 5 15 8 15 22H-15C-15 8 -8 5 0 0C8 -5 15 -8 15 -22Z M-8 -14H8 M-6 17L0 12L6 17',
  water:'M0 -32 C-3 -20 -24 0 -24 12 A24 24 0 0 0 24 12 C24 -1 5 -23 0 -32Z M-15 13Q-15 22 -4 25',
  lightning:'M4 -32L-22 5H-4L-11 33L27 -12L8 -9L20 -32Z',
  stone:'M-31 23L-20 -7L-7 -19L7 -12L13 -26L28 0L32 23Z M-20 -7L-7 0L0 22 M13 -24L13 4L28 0',
  cleave: 'M-31 26L-8 -7L28 -30L8 5Z M-24 -13L-16 -23 M17 18L27 7',
};

export function createStaffDial() {
  const size = 160;
  const keys = Object.keys(marks);
  const sheet = document.createElement('canvas');
  sheet.width = size * 3;
  sheet.height = size * 4;
  const ctx = sheet.getContext('2d');
  keys.forEach((key, index) => {
    ctx.save();
    ctx.translate(size * ((index % 3) + 0.5), size * (Math.floor(index / 3) + 0.5));
    ctx.strokeStyle = '#e2b66a';
    ctx.lineWidth = 2.6;
    for (const r of [66, 74]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.rotate(i * TAU / 24);
      ctx.beginPath();
      ctx.moveTo(0, -65);
      ctx.lineTo(0, i % 6 ? -60 : -54);
      ctx.stroke();
      ctx.restore();
    }
    ctx.scale(1.26, 1.26);
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff';
    const path = new Path2D(marks[key]);
    ctx.stroke(path);
    if (['fire', 'explosion', 'cleave'].includes(key)) {
      ctx.fillStyle = '#ffffff';
      ctx.fill(path, 'evenodd');
    }
    ctx.restore();
  });

  const texture = new THREE.CanvasTexture(sheet);
  const uniforms = {
    tDial: { value: texture }, cell: { value: new THREE.Vector2(0, 3) },
    glow: { value: new THREE.Color('#ff7a1c') }, charge: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D tDial; uniform vec2 cell;
      uniform vec3 glow; uniform float charge;
      void main(){
        vec2 p = vUv * 2.0 - 1.0;
        vec4 ink = texture2D(tDial, (vUv+cell)/vec2(3.,4.));
        float rim = length(p);
        vec3 enamel = mix(vec3(0.009,0.027,0.034),vec3(0.06,0.15,0.16),max(0.0,dot(p,vec2(-0.5,0.75))));
        vec3 pearl = mix(glow, vec3(1.0,0.93,0.74),0.45);
        vec3 pigment = mix(vec3(0.77,0.47,0.18),pearl*(1.15+charge),smoothstep(0.5,0.93,ink.b));
        float reflection = 0.055*exp(-20.0*abs(p.y-0.32*p.x-0.48));
        gl_FragColor = vec4(mix(enamel,pigment,ink.a)+reflection+0.02*rim,1.0);
      }`
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.038, 36), material);
  mesh.position.set(0, 0.033, 0.033);
  let current;
  return {
    mesh,
    update(key, colour, charge) {
      if (key !== current) {
        const index = Math.max(0, keys.indexOf(key));
        uniforms.cell.value.set(index % 3, 3 - Math.floor(index / 3));
        current = key;
      }
      uniforms.glow.value.copy(colour);
      uniforms.charge.value = charge;
    },
  };
}
