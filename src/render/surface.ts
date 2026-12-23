import * as THREE from 'three';
/** TEST Mittelweg: Oberflächenstruktur, Sonne für durchscheinende Blätter. */
export const sunU = { dir: { value: new THREE.Vector3(0, 1, 0) }, col: { value: new THREE.Color(1, 1, 1) } };
export const NOISE = `
float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p){ return n3(p)*.5+n3(p*2.07+3.1)*.27+n3(p*4.3+7.7)*.15+n3(p*8.9+1.3)*.08; }
vec3 bumpN(vec3 n,vec3 vp,float h){ vec3 sx=dFdx(-vp),sy=dFdy(-vp),r1=cross(sy,n),r2=cross(n,sx); float d=dot(sx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-g); }`;
/** 1 Holz, 2 Stein, 3 Putz, 4 Reet, 6 Rinde, 7 Birke, 9 Metall, 10 behauener Stein, 0 glatt */
export function kindOf(c: number): number {
  if ([0xb4593e, 0xa34c34, 0xc06a4c, 0x5a5078, 0x4b4266, 0x6b608c].includes(c)) return 2;
  if ([0x9c4f35, 0x8b432d, 0x5d6b76, 0x4f5c67].includes(c)) return 5; if (c === 0xe9d9b8) return 3; if (c === 0xc9a75c || c === 0xb8954c) return 4;
  const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, M = Math.max(r, g, b), s = M ? (M - Math.min(r, g, b)) / M : 0;
  if (s < 0.16 && M > 60 && M < 205) return 2; return r > g && g > b && s > 0.3 && s < 0.78 && M < 205 && g / r > 0.45 && g / r < 0.86 ? 1 : 0;
}
export function surface(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) {
  s.uniforms.uMD = sunU.dir; s.uniforms.uMC = sunU.col;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT; varying vec4 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vT; uniform vec3 uMD,uMC; float tH=0.;\n' + NOISE)
    .replace('#include <color_fragment>', `#include <color_fragment>
    { float k=floor(vT.w+.001); vec3 q=vT.xyz+fract(vT.w)*41.; float far=length(vViewPosition), near=1.-smoothstep(14.,55.,far); float v=1.;
      // Erst je Material die Maßstäbe wählen, dann das Rauschen einmal für alle berechnen: Eigene Aufrufe je Material vervielfachen die Übersetzungszeit beim Start.
      if(k>0.){ vec3 pa=q*3.,pb=q*17.,pm=q*1.6+9.,pn=q*3.312+21.73; float bend=0.;
      if(k==1.){ pa=q*vec3(.9,3.,3.); pb=q*vec3(1.6,30.,30.); bend=5.; pm=q*vec3(5.,130.,130.); }
      else if(k==3.){ pa=q*2.; pb=q*22.; }
      else if(k==4.){ pm=q.yxz*vec3(5.,60.,60.); pn=q.yxz*vec3(9.,140.,140.); }
      else if(k==5.) pa=q*9.;
      else if(k==6.){ pa=q*vec3(2.2,11.,11.); pm=q*vec3(9.,40.,40.); }
      else if(k==7.){ pa=q*vec3(9.,2.2,2.2); pm=q*30.; }
      else if(k==8.){ pa=q*4.; pm=q*70.; }
      else if(k==9.){ pa=q*14.; pm=q*vec3(14.,220.,60.); }
      else if(k==10.){ pa=q*9.; pb=q*46.; }
      float a=f3(pa), b=f3(pb+a*bend), m=n3(pm), n=n3(pn);
      if(k==1.){ float ln=smoothstep(.36,.5,b); v=.62+.34*ln+.42*(a-.2)+.12*m; tH=(b*.7+ln*.3)*.007; }
      else if(k==2.){ v=.6+a*.5+b*.36; tH=a*.022+b*.011; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.98,.72),smoothstep(.52,.7,m*.5+n*.27+.115)*.6); }
      else if(k==3.){ v=.8+a*.25+b*.14; tH=a*.012+b*.004; }
      else if(k==4.){ float g=m*.6+n*.4; v=.5+g*.9; tH=g*.012; }
      else if(k==5.){ float c=vT.x/.25+fract(vT.w*7.3), id=floor(c), e=abs(fract(c)-.5)*2., t=h1(vec3(id,floor(fract(vT.w)*97.),3.)); float gap=smoothstep(1.,.88,e); v=(.72+t*.42+(a-.5)*.4)*mix(.3,1.,gap); tH=gap*.012+(1.-e*e)*.006+a*.006; }
      else if(k==6.){ float r=abs(a-.5)*2.; v=.42+pow(r,.55)*.85+m*.2; tH=pow(r,.6)*.035; }
      else if(k==7.){ float w=smoothstep(.6,.72,a); v=mix(.88+m*.14,.2,w); tH=-w*.006; }
      else if(k==8.) v=.95+(m-.5)*.1+(a-.5)*.12;
      else if(k==9.){ v=.86+a*.2+m*.08; tH=a*.0012; }
      else if(k==10.){ v=.66+a*.42+b*.3; tH=a*.004+b*.0016; } }
      diffuseColor.rgb*=mix(1.,v,mix(.55,1.,near)); tH*=near; }`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(tH!=0.) normal=bumpN(normal,vViewPosition,tH);')
    // Metall spiegelt Himmel und Boden angedeutet und glänzt zur Sonne.
    .replace('#include <opaque_fragment>', `if(floor(vT.w+.001)==9.){ vec3 V=normalize(vViewPosition); float up=dot(reflect(-V,normal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz), fr=pow(1.-max(dot(V,normal),0.),4.);
      outgoingLight*=mix(.5,1.5,smoothstep(-.45,.65,up))+fr*.5; outgoingLight+=mix(diffuseColor.rgb,vec3(1.),.25)*uMC*pow(max(dot(normal,normalize(V+normalize((viewMatrix*vec4(uMD,0.)).xyz))),0.),48.)*.6; }
#include <opaque_fragment>`);
}
