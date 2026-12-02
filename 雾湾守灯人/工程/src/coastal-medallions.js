// Painted faces of the three coastal spells, mounted behind the brass HUD rims.
const faces = {
  water: {
    sky:['#427c89','#0b324b'], halo:'#96e7df',
    layers:[
      ['#135079','M-22 7 Q-14 2 -8 6 Q-3 10 4 2 Q8 -4 3 -11 Q13 -8 15 1 Q20 12 9 17 Q-6 23 -22 15Z'],
      ['#51bdc9','M-24 8 Q-12 2 -6 8 Q0 13 7 4 Q12 -3 6 -10 Q12 -8 14 -2 Q18 7 10 13 Q1 19 -8 13 Q-15 9 -24 14Z'],
      ['#d4f4dd','M-24 9 Q-14 3 -6 8 Q2 13 7 4 Q10 0 9 -4 Q14 5 5 10 Q0 14 -6 11 Q-15 6 -24 11Z'],
      ['#a4e3de','M-4 -15 Q-3 -10 -6 -7 Q-10 -8 -7 -11Z M0 -9 Q1 -5 -2 -3 Q-4 -5 -2 -7Z'],
    ]},
  lightning: {
    sky:['#62557f','#211943'], halo:'#c7acea',
    layers:[
      ['#5e547c','M-24 2 Q-23 -6 -16 -5 Q-16 -12 -8 -12 Q-5 -19 4 -17 Q13 -17 14 -10 Q21 -11 24 -1Z'],
      ['#9a89ae','M-19 -3 Q-18 -10 -12 -8 Q-9 -15 -3 -13 Q1 -18 7 -13 Q-1 -14 -4 -9 Q-11 -10 -12 -6Z'],
      ['#976cf2','M3 -12 L-10 3 L-3 3 L-10 19 L11 -3 L3 -3 L9 -12Z'],
      ['#fff4c8','M5 -13 L-6 1 L1 1 L-6 14 L9 -3 L2 -2 L8 -13Z M8 4 L14 2 L12 8 L18 6 L9 14 L11 7 L6 8Z'],
    ]},
  stone: {
    sky:['#927346','#392f30'], halo:'#f2c289',
    layers:[
      ['#b39d76','M-24 14 L-16 0 L-9 -4 L-3 -13 L4 -10 L9 -16 L21 0 L24 14Z'],
      ['#63565b','M-9 -4 L-5 1 L-6 8 L-17 15 L-10 4Z M-3 -13 L2 -4 L1 6 L-5 13 L-2 0Z M9 -16 L18 -2 L15 6 L7 2 L12 -5Z'],
      ['#eac58d','M-24 9 L-8 6 L-4 8 L-18 13Z M-11 15 L1 8 L12 6 L16 8 L2 12Z M-1 3 L3 -5 L8 -8 L5 -1Z'],
      ['#9a704f','M-22 16 L-8 11 L4 12 L18 7 L23 12 L19 19 L-15 23Z'],
    ]}
};
export function coastalMedallion(key) {
  const face=faces[key],canvas=document.createElement('canvas');canvas.width=canvas.height=112;
  const c=canvas.getContext('2d');c.translate(56,56);c.scale(2,2);
  c.beginPath();c.arc(0,0,26,0,Math.PI*2);c.clip();
  const sky=c.createRadialGradient(-8,-10,1,2,3,33);
  sky.addColorStop(0,face.sky[0]);sky.addColorStop(1,face.sky[1]);c.fillStyle=sky;c.fillRect(-28,-28,56,56);
  for(let i=0;i<55;i++) {
    const a=i*2.39996,r=3+22*Math.sqrt(i/55);
    c.fillStyle=i%4?'#eedab333':face.halo;c.fillRect(r*Math.cos(a),r*Math.sin(a),i%4?.55:.95,.75);
  }
  for(const [colour,path] of face.layers){c.fillStyle=colour;c.fill(new Path2D(path));}
  c.strokeStyle='#d3b274';c.lineWidth=.82;c.beginPath();c.arc(0,0,24.8,0,Math.PI*2);c.stroke();
  return canvas.toDataURL();
}
