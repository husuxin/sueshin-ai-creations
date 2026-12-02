// Small-radius ambient occlusion for recessed openings, stone courses and vegetation.
// Its sampling radius is in model units so it stays subtle when the camera moves.
window.createDaylightPass=function(T,renderer){
  if(!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float')){
    return {draw(scene,camera){renderer.render(scene,camera);}};
  }
  const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  rt.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),size=new T.Vector2();
  const uniforms={beauty:{value:rt.texture},depthMap:{value:rt.depthTexture},texel:{value:new T.Vector2()},lens:{value:new T.Vector2()},clip:{value:new T.Vector2()}};
  const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    varying vec2 st;uniform sampler2D beauty,depthMap;uniform vec2 texel,lens,clip;
    float zAt(vec2 uv){float d=texture2D(depthMap,uv).r;return clip.x*clip.y/(d*(clip.y-clip.x)-clip.y);}
    vec3 pointAt(vec2 uv){float z=zAt(uv);return vec3((uv-.5)*lens*(-z),z);}
    float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
    void main(){
      vec3 base=texture2D(beauty,st).rgb;
      vec3 pos=pointAt(st);
      vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
      if(-pos.z<clip.y*.95){
        float sum=0.;
        for(int i=0;i<16;i++){
          float f=float(i)+.5;float angle=f*2.399963;
          float rad=.055+1.04*f/16.;
          vec2 off=vec2(cos(angle),sin(angle))*rad/(lens*max(-pos.z,.5));
          vec3 d=pointAt(st+off)-pos;float dist=length(d);
          sum+=max(dot(n,d)/max(.001,dist)-.075,0.)*(1.-smoothstep(.06,1.55,dist));
        }
        base*=max(.67,1.-sum*.132);
        // Gently filter subpixel/high-contrast edges of railings and roof tile rows.
        vec3 nw=texture2D(beauty,st+texel*vec2(-.65,.65)).rgb;
        vec3 ne=texture2D(beauty,st+texel*.65).rgb;
        vec3 sw=texture2D(beauty,st-texel*.65).rgb;
        vec3 se=texture2D(beauty,st+texel*vec2(.65,-.65)).rgb;
        float lo=min(min(lum(nw),lum(ne)),min(lum(sw),lum(se)));
        float hi=max(max(lum(nw),lum(ne)),max(lum(sw),lum(se)));
        base=mix(base,(nw+ne+sw+se)*.25,.09*smoothstep(.09,.5,(hi-lo)/max(hi,.12)));
        gl_FragColor=vec4(base,1.);
        #include <tonemapping_fragment>
      }else{gl_FragColor=vec4(base,1.);}
      #include <colorspace_fragment>
    }`});
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  return {draw(scene,camera){
    renderer.getDrawingBufferSize(size);
    if(rt.width!==size.x||rt.height!==size.y){rt.setSize(size.x,size.y);uniforms.texel.value.set(1/size.x,1/size.y);}
    const span=2*Math.tan(T.MathUtils.degToRad(camera.fov*.5));
    uniforms.lens.value.set(camera.aspect*span,span);uniforms.clip.value.set(camera.near,camera.far);
    renderer.setRenderTarget(rt);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(screen,ortho);
  }};
};
