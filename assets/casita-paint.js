/* Casita de Té: living watercolor.
   1. Behind the whole page, pools of paint bloom, spread and dry, and a touch or the cursor adds a drop.
   2. In [data-figure], the paint gathers into a seated figure (images/casita-figure.jpg: red = the person, green = how dark, blue = how warm).
   Without WebGL the still washes stay. With reduced motion everything is painted once and holds still. */
(() => {
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const NOISE = `precision highp float;
    float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    vec2 h2(vec2 p){return vec2(h(p),h(p+17.3));}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
    vec3 lay(vec3 paper,vec3 pigment,float d){return paper*pow(pigment,vec3(d));}
  `;
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

  function painter(canvas, frag) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: still });
    if (!gl) return null;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, NOISE + frag]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('casita paint', gl.getShaderInfoLog(s)); return null; }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const at = {}, u = k => k in at ? at[k] : (at[k] = gl.getUniformLocation(prog, k));
    return { gl, u, draw: () => gl.drawArrays(gl.TRIANGLES, 0, 3) };
  }

  /* ── 1. the page ── */
  const PAGE = `
    uniform vec2 size; uniform float t,scroll,k; uniform vec4 drops[8];
    // one pool: grows quickly, then slowly, with pigment settling at its uneven edge
    float pool(vec2 p,vec2 c,float r,float w){float d=length(p-c)/max(r,.001)+w;
      float body=1.-smoothstep(.9,1.02,d),edge=smoothstep(.55,.97,d)*body;return body*.34+edge*.5;}
    void main(){
      vec2 px=vec2(gl_FragCoord.x,size.y*k-gl_FragCoord.y)/k; vec2 p=(px+vec2(0.,scroll))/420.;
      // the water moves: the noise that shapes every edge flows and folds over time
      vec2 q=vec2(fbm(p*1.5+vec2(t*.05,-t*.03)),fbm(p*1.5+vec2(5.2-t*.04,1.3+t*.05)));
      float w=(fbm(p*2.6+q*2.2)-.47)*1.15; vec2 pw=p+(q-.47)*.5;
      vec3 c=vec3(.965,.941,.894);
      vec2 g=floor(p);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 id=g+vec2(x,y); float s=h(id*1.7+3.1), life=16.+10.*h(id+9.), a=t/life+s+.35, turn=floor(a), f=fract(a);
        vec2 r=h2(id+turn*7.7); float R=(.42+.5*r.x)*(1.-exp(-f*6.));
        float dry=smoothstep(0.,.05,f)*(1.-smoothstep(.68,1.,f)), kind=h(id+turn*3.3);
        vec3 pig=kind<.42?vec3(.56,.73,.93):kind<.74?vec3(.30,.52,.83):vec3(.82,.62,.72);
        c=lay(c,pig,pool(pw,id+.15+.7*r,R,w)*dry*.78);
      }
      for(int i=0;i<8;i++){ float age=t-drops[i].z; if(drops[i].z<0.||age>9.)continue;
        float R=.34*drops[i].w*(1.-exp(-age*1.1)); vec3 pig=mod(float(i),3.)<1.?vec3(.30,.52,.83):mod(float(i),3.)<2.?vec3(.56,.73,.93):vec3(.82,.62,.72);
        c=lay(c,pig,pool(pw,drops[i].xy/420.+(q-.47)*.1,R,w)*(1.-smoothstep(3.5,9.,age))*1.3); }
      c*=1.-.035*(n(px*.9)-.5); gl_FragColor=vec4(c,1.);
    }`;
  const bg = document.createElement('canvas'); bg.className = 'living'; bg.setAttribute('aria-hidden', 'true');
  const page = painter(bg, PAGE);
  if (page) { document.querySelector('main').prepend(bg); document.documentElement.classList.add('paints'); }

  /* ── 2. the figure ── */
  const FIG = `
    uniform vec2 size; uniform float t,k,born; uniform sampler2D img;
    vec3 look(vec2 v){return texture2D(img,v).rgb*step(0.,v.x)*step(v.x,1.)*step(0.,v.y)*step(v.y,1.);}
    void main(){
      vec2 v=vec2(gl_FragCoord.x,size.y*k-gl_FragCoord.y)/k; float S=min(size.x*1.06,size.y*1.02);
      vec2 o=(v-vec2(size.x*.5,size.y*.47))/S; vec2 uv=o+vec2(.5,.5);
      vec2 q=vec2(fbm(o*4.+vec2(t*.09,-t*.05)),fbm(o*4.+vec2(5.2-t*.06,1.3+t*.08)))-.47;
      float e=clamp((t-born)/7.,0.,1.); e=1.-pow(1.-e,3.);
      float low=smoothstep(.55,.95,uv.y); // she dissolves into the water she sits on
      float amp=mix(.42,.028,e)+low*.09;
      vec2 s=uv+q*amp+vec2(0.,-low*.03*sin(t*.5+uv.x*9.));
      vec3 a=look(s); float soft=0.; for(int i=0;i<8;i++){float an=float(i)*.785;soft+=look(s+vec2(cos(an),sin(an))*.022).r;} soft/=8.;
      float m=smoothstep(.35,.62,a.r+(fbm(o*13.+q*2.)-.47)*.35);
      float edge=m*(1.-smoothstep(.45,1.,soft));
      float tone=a.g+(q.x+q.y)*.22; tone=.5*smoothstep(.22,.4,tone)+.55*smoothstep(.45,.62,tone)+.75*smoothstep(.66,.85,tone);
      float bloom=.12+1.45*smoothstep(.22,.72,fbm(o*4.2+q*3.+t*.03));
      float show=smoothstep(0.,.5,e);
      float warm=max(smoothstep(.5,.66,a.b),1.-smoothstep(.41,.47,s.y));
      vec3 pig=mix(vec3(.24,.44,.76),vec3(.72,.46,.62),warm);
      vec3 c=vec3(1.);
      // the wet halo that bleeds out around her, always moving
      float hd=length((o-vec2(.02,.06))*vec2(1.,1.12))+(fbm(o*3.+q*2.5+3.)-.47)*.5;
      float hr=.42*(1.-exp(-max(t-born,0.)*.55)); float halo=1.-smoothstep(hr*.86,hr,hd);
      c=lay(c,vec3(.56,.74,.94),halo*(.38+.45*smoothstep(hr*.5,hr*.95,hd)));
      vec2 pc=o-vec2(-.05,.3); float pud=length(pc*vec2(.9,3.4))+(fbm(o*4.+q*1.5)-.47)*.2; float pr=.4*(1.-exp(-max(t-born-1.,0.)*.5));
      c=lay(c,vec3(.33,.55,.85),(1.-smoothstep(pr*.8,pr,pud))*(.35+.5*smoothstep(pr*.4,pr*.9,pud)));
      c=lay(c,pig,m*show*bloom*(.34+tone*.62));
      c=lay(c,vec3(.16,.32,.66),edge*show*.6);
      c*=1.-.05*(n(v*.9)-.5)*halo; gl_FragColor=vec4(c,1.);
    }`;
  const host = document.querySelector('[data-figure]'), fc = document.createElement('canvas');
  const fig = host && painter(fc, FIG); let ready = false, born = -1, near = false;
  if (fig) {
    fc.setAttribute('role', 'img'); fc.setAttribute('aria-label', host.dataset.figure); host.appendChild(fc);
    const im = new Image(); im.onload = () => {
      const g = fig.gl; g.bindTexture(g.TEXTURE_2D, g.createTexture());
      g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im);
      for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b);
      ready = true; if (still) paint(40);
    }; im.src = 'images/casita-figure.jpg';
    new IntersectionObserver(es => { near = es[es.length - 1].isIntersecting; }, { rootMargin: '0px 0px -12% 0px' }).observe(host);
  } else if (host) host.hidden = true;
  if (!page && !fig) return;

  /* ── size, touch and time ── */
  const drops = new Float32Array(32).fill(-1); let di = 0, lx = 0, ly = 0, lt = 0, now = 0;
  const shift = () => scrollY * .85; // the paint sits just behind the page
  function drop(x, y, big) { drops.set([x, y + shift(), now, big], di * 4); di = (di + 1) % 8; }
  if (page && !still) {
    addEventListener('pointerdown', e => drop(e.clientX, e.clientY, 1.35), { passive: true });
    addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const d = Math.hypot(e.clientX - lx, e.clientY - ly);
      if (d > 130 && now - lt > .35) { drop(e.clientX, e.clientY, .55 + Math.random() * .4); lx = e.clientX; ly = e.clientY; lt = now; } }, { passive: true });
  }
  function fit(p, c, w, h, max) { const k = Math.min(1, Math.sqrt(max / (w * h))), W = Math.round(w * k), H = Math.round(h * k);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; p.gl.viewport(0, 0, W, H); } p.gl.uniform2f(p.u('size'), w, H / (W / w)); p.gl.uniform1f(p.u('k'), W / w); }
  function paint(t) {
    now = t;
    if (page) { const g = page.gl; fit(page, bg, bg.clientWidth, bg.clientHeight, 260000); g.uniform1f(page.u('t'), t); g.uniform1f(page.u('scroll'), shift()); g.uniform4fv(page.u('drops'), drops); page.draw(); }
    if (fig && ready && (near || still)) { if (born < 0) born = still ? 0 : t; const g = fig.gl; fit(fig, fc, fc.clientWidth, fc.clientHeight, 420000); g.uniform1f(fig.u('t'), t); g.uniform1f(fig.u('born'), born); fig.draw(); }
  }
  if (still) { paint(40); addEventListener('resize', () => paint(40)); addEventListener('scroll', () => paint(40), { passive: true }); return; }
  // About 30 pictures a second; if a phone struggles, it paints fewer rather than stuttering.
  let last = 0, clock = 0, gap = 32, slow = 0;
  const loop = ms => { requestAnimationFrame(loop); const d = ms - last; if (d < gap) return; last = ms; clock += Math.min(d, 100) / 1000;
    if (d > gap + 30) { if (++slow > 20 && gap < 66) { gap += 17; slow = 0; } } else if (slow) slow--; paint(clock); };
  requestAnimationFrame(loop);
  window.casitaPaint = t => { clock = t; paint(t); };
})();
