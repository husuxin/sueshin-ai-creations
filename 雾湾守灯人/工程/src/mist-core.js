import * as T from 'three';

// A dark pearl under moving ribbons of fog. The six fragments part when the
// first element exposes the pearl, leaving the second element a clear target.
export function createMistCore(scene) {
  const root = new T.Group();
  scene.add(root);
  const pigment = new T.Color();
  const uniforms = {
    uTime: {value: 0}, uOpen: {value: 0}, uTint: {value: pigment},
  };
  const skin = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vEye;
      void main() {
        vLocal = position;
        vNormal = normalMatrix * normal;
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        vEye = -eye.xyz;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 vLocal; varying vec3 vNormal; varying vec3 vEye;
      uniform vec3 uTint; uniform float uTime; uniform float uOpen;
      void main() {
        vec3 p = normalize(vLocal);
        float phase = atan(p.z, p.x) * 3. + p.y * 16. - uTime * 1.9;
        float wisp = .5 + .5 * sin(phase + 1.8 * sin(p.y * 6. + uTime) + .6 * sin(p.x * 11.));
        float rim = pow(1. - max(0., dot(normalize(vNormal), normalize(vEye))), 2.1);
        vec3 colour = mix(vec3(.018,.028,.065), uTint * .58, wisp*wisp);
        colour += uTint * (pow(wisp, 12.) * .55 + rim*.95);
        colour += vec3(.75,.94,1.) * pow(wisp, 45.) * (.2 + uOpen*.65);
        gl_FragColor = vec4(colour, 1.);
      }`,
  });
  const pearl = new T.Mesh(new T.SphereGeometry(.71, 36, 24), skin);
  root.add(pearl);
  const shell = new T.Group();
  shell.rotation.z = -.28;
  root.add(shell);
  const copper = new T.MeshStandardMaterial({color:0xb59165,emissive:0x563e30,flatShading:true,roughness:.62});
  const enamel = new T.MeshStandardMaterial({color:0x294958,emissive:0x183740,roughness:.42,flatShading:true});
  const light = new T.MeshBasicMaterial({color:0xb3e3e9});
  const shards = [];
  const fragment = new T.OctahedronGeometry(1);
  for (let i=0;i<6;i++) {
    const spoke = new T.Group();
    spoke.rotation.y = i*Math.PI/3;
    shell.add(spoke);
    const plate = new T.Mesh(fragment,i%2?copper:enamel);
    plate.scale.set(.2,.54,.17);
    plate.rotation.z=-.32;
    spoke.add(plate);
    const tip = new T.Mesh(fragment,light);
    plate.add(tip);
    tip.scale.set(.24,.58,.28);
    tip.position.set(.85,0,0);
    shards.push(plate);
  }
  const ring = new T.Mesh(new T.TorusGeometry(.96,.018,6,96,Math.PI*1.72),light);
  root.add(ring);

  return {
    root,
    tint(hex) { pigment.set(hex); light.color.copy(pigment); },
    animate(time, open, progress) {
      const opening = open ? 1 : progress*.6;
      uniforms.uTime.value = time;
      uniforms.uOpen.value = opening;
      shell.rotation.y = time*.5;
      for (const plate of shards) plate.position.set(.78 + opening*.32, opening*.09, 0);
      ring.rotation.set(.92+.14*Math.sin(time*.6), time*.43, -.3);
      pearl.rotation.y = time*.24;
      pearl.scale.setScalar(.97+.035*Math.sin(time*3)+.07*opening);
    }
  };
}
