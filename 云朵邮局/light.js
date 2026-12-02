// A depth-aware contact shadow pass softens the joints of the miniature.
function createCloudLighting(T, renderer, scene, camera) {
  if (!renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float')) {
    return {resize(){},draw(){renderer.render(scene,camera);}};
  }
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true});
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const size=new T.Vector2();
  const screen=new T.Scene();
  const lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={ beauty:{value:target.texture},depthMap:{value:target.depthTexture},extent:{value:new T.Vector2()},clipRange:{value:camera.far-camera.near} };
  const material=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D beauty, depthMap;
      uniform vec2 extent;
      uniform float clipRange;
      varying vec2 st;
      void main(){
        vec4 color=texture2D(beauty,st);
        float depth=texture2D(depthMap,st).r;
        vec3 pos=vec3(st*extent,-depth*clipRange);
        vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
        if(color.a<.001){gl_FragColor=vec4(0.);return;}
        float occlusion=0.;
        for(int i=0;i<24;i++){
          float f=float(i)+.5, angle=f*2.399963;
          float radius=.032+.40*f/24.;
          vec2 offset=vec2(cos(angle),sin(angle))*radius;
          float neighbor=texture2D(depthMap,st+offset/extent).r;
          vec3 delta=vec3(offset,(depth-neighbor)*clipRange);
          float d=length(delta);
          occlusion+=max(0.,dot(normal,delta)/d-.07)*(1.-smoothstep(.025,.55,d));
        }
        float ao=clamp(1.-occlusion*0.115,.53,1.);
        gl_FragColor=vec4(color.rgb*vec3(ao,mix(ao,1.,.018),mix(ao,1.,.04)),color.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  return {
    resize(){
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x,size.y);
    },
    draw(){
      uniforms.extent.value.set((camera.right-camera.left)/camera.zoom,(camera.top-camera.bottom)/camera.zoom);
      uniforms.clipRange.value=camera.far-camera.near;
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      renderer.setRenderTarget(null);renderer.render(screen,lens);
    }
  };
}
