// Lumière indirecte en lancer de rayons : au chargement, la carte graphique tire des rayons depuis une grille
// de sondes autour de la tour, contre les vraies plateformes. Chaque sonde retient la lumière du ciel
// qu'elle voit et la couleur que le soleil fait rebondir sur les surfaces voisines.
import * as THREE from './lib/three.module.min.js';
const NX = 64, NH = 256, NP = 30, COTE = 40, RAYONS = 48;
const COUL = {
  chantier: { big: i => ['#d23b2a', '#2b6fb5', '#e08a1e', '#3f7f5a'][i % 4], small: i => i % 2 ? '#d8b98c' : '#c58f54', beam: '#e2751b', round: i => i % 2 ? '#1d63b8' : '#3a3c42', pad: '#8d8a83', coeur: '#a9593a' },
  egypte: { x: '#ddb064' }, rome: { x: '#eee4d5', coeur: '#d8b796' }, amerique: { big: i => i % 2 ? '#f6b81a' : '#e9402f', x: '#a5492f', beam: '#4a4e57', coeur: '#8d6f63' },
  informatique: { big: i => i % 2 ? '#0f7a58' : '#23262d', small: '#eae6da', pad: '#0f5e48', x: '#27406e', coeur: '#1b1e25' }, enfer: { x: '#5a4242', coeur: '#6a2c1c' }, japon: { small: i => i % 2 ? '#e8cfa0' : '#c8402c', round: i => i % 2 ? '#c8402c' : '#fff6e2', x: '#d8b98c', beam: '#a3bf5c', coeur: '#f0d8c8' }, glace: { x: '#c4ecfa', beam: '#c9a88c', coeur: '#9fd6ee' }, espace: { x: '#d5d0e4', coeur: '#e9e6f2' }, paradis: { x: '#fffaf0', beam: '#f2c14a' }
};
const couleur = (c, i) => { const z = COUL[c.zone]; const N = { etage: '#c99556', marche: '#8d9098', cuve: '#b06a48', conteneur: '#b0702f', broyeur: '#c0633a', ventilo: '#4a6fb8' }[c.kind]; if (N) return N; if (c.kind === 'tapis') return '#4a4038'; if (c.kind === 'grue') return '#d8a24a'; if (c.kind === 'tremplin' || c.kind === 'catapulte' || c.kind === 'souffle') return '#4a6fb8'; if (c.kind === 'canon') return '#5a463a'; if (c.kind === 'disque') return '#d9a8d8'; let q = z[c.kind === 'roue' ? 'round' : c.kind === 'long' || c.kind === 'couloir' ? 'big' : c.kind === 'gare' ? 'pad' : c.kind] ?? (c.kind === 'ramp' || c.kind === 'pente' || c.kind === 'mover' || c.kind === 'asc' ? z.beam : null) ?? z.x ?? '#888'; return typeof q === 'function' ? q(i) : q; };
const HORS = new Set(['dalle', 'boule', 'pendule', 'grillage', 'roche', 'drone', 'tyro', 'navette', 'geante', 'sol', 'laser', 'belier', 'surgi', 'piston', 'machoire', 'porte', 'helice', 'bloc', 'os', 'voiture', 'train', 'suspendu', 'planche', 'nacelle', 'balance', 'pale', 'godet', 'cabine', 'danse', 'fil', 'haie', 'auvent', 'toit', 'grille', 'rayon', 'pics', 'barrage', 'cage', 'bascule', 'mat', 'moyeu', 'colonne', 'tuyau', 'tronc', 'rouage']); // trop fins ou qui voyagent
export class Sondes {
  constructor(r, level, amb) {
    this.r = r; this.level = level; this.amb = amb; this.cell = COTE / NX; 
    // Fenêtre glissante de 160 m : la tranche k du monde occupe la couche k modulo NH.
    this.rt = [0, 1].map(() => { const q = new THREE.WebGL3DRenderTarget(NX, NX, NH, { depthBuffer: false }), t = q.texture; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false; return q; });
    const V4 = () => Array.from({ length: NP }, () => new THREE.Vector4());
    this.u = { A: { value: V4() }, B: { value: V4() }, C: { value: V4() }, D: { value: V4() }, n: { value: 0 }, y: { value: 0 }, up: { value: 1 }, cell: { value: this.cell }, sd: { value: new THREE.Vector3(.55, .72, .42).normalize() }, haut: { value: new THREE.Color() }, bas: { value: new THREE.Color() }, sol: { value: new THREE.Color() } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
uniform vec4 A[${NP}],B[${NP}],C[${NP}],D[${NP}];uniform int n;uniform float y,up,cell;uniform vec3 sd,haut,bas,sol;
vec3 L(int i,vec3 v){vec4 c=C[i];return vec3(dot(v,vec3(c.x*c.z,c.w,-c.y*c.z)),dot(v,vec3(-c.x*c.w,c.z,c.y*c.w)),dot(v,vec3(c.y,0.,c.x)));}
vec3 W(int i,vec3 v){vec4 c=C[i];return vec3(c.x*c.z,c.w,-c.y*c.z)*v.x+vec3(-c.x*c.w,c.z,c.y*c.w)*v.y+vec3(c.y,0.,c.x)*v.z;}
float touche(int i,vec3 o,vec3 d,out vec3 nn){nn=vec3(0.);vec3 p=L(i,o-A[i].xyz),q=L(i,d);vec3 h=B[i].xyz;
 if(A[i].w<.5){vec3 m=1./(q+vec3(1e-6)),k=abs(m)*h,a=-m*p-k,b=-m*p+k;float t0=max(max(a.x,a.y),a.z),t1=min(min(b.x,b.y),b.z);if(t0>t1||t0<.001)return 1e5;nn=-sign(q)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz);return t0;}
 float r=h.x,aa=dot(q.xz,q.xz)+1e-6,bb=dot(p.xz,q.xz),cc=dot(p.xz,p.xz)-r*r,di=bb*bb-aa*cc,best=1e5;if(di<0.)return 1e5;float t=(-bb-sqrt(di))/aa;if(t>.001&&abs(p.y+t*q.y)<h.y){best=t;nn=vec3((p.xz+t*q.xz)/r,0.).xzy;}
 t=(-sign(q.y)*h.y-p.y)/(abs(q.y)<1e-5?1e-5:q.y);vec2 e=p.xz+t*q.xz;if(t>.001&&t<best&&dot(e,e)<r*r){best=t;nn=vec3(0.,-sign(q.y),0.);}return best;}
float lance(vec3 o,vec3 d,out vec3 nn,out int id){float b=1e5;id=-1;vec3 m;for(int i=0;i<${NP};i++){if(i>=n)break;float t=touche(i,o,d,m);if(t<b){b=t;nn=m;id=i;}}return b;}
void main(){vec3 p=vec3(gl_FragCoord.x*cell-${COTE / 2}.,y,gl_FragCoord.y*cell-${COTE / 2}.);
 for(int i=0;i<${NP};i++){if(i>=n)break;vec3 q=L(i,p-A[i].xyz),h=B[i].xyz;vec3 e=h-abs(q);if(A[i].w<.5){if(min(e.x,min(e.y,e.z))>0.){vec3 k=e.x<e.y&&e.x<e.z?vec3(sign(q.x)*(e.x+.06),0.,0.):e.y<e.z?vec3(0.,sign(q.y)*(e.y+.06),0.):vec3(0.,0.,sign(q.z)*(e.z+.06));p+=W(i,k);}}else{float r=length(q.xz);if(r<h.x&&e.y>0.)p+=vec3(q.x,0.,q.z)/max(r,.01)*(h.x-r+.06);}}
 float ph=fract(sin(dot(gl_FragCoord.xy+y*7.,vec2(12.9898,78.233)))*43758.5)*6.2832;vec3 s=vec3(0.);
 for(int i=0;i<${RAYONS};i++){float u=(float(i)+.5)/${RAYONS}.,a=float(i)*2.39996+ph,r=sqrt(u);vec3 d=vec3(cos(a)*r,sqrt(1.-u)*up,sin(a)*r);vec3 nn;int id;float t=lance(p,d,nn,id);
  if(t>14.)s+=d.y>0.?mix(bas,haut,d.y*.75):mix(bas,sol,min(1.,-d.y*1.6));
  else{vec3 w=W(id,nn),pp=p+d*t+w*.02,m2;int j;float l=max(dot(w,sd),0.);if(l>0.&&lance(pp,sd,m2,j)<60.)l=0.;s+=D[id].rgb*(vec3(1.25,1.16,1.)*l+mix(bas,haut,.4)*(.24+.12*w.y));}}
 gl_FragColor=vec4(sqrt(clamp(s/${RAYONS}.*.5,0.,1.)),1.);}` });
    this.sc = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.sc.add(q); this.cam = new THREE.Camera(); this.tc = new THREE.Color();
    this.lire(level);
  }
  lire(level) { this.level = level; // la tour change à chaque partie
    this.pr = level.cols.filter(c => !HORS.has(c.kind)).map(c => ({ c, y: c.y0 ?? c.y, x: c.x0 ?? c.x, z: c.z0 ?? c.z, col: new THREE.Color(couleur(c, c.vi)) })); this.debut();
  }
  debut() { this.qui = new Int32Array(NH).fill(-9999); this.vide = true; this.centre = 0; this.file = []; }
  pas(nb, y) { // calcule quelques tranches par image, les plus proches du joueur d'abord
    const r = this.r, old = r.getRenderTarget(), u = this.u, ac = r.autoClear, k0 = Math.round(y / this.cell); if (Math.abs(k0 - this.centre) > 100) this.vide = true;
    r.autoClear = false; if (this.vide) { this.vide = false; this.qui.fill(-9999); this.centre = 1e6; r.setClearColor(0, 0); for (const t of this.rt) for (let i = 0; i < NH; i++) { r.setRenderTarget(t, i); r.clear(true, false, false); } }
    if (Math.abs(k0 - this.centre) > 6) { this.centre = k0; this.file = []; for (let k = k0 - 122; k <= k0 + 122; k++) if (this.qui[((k % NH) + NH) % NH] !== k) this.file.push(k); this.file.sort((a, b) => Math.abs(b - k0) - Math.abs(a - k0)); }
    for (let q = 0; q < nb && this.file.length; q++) {
      const k = this.file.pop(), couche = ((k % NH) + NH) % NH, Y = (k + .5) * this.cell; this.qui[couche] = k; const L = this.pr.filter(p => Math.abs(p.y - Y) < 24).map(p => [Math.max(0, Math.abs(p.y - Y) - (p.c.kind === 'coeur' ? p.c.hy : 0)) - (p.c.kind === 'coeur' ? 3 : 0), p]).filter(e => e[0] < 11).sort((a, b) => a[0] - b[0]).slice(0, NP);
      u.n.value = L.length; u.y.value = Y; L.forEach(([, p], i) => { const c = p.c; u.A.value[i].set(p.x, p.y, p.z, c.t === 'c' ? 1 : 0); u.B.value[i].set(c.t === 'c' ? c.r : c.hx, c.hy, c.hz, 0); u.C.value[i].set(Math.cos(c.yaw || 0), Math.sin(c.yaw || 0), Math.cos(c.pitch || 0), Math.sin(c.pitch || 0)); u.D.value[i].set(p.col.r, p.col.g, p.col.b, 1); });
      let z = this.level.zones[0]; for (const Z of this.level.zones) if (Y > Z.base - 3) z = Z; const a = this.amb[z.id], T = this.tc, cl = (o, h, m) => o.value.copy(T.set(h)).lerp(new THREE.Color('#ffffff'), m); cl(u.haut, a[0], .35); cl(u.bas, a[1], .3); u.sol.value.copy(u.bas.value).multiplyScalar(.5);
      for (const s of [0, 1]) { u.up.value = s ? -1 : 1; r.setRenderTarget(this.rt[s], couche); r.render(this.sc, this.cam); }
    }
    r.setRenderTarget(old); r.autoClear = ac;
  }
}
export const G = { vol: { value: null }, gI: { value: .62 }, volB: { value: null }, gCell: { value: COTE / NX }, gP: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 0)) } };
// Branche les sondes, l'occlusion des grimpeurs et la fibre du papier sur une matière three.js.
export function papier(m, NOISE, { grain = 1, carton = 0, pli = 1 } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vW;').replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;
      #endif
      vO=position;vW=(modelMatrix*q).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler3D;varying vec3 vO,vW;uniform sampler3D vol,volB;uniform float gI,gCell;uniform vec4 gP[8];${NOISE}
      vec4 sonde(vec3 p,float ny){vec3 u=vec3(p.x/${COTE}.+.5,p.z/${COTE}.+.5,p.y/gCell/${NH}.);vec4 a=texture(vol,u),b=texture(volB,u);vec4 c=mix(b,a,clamp(ny*.5+.5,0.,1.));c.rgb*=c.rgb*2.;return c;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float loin=exp(-length(vViewPosition)*.045);float g1=fb(vO*vec3(9.,13.,9.)),g2=vn(vO*46.);
      float fib=smoothstep(.7,.8,vn(vO*vec3(70.,9.,31.)))+smoothstep(.72,.8,vn(vO.zxy*vec3(64.,8.,27.)));
      diffuseColor.rgb*=1.+${grain.toFixed(2)}*loin*((g1-.48)*.3+(g2-.5)*.13);diffuseColor.rgb+=fib*.045*loin*${grain.toFixed(2)};
      ${carton ? 'float on=sin((vO.x+vO.z)*34.+sin(vO.y*2.)*.6);diffuseColor.rgb*=1.-.2*loin*smoothstep(-.2,.9,on);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {float hb=(g1*.02+fb(vO*1.7)*.05*${pli.toFixed(2)})*loin;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float de=dot(dx,r1);vec3 gr=sign(de)*(dFdx(hb)*r1+dFdy(hb)*r2);normal=normalize(abs(de)*normal-gr);}`)
      .replace('#include <aomap_fragment>', `{vec3 wn=inverseTransformDirection(normal,viewMatrix);vec2 e=abs(vW.xz)/${COTE / 2}.;float ok=1.-smoothstep(.9,.99,max(e.x,e.y));ok*=1.-smoothstep(58.,70.,abs(vW.y-cameraPosition.y));
      if(ok>0.){vec4 c=sonde(vW+wn*.45,wn.y);reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,c.rgb*diffuseColor.rgb*gI,ok*c.a);}
      float oc=1.;for(int i=0;i<8;i++){for(int j=0;j<2;j++){vec3 d=gP[i].xyz+vec3(0.,j==0?.28:.8,0.)-vW;float l=dot(d,d);if(l<6.)oc*=1.-clamp(dot(wn,d)/sqrt(l+.001),0.,1.)*min(1.,.1/l)*.95;}}
      reflectedLight.indirectDiffuse*=oc;reflectedLight.directDiffuse*=mix(1.,oc,.35);}`);
  };
  m.customProgramCacheKey = () => 'papier' + grain + carton + pli; return m;
}
