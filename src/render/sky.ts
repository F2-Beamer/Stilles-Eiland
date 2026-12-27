import * as THREE from 'three';
import { sun as sunHeight, hour, type Weather } from '../core/time';
import { clamp, smooth } from '../core/noise';
import { EXT } from '../core/terrain';
import { sunU } from './surface';

const col = (h: number) => new THREE.Color(h);
const mix = (o: THREE.Color, a: THREE.Color, b: THREE.Color, t: number) => o.copy(a).lerp(b, t);
const DAYTOP = col(0x4a9be0), DAYLOW = col(0xcfe8f2), DUSKTOP = col(0x54639c), DUSKLOW = col(0xffb27a), NIGHTTOP = col(0x0b1430), NIGHTLOW = col(0x26365c), GREY = col(0xa9b4bc), GREYN = col(0x232b3d);
const SUNDAY = col(0xfff1d6), SUNDUSK = col(0xff9a56), MOON = col(0x8fa8dc), TEAL = col(0x7fd8dc);

export class Sky {
  readonly group = new THREE.Group();
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x7a7358, 1);
  readonly fog = new THREE.Fog(0xffffff, 60, 900);
  readonly dir = new THREE.Vector3();
  night = 0;
  private u = { top: { value: col(0) }, low: { value: col(0) }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: col(0xffffff) }, night: { value: 0 }, cloud: { value: 0 }, time: { value: 0 } };
  private rain: THREE.LineSegments; private snow: THREE.Points; private drops: Float32Array; private flakes: Float32Array;
  private water: THREE.Mesh; private wu; private sky0 = col(0);

  constructor(scene: THREE.Scene, heights: THREE.Texture, shadow: number) {
    scene.fog = this.fog;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,low,sunDir,sunCol; uniform float night,cloud,time;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fb(vec2 p){ return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08; }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(low,top,pow(y,.55));
          float s=max(dot(v,sunDir),0.); c+=sunCol*(pow(s,6.)*.12+pow(s,60.)*.25)*(1.-cloud*.8);
          c=mix(c,sunCol*7.+1.,smoothstep(.9990,.9994,s)*(1.-night)*(1.-cloud*.9));
          float m=max(dot(v,-sunDir),0.); c=mix(c,vec3(.93,.95,1.),smoothstep(.9990,.9994,m)*night*(1.-cloud*.8)); c+=vec3(.2,.25,.4)*pow(m,90.)*night*.5;
          if(v.y>0.){ vec2 q=v.xz/(v.y+.12); vec2 sp=v.xz/(v.y+.6)*170.,g=floor(sp); float st=step(.994,h(g))*smoothstep(.32,.05,length(fract(sp)-.5)); c+=st*1.4*smoothstep(.55,1.,night)*(1.-cloud)*smoothstep(.02,.25,v.y)*(.5+.5*h(g+7.));
            float f=smoothstep(.62-cloud*.38,.85-cloud*.25,fb(q*1.3+time*.006)); float lit=clamp(.66+(fb(q*1.3+time*.006)-fb((q+sunDir.xz*.13)*1.3+time*.006))*3.4,0.,1.); vec3 cc=mix(mix(vec3(.62,.68,.78),vec3(1.12),lit),vec3(.62,.67,.72),cloud*.8)*mix(vec3(.12,.15,.25),vec3(1.),1.-night)*mix(vec3(1.),sunCol,.35); c=mix(c,cc,f*smoothstep(.02,.22,v.y)*.85); }
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    dome.renderOrder = -10; dome.frustumCulled = false; this.group.add(dome);

    this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadow, shadow); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    const c = this.sun.shadow.camera; c.left = c.bottom = -75; c.right = c.top = 75; c.near = 10; c.far = 420;
    this.group.add(this.sun, this.sun.target, this.hemi);

    this.wu = { tH: { value: heights }, uT: { value: 0 }, uSun: this.u.sunDir, uSunC: { value: col(0xffffff) }, uSky: { value: this.u.low.value }, uL: { value: 1 }, uRain: { value: 0 }, fogColor: { value: this.fog.color }, fogNear: { value: 0 }, fogFar: { value: 0 } };
    const wg = new THREE.PlaneGeometry(9000, 9000, 1, 1); wg.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(wg, new THREE.ShaderMaterial({
      transparent: true, uniforms: this.wu, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; uniform sampler2D tH; uniform float uT,uL,uRain,fogNear,fogFar; uniform vec3 uSun,uSunC,uSky,fogColor;
        vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
        float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
        float wv(vec2 p){ return nn(p*.16+uT*.12)*1.1+nn(p*vec2(.42,.3)-uT*.2)*.5+nn(mat2(.8,.6,-.6,.8)*p*.95+uT*.42)*.2+nn(mat2(.6,-.8,.8,.6)*p*2.3-uT*.6)*.075+nn(p*5.1+uT)*.02; }
        void main(){ float ground=texture2D(tH,(w.xz+${EXT}.)/${EXT * 2}.).r; if(abs(w.x)>${EXT}.||abs(w.z)>${EXT}.) ground=-14.;
          float depth=-ground; float dist=length(cameraPosition-w), fade=1./(1.+dist*.018), e=.08+dist*.004; float h0=wv(w.xz); vec3 n=normalize(vec3(-(wv(w.xz+vec2(e,0.))-h0)/e*.42*fade,1.,-(wv(w.xz+vec2(0.,e))-h0)/e*.42*fade));
          // Von unten: heller Spiegel mit einem klaren Fenster direkt über dem Taucher.
          if(cameraPosition.y<0.){ vec3 d=normalize(w-cameraPosition); float wob=h0*.12-.1, win=smoothstep(.58,.8,d.y+wob); vec3 c=mix(fogColor*1.25,uSky*1.1+uSunC*pow(max(dot(normalize(d+vec3(n.x,0.,n.z)*.35),uSun),0.),24.)*1.6,win); c+=uL*.1*smoothstep(.55,.75,nn(w.xz*1.3+uT*.35)); float f=smoothstep(fogNear,fogFar,dist); gl_FragColor=vec4(mix(c,fogColor,f),1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return; }
          vec3 v=normalize(cameraPosition-w); float fr=.02+.98*pow(1.-max(dot(v,n),0.),5.); float n1=nn(w.xz*2.2+uT*.25)*.6+nn(w.xz*5.7-uT*.3)*.4, n2=nn(w.xz*.45);
          vec3 shallow=vec3(.13,.47,.45),deep=vec3(.015,.13,.22); vec3 c=mix(shallow,deep,smoothstep(0.,7.,depth+(n2-.5)))*uL*(.86+h0*.14);
          c=mix(c,uSky*.92,clamp(fr*.9,0.,.9)); vec3 hv=normalize(uSun+v); c+=uSunC*pow(max(dot(n,hv),0.),420.)*5.;
          float edge=depth+sin(uT*.7+w.x*.12+w.z*.09)*.13+(n2-.5)*.2; float foam=smoothstep(.42,.02,edge)*smoothstep(.22,.6,n1+.18); foam=max(foam,smoothstep(.1,.0,abs(edge-.85))*smoothstep(.45,.7,n1)*.65);
          c=mix(c,vec3(.92,.96,.96)*uL,clamp(foam,0.,1.)*.85);
          float a=clamp(.32+smoothstep(0.,3.,depth)*.6+foam*.4+fr*.3,0.,.97);
          float fg=smoothstep(fogNear,fogFar,dist); c=mix(c,fogColor,fg); a=max(a,fg); gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.water.renderOrder = 1; this.group.add(this.water);

    const NR = 1800; this.drops = new Float32Array(NR * 6);
    for (let i = 0; i < NR; i++) { const x = (Math.random() - 0.5) * 36, y = Math.random() * 20, z = (Math.random() - 0.5) * 36; this.drops.set([x, y, z, x, y + 0.45, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(this.drops, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xc3d6e4, transparent: true, opacity: 0.4, fog: false }));
    this.flakes = new Float32Array(2500 * 3); for (let i = 0; i < this.flakes.length; i += 3) { this.flakes[i] = (Math.random() - 0.5) * 40; this.flakes[i + 1] = Math.random() * 20; this.flakes[i + 2] = (Math.random() - 0.5) * 40; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.flakes, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.9 }));
    for (const m of [this.rain, this.snow]) { m.frustumCulled = false; m.visible = false; this.group.add(m); }
  }
  setShadow(size: number) { if (this.sun.shadow.mapSize.x === size) return; this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }

  /** Unter Wasser: kurze Sicht, blaugrünes Licht, das mit der Tiefe abnimmt. */
  private dive(depth: number, day: number) {
    const k = Math.exp(-depth * 0.055), u = this.u; this.fog.color.setRGB(0.02 + 0.05 * k, 0.17 + 0.2 * k, 0.24 + 0.2 * k).multiplyScalar(0.16 + day * 0.84); this.fog.near = 0.5; this.fog.far = 24 + 16 * day;
    this.wu.uSky.value = this.sky0.copy(u.low.value); this.sun.intensity *= 0.25 + 0.5 * k; this.sun.color.lerp(TEAL, 0.5); this.hemi.color.lerp(TEAL, 0.55); this.hemi.groundColor.setHex(0x3f7f86); this.hemi.intensity = this.hemi.intensity * (0.5 + 0.4 * k) + 0.15;
    u.top.value.copy(this.fog.color); u.low.value.copy(this.fog.color); u.sunCol.value.setRGB(0, 0, 0); u.night.value = 0; u.cloud.value = 1;
  }
  update(time: number, w: Weather, cam: THREE.Vector3, view: number, dt: number, real: number, snowy: boolean, indoor: boolean, depth = 0) {
    const s = sunHeight(time), day = smooth(-0.12, 0.28, s), dusk = smooth(-0.22, 0.02, s) * (1 - smooth(0.05, 0.42, s)), h = hour(time), u = this.u;
    this.night = 1 - day; this.wu.uSky.value = u.low.value; const cloud = Math.max(w.cloud, w.rain);
    // Sonne wandert von Osten (+x) nach Westen, nachts steht der Mond gegenüber.
    const a = ((h - 5.5) / 14.5) * Math.PI; this.dir.set(s >= 0 ? Math.cos(a) : -Math.sign(Math.cos(a) || 1) * -0.6, Math.max(-1, s * 0.95), 0.38).normalize(); u.sunDir.value.copy(this.dir);
    mix(u.top.value, NIGHTTOP, DAYTOP, day).lerp(DUSKTOP, dusk * 0.7); mix(u.low.value, NIGHTLOW, DAYLOW, day).lerp(DUSKLOW, dusk * 0.85);
    const grey = mix(new THREE.Color(), GREYN, GREY, day); u.top.value.lerp(grey, cloud * 0.75); u.low.value.lerp(grey, cloud * 0.7);
    mix(u.sunCol.value, SUNDAY, SUNDUSK, dusk); u.night.value = this.night; u.cloud.value = cloud; u.time.value = real;
    const moon = s < -0.05, L = moon ? this.dir.clone().negate() : this.dir.clone(); L.y = Math.max(0.22, L.y); L.normalize();
    this.sun.color.copy(moon ? MOON : u.sunCol.value); this.sun.intensity = moon ? 0.55 * smooth(0.05, 0.25, -s) * (1 - cloud * 0.6) : 3.1 * smooth(-0.05, 0.2, s) * (1 - cloud * 0.72);
    // Schattenkarte rastet ein, damit Kanten nicht flimmern.
    const g = 150 / this.sun.shadow.mapSize.x * 8, tx = Math.round(cam.x / g) * g, ty = Math.round(cam.y / g) * g, tz = Math.round(cam.z / g) * g;
    this.sun.target.position.set(tx, ty, tz); this.sun.position.set(tx + L.x * 200, ty + L.y * 200, tz + L.z * 200);
    this.hemi.color.copy(u.top.value).lerp(new THREE.Color(1, 1, 1), 0.45); this.hemi.groundColor.setHex(0xc2b592); this.hemi.intensity = 0.42 + day * 1.25 - cloud * 0.12 * day;
    this.fog.color.copy(u.low.value); const thick = Math.max(w.mist * 0.86, w.rain * 0.45, snowy ? w.rain * 0.7 : 0);
    this.fog.far = view * (1 - thick); this.fog.near = this.fog.far * (0.28 - thick * 0.2);
    if (depth > 0) this.dive(depth, day);
    this.wu.uT.value = real; this.wu.uL.value = clamp(0.16 + day * 0.84 - cloud * 0.15, 0.1, 1); this.wu.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / 3); this.wu.fogNear.value = this.fog.near; this.wu.fogFar.value = this.fog.far;
    this.water.position.set(cam.x, 0, cam.z); sunU.dir.value.copy(L); sunU.col.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.32);
    this.rain.visible = w.rain > 0.05 && !snowy && !indoor; this.snow.visible = w.rain > 0.05 && snowy && !indoor;
    if (this.rain.visible) { for (let i = 1; i < this.drops.length; i += 6) { let y = this.drops[i] - dt * 22; if (y < 0) y += 20; this.drops[i] = y; this.drops[i + 3] = y + 0.45; } this.rain.geometry.attributes.position.needsUpdate = true; this.rain.position.set(cam.x, cam.y - 9, cam.z); (this.rain.material as THREE.LineBasicMaterial).opacity = 0.6 * w.rain; }
    if (this.snow.visible) { for (let i = 0; i < this.flakes.length; i += 3) { this.flakes[i + 1] -= dt * 1.8; this.flakes[i] += Math.sin(real + i) * dt * 0.4; if (this.flakes[i + 1] < 0) this.flakes[i + 1] += 20; } this.snow.geometry.attributes.position.needsUpdate = true; this.snow.position.set(cam.x, cam.y - 9, cam.z); }
  }
}
