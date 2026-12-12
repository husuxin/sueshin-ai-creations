'use strict';
const assert = require('node:assert/strict');
const T = require('../../vendor/three.min.js');
require('../wardrobe.js');
require('../skier.js');
require('../gear-model.js');

const {catalog, defaults} = ValleyWardrobe;
for (const gear of ['ski', 'bike', 'skate', 'snowboard', 'wingsuit']) {
  const rig = ValleyGearModel.create(T, gear), meshes = [];
  rig.root.traverse(object => { if (object.isMesh) meshes.push(object); });
  assert.equal(meshes.length, gear === 'ski' ? 1 : 2);
  const batches = meshes.map(mesh => ({geometry: mesh.geometry, material: mesh.material}));
  function channels(mesh) {
    return ['position', 'uv', 'color', 'kitFinish'].map(key => mesh.geometry.getAttribute(key).array.slice());
  }
  const original = meshes.map(channels);
  const skull=rig.headAnchor.userData.index;
  const {skinIndex,position,kitFinish}=meshes[0].geometry.attributes;
  function visibleVisor() {
    for(let i=0;i<skinIndex.count;i++){
      if(skinIndex.getX(i)===skull&&kitFinish.getY(i)>.90&&position.getZ(i)<-.10)return true;
    }
    return false;
  }
  assert.equal(visibleVisor(),gear!=='skate',gear+' visor in the default outfit');
  for (const category of (catalog[gear]?['outfit', gear]:['outfit'])) {
    for (const {id} of catalog[category]) {
      rig.applyAppearance({...defaults, [category]: id});
      if (category==='outfit')assert.equal(visibleVisor(),gear!=='skate'&&id!=='street',gear+' visor on '+id);
      if (id !== defaults[category]) assert.notDeepEqual(meshes.map(channels), original);
      meshes.forEach((mesh, i) => {
        assert.equal(mesh.geometry, batches[i].geometry);
        assert.equal(mesh.material, batches[i].material);
        assert.ok(!Array.isArray(mesh.material), 'A print must share its existing draw call');
      });
    }
  }
  rig.applyAppearance({...defaults, outfit: 'club', accessory: true});
  const withEars = meshes.map(mesh => mesh.geometry.attributes.position.array.slice());
  rig.applyAppearance({...defaults, outfit: 'club', accessory: false});
  assert.notDeepEqual(meshes.map(mesh => mesh.geometry.attributes.position.array), withEars);
  rig.setGhost(.28);
  rig.applyAppearance(defaults);
  assert.deepEqual(meshes.map(channels), original, 'Switching back restores every print and accessory');
  for (const {material} of batches) {
    assert.equal(material.opacity, .28);
    assert.ok(material.transparent && !material.depthWrite);
  }
}
console.log('Five outfits and sixteen gear prints reuse the original skinned geometry, including accessory and ghost changes.');
