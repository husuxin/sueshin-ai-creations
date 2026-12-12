// Resolve linear HDR once. Opposed depth samples estimate small contact shadows
// without requiring a normal pre-pass or another draw of the animated scene.
(() => {
  'use strict';
  function create(T,renderer){
    const direct=(scene,lens)=>renderer.render(scene,lens);
    const gl=renderer.getContext();
    if(!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float')||
       new URLSearchParams(location.search).get('fx')==='0')return {render:direct};
    const dims=new T.Vector2();
    const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
    const count=Array.from(samples||[]).filter(n=>n>1&&n<=4).pop()||0;
    const target=new T.WebGLRenderTarget(1,1,{
      type:T.HalfFloatType,samples:count,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
    });
    const uniform=value=>({value});
    const u={frame:uniform(target.texture),depth:uniform(target.depthTexture),pixel:uniform(new T.Vector2()),
      projection:uniform(new T.Vector3()),focal:uniform(1)};
    const screen=new T.Scene(),camera=new T.Camera(),geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
      vertexShader:`varying vec2 screenUV;
        void main(){screenUV=position.xy*.5+.5;gl_Position=vec4(position,1.);}`,
      fragmentShader:`
        varying vec2 screenUV;
        uniform sampler2D frame,depth;
        uniform vec2 pixel;
        uniform vec3 projection;
        uniform float focal;
        float meters(vec2 uv){
          return projection.x/(projection.y-projection.z*texture2D(depth,uv).r);
        }
        float horizon(float dz,float span,float rangeLimit){
          return dz*inversesqrt(span*span+dz*dz)*(1.-smoothstep(.15*rangeLimit,rangeLimit,abs(dz)));
        }
        float pairAO(vec2 axis,float scale,float z,float radius){
          vec2 delta=axis*pixel*scale;
          float span=z*scale/focal;
          // Opposite gradients cancel on a plane, even on steep snowfields.
          float a=horizon(z-meters(screenUV+delta),span,radius);
          float b=horizon(z-meters(screenUV-delta),span,radius);
          return max(a+b-.09,0.);
        }
        void main(){
          vec3 rgb=texture2D(frame,screenUV).rgb;
          float z=meters(screenUV);
          if(z<92.){
            float r=clamp(z*.032,.105,1.7);
            float px=clamp(focal*r/z,3.5,24.);
            float ao=pairAO(vec2(.87,.5),max(1.4,px*.13),z,r)
              +pairAO(vec2(-.5,.87),max(1.4,px*.18),z,r)
              +pairAO(vec2(.976,-.22),px*.36,z,r)
              +pairAO(vec2(.22,.976),px*.45,z,r)
              +pairAO(vec2(.66,.75),px*.72,z,r)
              +pairAO(vec2(-.75,.66),px*.86,z,r);
            rgb*=1.-min(.44,ao*.124)*(1.-smoothstep(25.,92.,z));
          }
          // Gentle veiling glare and micro-contrast without a bright halo along silhouettes.
          vec3 blur=(texture2D(frame,screenUV+pixel*vec2(1.23,.7)).rgb+
                     texture2D(frame,screenUV-pixel*vec2(1.23,.7)).rgb+
                     texture2D(frame,screenUV+pixel*vec2(.7,-1.23)).rgb+
                     texture2D(frame,screenUV-pixel*vec2(.7,-1.23)).rgb)*.25;
          float lum=dot(rgb,vec3(.2126,.7152,.0722));
          float delta=lum-dot(blur,vec3(.2126,.7152,.0722));
          rgb*=1.+.19*clamp(delta/(lum+.032),-.29,.37);
          rgb+=vec3(.0021,.0029,.0045)+.024*max(blur-1.,0.);
          vec2 q=screenUV*2.-1.;rgb*=1.-.065*dot(q,q);
          gl_FragColor=vec4(max(rgb,vec3(0.)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    const quad=new T.Mesh(geometry,material);quad.frustumCulled=false;screen.add(quad);
    let valid=true;
    function render(scene,lens){
      if(!valid)return direct(scene,lens);
      renderer.getDrawingBufferSize(dims);
      const w=dims.x,h=dims.y;
      const resize=target.width!==w||target.height!==h;
      if(resize)target.setSize(w,h);
      renderer.setRenderTarget(target);
      if(resize&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        renderer.setRenderTarget(null);target.dispose();valid=false;
        return direct(scene,lens);
      }
      const auto=renderer.info.autoReset;renderer.info.autoReset=false;renderer.info.reset();
      try{
        renderer.render(scene,lens);renderer.setRenderTarget(null);
        u.pixel.value.set(1/w,1/h);
        u.projection.value.set(lens.near*lens.far,lens.far,lens.far-lens.near);
        u.focal.value=h*.5*lens.projectionMatrix.elements[5];
        renderer.render(screen,camera);
      }finally{renderer.info.autoReset=auto;renderer.setRenderTarget(null)}
    }
    function compile(scene,lens){
      // Use the same linear target as the first play frame, so the warm-up
      // never allocates a duplicate set of tone-mapped materials.
      try{
        if(valid)renderer.setRenderTarget(target);
        renderer.compile(scene,lens);
      }finally{renderer.setRenderTarget(null)}
    }
    return {render,compile};
  }
  globalThis.ValleyOptics={create};
})();
