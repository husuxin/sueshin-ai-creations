// Small painted metalwork, stone and carpentry. Bake each rigid assembly into one draw call.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
const upright = new T.Vector3(0, 1, 0);
const finish = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
finish.onBeforeCompile = shader => {
  shader.vertexShader='varying vec3 timber;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n timber=position;');
  shader.fragmentShader='varying vec3 timber;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
    // A continuous grain across the wooden boards and salt-streaked plaster.
    vec2 plane=vec2(timber.x+timber.z,timber.y+.31*timber.z);
    float veins=sin(plane.x*7.7+sin(plane.y*2.)*.65);
    float bands=sin(plane.y*148.+veins*3.7);
    float wear=sin(plane.x*26.+plane.y*15.)*sin(plane.y*11.-plane.x*7.);
    float grain=1.+.095*wear+.06*bands*(1.-smoothstep(.012,.043,fwidth(plane.y)));
    vec3 shade=mix(vec3(.17,.23,.28),vec3(.29,.35,.41),smoothstep(-.1,1.,timber.y));
    outgoingLight=(outgoingLight+diffuseColor.rgb*shade)*grain;
    #include <opaque_fragment>
  `);
};

export function craft() {
  const pieces = [];
  const transform = new T.Object3D();
  function add(geometry, tint, x = 0, y = 0, z = 0, rotation = [0, 0, 0], scale = [1, 1, 1]) {
    transform.position.set(x, y, z);
    transform.rotation.set(...rotation);
    transform.scale.set(...scale);
    transform.updateMatrix();
    geometry.applyMatrix4(transform.matrix);
    const triangles = geometry.index ? geometry.toNonIndexed() : geometry;
    triangles.deleteAttribute('uv');
    triangles.clearGroups();
    const vertices = triangles.getAttribute('position').count;
    const rgb = new Float32Array(vertices * 3);
    const color = new T.Color(tint);
    for (let i = 0; i < vertices; i += 3) {
      // Keep adjacent triangles close in value, like modulated pigment on a carved face.
      const value = 0.97 + 0.05 * Math.sin((i - i % 6 + pieces.length) * 2.17);
      for (let j = i; j < i + 3; j++) {
        rgb[j * 3] = color.r * value;
        rgb[j * 3 + 1] = color.g * value;
        rgb[j * 3 + 2] = color.b * value;
      }
    }
    triangles.setAttribute('color', new T.BufferAttribute(rgb, 3));
    pieces.push(triangles);
  }
  function box(c, x, y, z, w, h, d, rotation) {
    add(new T.BoxGeometry(w, h, d), c, x, y, z, rotation);
  }
  function lathe(c, x, y, z, profile, sides = 12) {
    add(new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), sides), c, x, y, z);
  }
  function spar(c, a, b, r, rTop = r) {
    const p = new T.Vector3(...a), delta = new T.Vector3(...b).sub(p);
    const height = delta.length();
    const axis = new T.Quaternion().setFromUnitVectors(upright, delta.normalize());
    const geom = new T.CylinderGeometry(rTop, r, height, 7).applyQuaternion(axis);
    p.addScaledVector(delta, height / 2);
    add(geom, c, p.x, p.y, p.z);
  }
  function cord(c, points, r, segments = 16) {
    const path = new T.CatmullRomCurve3(points.map(v => new T.Vector3(...v)));
    add(new T.TubeGeometry(path, segments, r, 5, false), c);
  }
  function build(parent) {
    const mesh = new T.Mesh(mergeGeometries(pieces), finish);
    parent.add(mesh);
    return mesh;
  }
  return { add, box, lathe, spar, cord, build };
}

// A faceted fan of light from the lantern lens, thinning into the sea mist.
export function sweeper(parent) {
  const length = 12;
  const cone = new T.CylinderGeometry(1.4, .13, length, 24, 1, true);
  cone.translate(0, length / 2, 0).rotateZ(-Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending,
    vertexShader: `varying float along; varying vec3 normalEye; varying vec3 viewer;
      void main(){vec4 eye=modelViewMatrix*vec4(position,1.); along=clamp(position.x/12.,0.,1.);
      normalEye=normalMatrix*normal; viewer=-eye.xyz; gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `varying float along; varying vec3 normalEye; varying vec3 viewer;
      void main(){float face=abs(dot(normalize(normalEye),normalize(viewer)));
      float alpha=.21*pow(1.-along,1.8)*smoothstep(0.,.7,face);
      gl_FragColor=vec4(1.,.64,.26,alpha);
      #include <colorspace_fragment>
      }`,
  });
  const ray = new T.Mesh(cone,material);
  ray.position.y = .82;
  parent.add(ray);
  return ray;
}

// A small flock above the channel. All birds share a single animated mesh.
export function gulls(scene, water) {
  const count = 6, vertices = new Float32Array(count * 12 * 3);
  const geo = new T.BufferGeometry(), colors = [];
  const chalk = new T.Color('#fff1d3'), slate = new T.Color('#647384');
  for (let i = 0; i < count * 4; i++) {
    for (const tint of [slate, chalk, chalk]) colors.push(tint.r, tint.g, tint.b);
  }
  const positions = new T.BufferAttribute(vertices, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', positions);
  geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  const flock = new T.Mesh(geo, new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  flock.frustumCulled = false;
  scene.add(flock);
  return time => {
    for (let i = 0; i < count; i++) {
      const angle = time * .105 + i * .23;
      const x = 24 + Math.cos(angle) * (9 + i * .45), z = 5 + Math.sin(angle) * 8;
      const y = water + 6.1 + Math.sin(i * 1.8 + time * .38) * .52 + i * .31;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const flap = Math.sin(time * 4.6 + i * 1.7) * (.10 + .13 * Math.max(0, Math.sin(time + i)));
      let vertex = i * 12;
      const pt = (span, lift, forward) => positions.setXYZ(vertex++, x + span * dx - forward * dz,
        y + lift, z + span * dz + forward * dx);
      for (const side of [-1, 1]) {
        pt(0,0,-.12); pt(.37*side,.13+flap*.4,.13); pt(0,0,.21);
        pt(.79*side,flap,-.17); pt(0,0,-.12); pt(.37*side,.13+flap*.4,.13);
      }
    }
    positions.needsUpdate = true;
  };
}
