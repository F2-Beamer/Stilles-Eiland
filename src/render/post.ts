import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
/** TEST Mittelweg: weiche Schatten in Ecken und Lichtschein. */
export class Post {
  private a: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private c: THREE.WebGLRenderTarget; private bloom: UnrealBloomPass; private q = new FullScreenQuad(); private mA; private mC; private mO;
  constructor(private r: THREE.WebGLRenderer) {
    this.a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.a.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, format: THREE.RGBAFormat }); this.c = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.6, 1.25); const vs = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
    this.mA = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: vs.replace('vec2 v;', 'vec2 vUv;').replace('v=uv', 'vUv=uv'), uniforms: { d: { value: this.a.depthTexture }, inv: { value: new THREE.Matrix4() }, pr: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } }, fragmentShader: `varying vec2 vUv; uniform sampler2D d; uniform mat4 inv,pr; uniform vec2 px;
      // Immer die Mitte eines Tiefenpunkts abfragen: In halber Auflösung läge die Abfrage sonst genau auf der Kante zwischen zwei Zeilen und die Rundung erzeugte Querstreifen.
      vec3 P(vec2 u){ u=(floor(u/px)+.5)*px; vec4 p=inv*vec4(vec3(u,textureLod(d,u,0.).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec2 v=(floor(vUv/px-.25)+.5)*px; vec3 p=P(v); float z=-p.z; if(z>90.){ gl_FragColor=vec4(1.); return; } vec3 l=P(v-vec2(px.x,0)),r=P(v+vec2(px.x,0)),b=P(v-vec2(0,px.y)),t=P(v+vec2(0,px.y));
        vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p, dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p, n=normalize(cross(dx,dy)); float R=.75, sr=min(.16,R*pr[1][1]*.5/z), an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831, o=0.;
        for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., a=an+float(i)*2.39996; vec3 q=P(v+vec2(cos(a)*pr[0][0]/pr[1][1],sin(a))*sr*f)-p; float L=length(q); o+=max(0.,dot(q,n)/(L+1e-4)-.12-.004*z)*(1.-smoothstep(R*.5,R*1.4,L)); }
        float ao=clamp(1.-o/12.*2.3,0.,1.); gl_FragColor=vec4(vec3(mix(ao,1.,smoothstep(45.,90.,z))),1.); }` });
    this.mC = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: vs, uniforms: { t: { value: this.a.texture }, o: { value: this.ao.texture }, d: { value: this.a.depthTexture }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() } }, fragmentShader: `varying vec2 v; uniform sampler2D t,o,d; uniform vec2 px,nf; float Z(vec2 u){ float q=textureLod(d,u,0.).r*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-q*(nf.y-nf.x)); }
      void main(){ float z=Z(v),s=0.,w=0.; for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ vec2 u=v+(vec2(x,y)+.5)*px; float k=exp(-abs(Z(u)-z)*6./(1.+z*.12))+1e-4; s+=textureLod(o,u,0.).r*k; w+=k; } vec4 c=texture2D(t,v); float l=dot(c.rgb,vec3(.3,.6,.1)); gl_FragColor=vec4(min(c.rgb,vec3(40.))*mix(s/w,1.,smoothstep(.9,2.,l)),1.); }` });
    this.mO = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: vs, uniforms: { t: { value: this.c.texture } }, fragmentShader: `varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,v).rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec2 q=v-.5; gl_FragColor.rgb*=1.-dot(q,q)*.22;
      // Feine Streuung unterhalb einer Farbstufe, damit Verläufe am Himmel keine Streifen bilden.
      vec2 f=fract(sin(vec2(dot(gl_FragCoord.xy,vec2(12.9898,78.233)),dot(gl_FragCoord.xy,vec2(39.346,11.135))))*43758.5453); gl_FragColor.rgb+=(f.x+f.y-1.)/255.; }` });
  }
  /** Bereitet die Shader für das Bildziel vor, auf dem sie später laufen. */
  warm(s: THREE.Scene, c: THREE.Camera) { this.r.setRenderTarget(this.on ? this.a : null); this.r.compile(s, c); this.r.setRenderTarget(null); }
  /** Niedrige Qualität zeichnet ohne Zusatzdurchgänge. */
  on = true;
  size() { const s = this.r.getDrawingBufferSize(new THREE.Vector2()), w = s.x, h = s.y; this.a.setSize(w, h); this.c.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.bloom.setSize(w, h); this.mA.uniforms.px.value.set(1 / w, 1 / h); this.mC.uniforms.px.value.set(2 / w, 2 / h); }
  private pass(m: THREE.Material, t: THREE.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(t); this.q.render(this.r); }
  render(s: THREE.Scene, c: THREE.PerspectiveCamera) {
    if (!this.on) { this.r.setRenderTarget(null); this.r.render(s, c); return; }
    this.r.setRenderTarget(this.a); this.r.render(s, c); this.mA.uniforms.inv.value.copy(c.projectionMatrixInverse); this.mA.uniforms.pr.value.copy(c.projectionMatrix); this.mC.uniforms.nf.value.set(c.near, c.far);
    this.pass(this.mA, this.ao); this.pass(this.mC, this.c); this.bloom.render(this.r, this.c, this.c, 0, false); this.pass(this.mO, null);
  }
}
