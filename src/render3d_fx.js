/* ===== render 3D, acabado: césped en bandas con brillo, neones HDR, bloom y ACES. Solo dibuja ===== */
var G3FX={ok:null,w:0,h:0};
var G3VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
function g3pitchMat(tex){
  return new THREE.ShaderMaterial({uniforms:{map:{value:tex}},
    vertexShader:'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.0);vW=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
    /* las bandas alternas cambian sobre todo la rugosidad: unas devuelven más el brillo de los focos */
    fragmentShader:'uniform sampler2D map;varying vec2 vUv;varying vec3 vW;void main(){vec3 base=texture2D(map,vUv).rgb;'+
      'float band=mod(floor((vW.x+150.0)/75.0),2.0);vec3 H=normalize(normalize(vec3(-0.2,0.5,-0.84))+normalize(cameraPosition-vW));'+
      'float s=pow(max(H.y,0.0),mix(70.0,22.0,band));base*=1.0+0.05*band;base+=vec3(0.72,0.82,1.0)*s*mix(0.11,0.04,band);gl_FragColor=vec4(base,1.0);}'});
}
/* material sin luz cuyo color puede pasar de 1: es lo único que alimenta el bloom */
function g3hdr(hex,k,extra){
  var o=extra||{},m=new THREE.MeshBasicMaterial(o);
  m.color.set(hex).multiplyScalar(k);return m;
}
function g3neon(S){
  var C=THEME.color;
  S.add(new THREE.Mesh(g3quad([-150,-29.5,14],[1200,-29.5,14],[1200,-29.5,16],[-150,-29.5,16],1,1),g3hdr(C.neon,2.1,{side:THREE.DoubleSide})));
  S.add(new THREE.Mesh(g3quad([-260,-103,45],[PL+260,-103,45],[PL+260,-105,48],[-260,-105,48],1,1),g3hdr(C.magenta,2,{side:THREE.DoubleSide})));
  [0.06,0.35,0.65,0.94].forEach(function(f){
    var m=new THREE.SpriteMaterial({map:G3.tex.glow,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false});
    m.color.set(C.light).multiplyScalar(2.2);
    var s=new THREE.Sprite(m);s.scale.set(64,40,1);s.position.set(PL*f,70,-126);S.add(s);
  });
}
function g3fxShader(uniforms,body){
  return new THREE.ShaderMaterial({uniforms:uniforms,vertexShader:G3VS,fragmentShader:'varying vec2 vUv;'+body,depthTest:false,depthWrite:false});
}
function g3fxInit(R){
  /* sin WebGL2 con búferes de coma flotante (equipos antiguos) se dibuja como antes, sin acabado */
  if(!R.capabilities.isWebGL2||!R.extensions.has('EXT_color_buffer_float'))return false;
  var opt={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false};
  var F=G3FX;
  F.scene=new THREE.WebGLMultisampleRenderTarget(16,16,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,stencilBuffer:false});
  F.scene.samples=4;
  F.a=new THREE.WebGLRenderTarget(4,4,opt);F.b=new THREE.WebGLRenderTarget(4,4,opt);
  F.bright=g3fxShader({t:{value:null},th:{value:THEME.render.bloomThreshold}},
    'uniform sampler2D t;uniform float th;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*(max(l-th,0.0)/max(l,0.001))*2.0,1.0);}');
  F.blur=g3fxShader({t:{value:null},d:{value:new THREE.Vector2()}},
    'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vUv).rgb*0.227;'+
    'c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*0.316;c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*0.070;gl_FragColor=vec4(c,1.0);}');
  F.comp=g3fxShader({t:{value:null},tb:{value:null},bloom:{value:0},exposure:{value:THEME.render.exposure}},
    'uniform sampler2D t;uniform sampler2D tb;uniform float bloom;uniform float exposure;'+
    'vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}'+
    'void main(){vec3 c=texture2D(t,vUv).rgb+texture2D(tb,vUv).rgb*bloom;'+
    'c=pow(aces(pow(max(c,vec3(0.0)),vec3(2.2))*exposure),vec3(1.0/2.2));'+
    'float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,1.08);c=(c-0.5)*1.04+0.5;'+
    'c+=vec3(-0.004,0.002,0.02)*(1.0-l);gl_FragColor=vec4(c,1.0);}');
  F.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  F.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),F.comp);F.quad.frustumCulled=false;
  F.pass=new THREE.Scene();F.pass.add(F.quad);
  return true;
}
function g3pass(R,mat,target){G3FX.quad.material=mat;R.setRenderTarget(target);R.render(G3FX.pass,G3FX.cam);}
function g3render(R,S,C){
  var F=G3FX;
  if(F.ok===null){try{F.ok=g3fxInit(R);}catch(e){F.ok=false;}}
  if(!F.ok){R.render(S,C);return;}
  var w=R.domElement.width,h=R.domElement.height,qw=Math.max(4,w>>2),qh=Math.max(4,h>>2),i;
  if(w!==F.w||h!==F.h){F.w=w;F.h=h;F.scene.setSize(w,h);F.a.setSize(qw,qh);F.b.setSize(qw,qh);}
  R.setRenderTarget(F.scene);R.render(S,C);
  /* si el equipo va justo y ya se ha bajado la resolución, se quita el bloom */
  var glow=G3.prs>0.75;
  if(glow){
    F.bright.uniforms.t.value=F.scene.texture;g3pass(R,F.bright,F.a);
    for(i=1;i<=2;i++){
      F.blur.uniforms.t.value=F.a.texture;F.blur.uniforms.d.value.set(i/qw,0);g3pass(R,F.blur,F.b);
      F.blur.uniforms.t.value=F.b.texture;F.blur.uniforms.d.value.set(0,i/qh);g3pass(R,F.blur,F.a);
    }
  }
  F.comp.uniforms.t.value=F.scene.texture;F.comp.uniforms.tb.value=F.a.texture;F.comp.uniforms.bloom.value=glow?THEME.render.bloomIntensity:0;
  g3pass(R,F.comp,null);
}
