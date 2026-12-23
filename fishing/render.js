// Draws the photo layers: living lake, bobbing boat, bending rod, reel and cranking hand.
// Every coordinate here is a pixel in the original 1672 x 941 photo.
const IW = 1672, IH = 941, YH = 222, CAM = 2100, FOC = 1100, CX = 836;
// The lake is laid out around the boat in metres: X to the right, D ahead. R.look is how far your head is turned.
const FOV = 120 * Math.PI / 180, TALL = 1850;       // 120 degrees across; upright phones stop where the picture would run out of height
const range = o => Math.hypot(o.X, o.D), angle = o => Math.atan2(o.X, o.D);
const toScreen = (X, D) => { let a = Math.atan2(X, D) - R.look; if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; return [CX + a * FOC, YH + CAM / Math.hypot(X, D)]; };
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;

const VS = `#version 300 es
in vec2 pos, uv; uniform vec4 view; uniform vec2 bob; uniform float shift; out vec2 v, p;
void main(){ vec2 q=pos; float c=cos(bob.x),s=sin(bob.x); q=vec2(0.,700.)+mat2(c,s,-s,c)*(q-vec2(0.,700.)); q.y+=bob.y; q.x+=shift;
 p=pos; v=uv; gl_Position=vec4(q*view.xy+view.zw,0.,1.); }`;
const GRADE = `vec3 grade(vec3 c,float n){float l=dot(c,vec3(.3,.59,.11));return mix(c,mix(vec3(l),c,.72)*vec3(.27,.35,.58),n);}`;
const FS = `#version 300 es
precision highp float; in vec2 v,p; uniform sampler2D tex; uniform float night, glow; out vec4 o; ${GRADE}
void main(){ vec4 c=texture(tex,v); vec3 rgb=c.a>0.?c.rgb/c.a:vec3(0.); o=vec4(grade(rgb,night*(1.-glow))*c.a,c.a); }`;
const FLAKE = `#version 300 es
precision highp float; in vec2 v,p; uniform sampler2D tex; uniform float night,t,drive,yaw,zoom; uniform float flow; uniform vec4 amb[6]; uniform sampler2D pool, pool2; uniform vec3 far; uniform vec2 pos; out vec4 o; ${GRADE}
float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*4375.5);}
vec2 lake(vec2 q){float D=${CAM}./max(4.,q.y-${YH}.);float a=(q.x-${CX}.)/${FOC}.;return D*vec2(sin(a),cos(a));}
// The photo covers 87 degrees. Folding its wooded shore back and forth makes the rest of the horizon,
// with the sun only ever in the west.
float tri(float x,float n){return abs(mod(x+n,2.*n)-n);}
vec3 fold(float X){ X=mod(X,6911.503);
 float s=X<1672.?X:X<2624.?3344.-X:X<3464.?720.+tri(X-2624.,420.):X<4784.?720.+tri(X-3464.,660.):X<6184.?720.+tri(X-4784.,350.):720.+tri(X-6184.,180.);
 return vec3(s,6911.503-X,smoothstep(6560.,6780.,X)); }
// Closer water than the photo shows is its nearest water folded back and forth.
vec3 raw(vec2 q,float l){ if(q.y>860.)q.y=860.-abs(mod((q.y-860.)*.7+230.,460.)-230.)*step(0.,q.y-860.); return textureLod(tex,q/vec2(${IW}.,${IH}.),l).rgb; }
float seen(float x){ return x<560.?430.:480.+(x-560.)*.36; }        // water below this was hidden by the boat
vec3 one(vec2 q,float X,float l){ float b=smoothstep(-34.,-4.,q.y-seen(q.x)); vec3 c=raw(q,l); return b>0.?mix(c,raw(vec2(1010.+tri(X-1010.,640.),q.y),l),b):c; }
vec3 pano(vec2 q,float l){ float X=${CX}.+(q.x-${CX}.)/zoom+yaw; vec3 f=fold(X); vec3 c=one(vec2(f.x,q.y),X,l); if(f.z>0.)c=mix(c,one(vec2(f.y,q.y),X,l),f.z);
 // above the photo's top edge the clouds carry on overhead, larger
 float u=235.-q.y, k=smoothstep(188.,216.,u); return k>0.?mix(c,raw(vec2(abs(mod(X*.5,1727.876)-863.938)+4.,235.-(207.-(u-188.)*.42)),l),k):c; }
vec3 tx(vec2 q,float hy){q.y=max(q.y,hy+1.);return pano(q,0.);}
vec2 ahead(vec2 q,float s){ float D=${CAM}./max(4.,q.y-${YH}.),E=max(D*.72,D+min(s,D*.4)); return vec2(${CX}.+(q.x-${CX}.)*D/E,${YH}.+${CAM}./E); }
float hy0(vec2 q,float sx){return mix(235.,226.,clamp(sx/1500.,0.,1.));}
float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.)),f.x),f.y);}
// height, slope and foam of the simulated surface; ripples too small to see at this distance fade out
vec4 surf(vec2 w,float D){
 float foot=D*D/${CAM}.*3.; vec3 r=vec3(0.);
 for(int i=0;i<6;i++){ vec4 a=amb[i]; float q=dot(a.xy,a.xy)*foot*foot, f=dot(a.xy,w)+a.z, A=a.w*exp(-q*.12); r+=vec3(A*sin(f),a.xy*A*cos(f)); }
 vec2 u=w/28.+.5+.5/128., g=(w-far.xy)/13.+.5+.5/64.; vec4 o=vec4(r,0.);
 if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.))))o+=textureLod(pool,u,0.);
 if(far.z>0.&&all(greaterThan(g,vec2(0.)))&&all(lessThan(g,vec2(1.))))o+=textureLod(pool2,g,0.);
 return o; }
// what the water mirrors, e pixels up from the horizon
vec3 sky(float x,float e,float l){ return pano(vec2(x,232.-clamp(e,3.,330.)),l); }
float fres(float c){ return .05+.95*pow(1.-clamp(c,0.,1.),4.); }
void main(){
 vec3 F=fold(${CX}.+(p.x-${CX}.)/zoom+yaw); float sx=mix(F.x,F.y,step(.5,F.z)), hy=mix(235.,226.,clamp(sx/1500.,0.,1.)), m=smoothstep(hy,hy+7.,p.y);
 float u0=(hy0(p,sx)-p.y)/zoom, up=u0>0.?hy0(p,sx)-(u0<110.?u0:110.+(u0-110.)*.72):p.y; vec3 c=pano(vec2(p.x,up),0.);
 if(m>0.){
  float k=(p.y-${YH}.)/712., e=max(4.,p.y-${YH}.), D=${CAM}./e, az=(p.x+yaw-${CX}.)/${FOC}.; vec2 dir=vec2(sin(az),cos(az));
  // a crest stands above the flat lake, so look for the point whose raised surface lands on this pixel
  float D2=min(D*1.35,D+surf(D*dir,D).x*D*D/${CAM}.*${FOC}./D*.9); vec4 S=surf(D2*dir,D2);
  float sr=dot(S.yz,dir), st=dot(S.yz,vec2(dir.y,-dir.x));
  vec2 d=clamp(vec2(st,sr*.8)*230.,-60.,60.)*min(k,1.); d.y+=S.x*${FOC}./D*.5;
  vec2 fl=vec2(-34.,9.)*k*(1.-drive); float a=fract(flow),b=fract(a+.5),x=abs(a*2.-1.);
  vec2 qa=ahead(p+d-fl*(a-.5),drive*3.4*(a-.5)), qb=ahead(p+d-fl*(b-.5),drive*3.4*(b-.5))+vec2(7.,0.)*k;
  vec3 mean=pano(p,4.5), s=mix(tx(qa,hy),tx(qb,hy),x);
  s=mean+(s-mean)/sqrt(x*x+(1.-x)*(1.-x));
  // a face tilted towards you mirrors higher, darker sky and shows more of the deep; one tilted away mirrors the glow
  float el=e/${FOC}., c0=sin(el), c1=c0+sr*cos(el), tilt=2.*sr*${FOC}.; vec3 deep=vec3(.045,.075,.078);
  vec3 r0=sky(p.x,e,4.), r1=sky(p.x-2.*st*${FOC}.*c0,e+tilt,3.);
  s+=(mix(deep,r1,fres(c1))-mix(deep,r0,fres(c0)))*1.25;
  s=max(s,deep*.35);
  float lum=dot(s,vec3(.33)), tw=h(floor(p/vec2(5.,2.5)));
  s+=vec3(1.,.62,.25)*smoothstep(.55,.95,lum)*pow(.5+.5*sin(t*(2.+tw*4.)+tw*40.),6.)*.3*exp(-abs(sx-497.)/90.)*(1.-night);
  float fo=S.w; if(fo>.01){ vec2 q=dir*D2+pos; q+=.12*vec2(vn(q*3.),vn(q*3.+9.)); float web=1.-abs(2.*vn(q*5.)-1.), n=web*.5+vn(q*11.)*.3+vn(q*27.)*.2; float a=smoothstep(.95-fo*.75,1.15-fo*.55,n);
   s=mix(s,mean*.55+vec3(.42,.39,.36)*(1.+sr),a*.72); }
  c=mix(c,s,m);
 }
 vec2 P=vec2(sx,up); float sun=exp(-length((P-vec2(490.,212.))*vec2(1.,2.2))/210.);
 c=grade(c,night*(1.-.5*sun)); 
 // dock lights come on as it gets dark
 float on=smoothstep(.35,.6,night);
 if(on>0.){ vec4 L=vec4(1186.,1251.,1481.,1552.); for(int i=0;i<4;i++){ float dx=P.x-L[i]+sin(t*2.+p.y*.5)*step(228.,p.y)*1.6, dy=P.y-209.;
  c+=vec3(1.,.72,.36)*on*(exp(-(dx*dx+dy*dy)/14.)*.95+exp(-length(vec2(dx,dy))/17.)*.28+step(226.,p.y)*exp(-dx*dx/26.)*exp(-(p.y-226.)/38.)*.36);} }
 o=vec4(c,1.);
}`;

class GL {
  constructor(cv, alpha) {
    const gl = this.gl = cv.getContext('webgl2', { alpha, premultipliedAlpha: true, antialias: true });
    if (!gl) throw Error('webgl2');
    this.cv = cv; this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  prog(fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
    }
    gl.bindAttribLocation(p, 0, 'pos'); gl.bindAttribLocation(p, 1, 'uv'); gl.linkProgram(p);
    const u = {}; return { p, u: n => n in u ? u[n] : u[n] = gl.getUniformLocation(p, n) };
  }
  tex(img, old) {
    const gl = this.gl, t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    if (!old) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    return t;
  }
  use(pr, t, V, bob, shift = 0) {
    const gl = this.gl; gl.useProgram(pr.p); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform4fv(pr.u('view'), V); gl.uniform2f(pr.u('bob'), bob[0], bob[1]); gl.uniform1f(pr.u('night'), R.night); gl.uniform1f(pr.u('glow'), 0); gl.uniform1f(pr.u('shift'), shift);
  }
  strip(a) { const gl = this.gl; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, a.length / 4); }
}
// a grid of quads; f maps (u,v) to a photo position
function grid(nx, ny, f) {
  const a = [], P = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([...f(i / nx, j / ny), i / nx, j / ny]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; a.push(...P[k], ...P[k + 1], ...P[k + nx + 1], ...P[k + 1], ...P[k + nx + 2], ...P[k + nx + 1]); }
  return a;
}
const ROD = { base: [1040, 612], tip: [783, 132], w: 72 };
ROD.len = Math.hypot(ROD.tip[0] - ROD.base[0], ROD.tip[1] - ROD.base[1]); ROD.ang = Math.atan2(ROD.tip[1] - ROD.base[1], ROD.tip[0] - ROD.base[0]);
const SCREEN = [[368.5, 462.5], [506.5, 446.5], [521, 509.5], [381.5, 530]];

const R = {
  night: 0, t: 0, drive: 0, bob: [0, 0], yaw: 0, look: 0, zoom: 1, flow: 0, stow: 0,  s: 1, ox: 0, oy: 0, pts: [],
  pose: { ga: 0, gx: 0, gy: 0, bend: 0, len: 1, crank: 0, crankAmp: 0 },
  async init(backCv, frontCv) {
    this.bg = new GL(backCv, false); this.fg = new GL(frontCv, true);
    const im = {}; await Promise.all(Object.entries(ART).map(async ([k, s]) => { const i = new Image(); i.src = s; await i.decode(); im[k] = i; }));
    this.lakeP = this.bg.prog(FLAKE); this.bgP = this.bg.prog(FS); this.fgP = this.fg.prog(FS);
    this.T = { lake: this.bg.tex(im.lake), boat: this.bg.tex(im.boat), port: this.bg.tex(im.port), rod: this.fg.tex(im.rod), reel: this.fg.tex(im.reel), hand: this.fg.tex(im.hand) };
    this.sprH = im.hand.naturalHeight; this.boatW = im.boat.naturalWidth; this.boatH = im.boat.naturalHeight; this.portW = im.port.naturalWidth;
  },
  resize(cvs) {
    const w = innerWidth, h = innerHeight; this.cw = w; this.ch = h; this.dpr = Math.min(devicePixelRatio || 1, 2, 2400 / w);
    for (const c of cvs) { c.width = Math.round(w * this.dpr); c.height = Math.round(h * this.dpr); }
    this.s = Math.max(w / (FOV * FOC), h / TALL); this.sf = .84 * Math.max(w / IW, h / IH);   // the world, and your hands (drawn at their own size so the wide lens doesn't shrink them)
    this.ox = w / 2 - CX * this.s; this.oy = h * (h > w ? .32 : .28) - YH * this.s; this.fx = w / 2 - 905 * this.sf; this.fy = h - IH * this.sf;
  },
  lens(s, x, y) { return [2 * s / this.cw, -2 * s / this.ch, 2 * x / this.cw - 1, 1 - 2 * y / this.ch]; },
  toPhoto(x, y) { return [(x - this.ox) / this.s, (y - this.oy) / this.s]; },
  bobPt([x, y]) { const c = Math.cos(this.bob[0]), s = Math.sin(this.bob[0]); y -= 700; return [x * c - y * s, 700 + x * s + y * c + this.bob[1]]; },
  hold([x, y]) { const q = this.pose, c = Math.cos(q.ga), s = Math.sin(q.ga); x -= 1180; y -= 1000; return [1180 + x * c - y * s + q.gx, 1000 + x * s + y * c + q.gy]; },
  // the bent centre line of the rod, butt to tip
  curve() {
    const q = this.pose, N = 44, out = []; let [x, y] = this.hold(ROD.base);
    for (let i = 0; i <= N; i++) {
      const s = i / N, e = clamp((s - .12) / .88), a = ROD.ang + q.ga + q.bend * Math.pow(e, 1.8), l = ROD.len / N * mix(1, q.len, clamp(s * 5 - .5));
      out.push([x, y, a]); x += Math.cos(a) * l; y += Math.sin(a) * l;
    }
    this.pts = out; const [tx, ty] = this.bobPt(out[N]); this.tip = this.toPhoto(tx * this.sf + this.fx, ty * this.sf + this.fy); return out;
  },
  pools() { // hand the simulated surface to the shader
    const gl = this.bg.gl, W = water, u = this.lakeP; [W.near, W.far].forEach((P, i) => {
      gl.activeTexture(gl.TEXTURE1 + i); if (!P.tex) { P.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, P.tex); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }
      gl.bindTexture(gl.TEXTURE_2D, P.tex); if (W.dirty) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, P.n, P.n, 0, gl.RGBA, gl.FLOAT, P.pack()); } gl.uniform1i(u.u(i ? 'pool2' : 'pool'), 1 + i);
    }); W.dirty = false; gl.uniform3f(u.u('far'), W.far.c[0], W.far.c[1], W.far.quiet < 2 ? 1 : 0); gl.activeTexture(gl.TEXTURE0);
  },
  draw(sonar) {
    const V = this.lens(this.s, this.ox, this.oy), H = this.lens(this.sf, this.fx, this.fy), B = this.bg, F = this.fg, q = this.pose; let gl = B.gl;
    gl.viewport(0, 0, B.cv.width, B.cv.height);
    B.use(this.lakeP, this.T.lake, V, [0, 0]); gl.uniform1f(this.lakeP.u('t'), this.t); for (const k of ['drive', 'yaw', 'zoom', 'flow']) gl.uniform1f(this.lakeP.u(k), this[k]);
    const turn = -this.look * FOC; gl.uniform4fv(this.lakeP.u('amb'), water.amb); gl.uniform2f(this.lakeP.u('pos'), water.pos[0] % 512, water.pos[1] % 512); this.pools();
    const [x0, y0] = this.toPhoto(0, 0), [x1, y1] = this.toPhoto(this.cw, this.ch); B.strip(grid(1, 1, (u, v) => [mix(x0, x1, u), mix(y0, y1, v)]));
    { B.use(this.bgP, this.T.port, V, this.bob, turn); B.strip(grid(1, 1, (u, v) => [(u - 1) * this.portW + .5, v * this.boatH])); }
    B.use(this.bgP, this.T.boat, V, this.bob, turn); B.strip(grid(1, 1, (u, v) => [u * this.boatW, v * this.boatH]));
    if (sonar) this.T.sonar = B.tex(sonar, this.T.sonar);
    if (this.T.sonar) { B.use(this.bgP, this.T.sonar, V, this.bob, turn); gl.uniform1f(this.bgP.u('glow'), .85); const [a, b, c, d] = SCREEN; B.strip(grid(6, 6, (u, v) => [0, 1].map(i => mix(mix(a[i], b[i], u), mix(d[i], c[i], u), v)))); }
    gl = F.gl; gl.viewport(0, 0, F.cv.width, F.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const P = this.curve(), N = P.length - 1, low = [this.bob[0], this.bob[1] + this.stow * 620]; if (this.stow > .98) return;
    F.use(this.fgP, this.T.rod, H, low);
    F.strip(grid(1, N, (u, v) => { const p = P[Math.round((1 - v) * N)], o = (u - .5) * ROD.w; return [p[0] - Math.sin(p[2]) * o, p[1] + Math.cos(p[2]) * o]; }));
    F.use(this.fgP, this.T.reel, H, low); F.strip(grid(1, 1, (u, v) => this.hold([u * IW, v * this.sprH])));
    F.use(this.fgP, this.T.hand, H, low);
    const ex = Math.cos(q.crank) * 9 * q.crankAmp, ey = Math.sin(q.crank) * 21 * q.crankAmp;
    F.strip(grid(56, 34, (u, v) => {
      const x = u * IW, y = v * this.sprH, w = clamp((x - 330) / 330), g = this.hold([x, y]), e = w * (x > 897 ? clamp((y - 742) / 55) : 1);
      return [mix(x, g[0], w) + ex * e, mix(y, g[1], w) + ey * e];
    }));
  }
};
