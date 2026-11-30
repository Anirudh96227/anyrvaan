import { channels, songs } from "../../data/kshyv-aum";
import { conceptMeta } from "../../data/kshyv-aum-concepts";

function initNada(){
  const page = document.querySelector<HTMLElement>(".c1-page");
  if (!page) return;
  const events = new AbortController();
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Tones are real pitches: Kshyv in the low register, Aum a fourth and more above. */
  const SONGS = songs.flatMap((song, index) => {
    const meta = conceptMeta[song.id];
    return meta ? [{...song, hz: meta.hz, name: song.label ?? song.title.trim(), index}] : [];
  });
  type Release = (typeof SONGS)[number];

  /* ---------------- WebGL plate ---------------- */
  const cv = page.querySelector<HTMLCanvasElement>("#c")!;
  const gl = cv.getContext("webgl", {alpha:true, antialias:false, premultipliedAlpha:false});

  var VS = "attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }";
  var FS = [
  "precision highp float;",
  "uniform vec2 uRes; uniform float uT, uAmp, uAge, uCool, uN1, uK1, uN2, uK2;",
  "const float PI = 3.14159265;",
  /* Large-argument Bessel approximation: enough to draw an honest circular Chladni figure. */
  "float bes(float x, float n){ float a = max(abs(x), 0.9); return sqrt(2.0/(PI*a)) * cos(a - n*1.5707963 - 0.7853982); }",
  "void main(){",
  "  vec2 q = (gl_FragCoord.xy - 0.5*uRes) / min(uRes.x, uRes.y);",
  "  float r = length(q) * 2.12;",
  "  float th = atan(q.y, q.x);",
  "  r += 0.004 * sin(th*7.0 + uT*0.55);",            /* liquid wobble */
  "  float plate = smoothstep(1.00, 0.955, r);",
  "  if(plate <= 0.001){ gl_FragColor = vec4(0.0); return; }",
  /* two superposed modes = the standing wave */
  "  float f = bes(uK1*r, uN1) * cos(uN1*th) * cos(uT*1.05)",
  "          + 0.72 * bes(uK2*r, uN2) * cos(uN2*th) * cos(uT*0.71 + 1.3);",
  /* light gathers on the nodal lines, where the wave cancels */
  "  float sharp = mix(46.0, 20.0, clamp(uAmp,0.0,1.0));",
  "  float nodal = exp(-abs(f) * sharp);",
  "  float halo  = exp(-abs(f) * sharp * 0.22) * 0.30;",
  /* gold sound rings travelling out from the strike */
  "  float ring = 0.0;",
  "  for(int i = 0; i < 3; i++){",
  "    float a = uAge - float(i) * 0.46;",
  "    if(a > 0.0){ float d = (r - a*0.78) * 7.5; ring += exp(-d*d) * exp(-a*1.35); }",
  "  }",
  "  float bindu = exp(-r*r*150.0);",
  "  float dome  = exp(-r*2.1) * 0.075;",
  "  vec3 warm = vec3(1.00, 0.695, 0.355);",
  "  vec3 cool = vec3(0.565, 0.715, 0.97);",
  "  vec3 tone = mix(warm, cool, clamp(uCool,0.0,1.0));",
  "  vec3 col = vec3(0.021, 0.024, 0.038);",
  "  col += tone * (nodal + halo) * (0.30 + 0.95*uAmp);",
  "  col += vec3(1.0, 0.83, 0.52) * ring * 0.85;",
  "  col += vec3(1.0, 0.90, 0.74) * bindu * (0.55 + 0.9*uAmp);",
  "  col += tone * dome;",
  "  col *= mix(0.42, 1.0, smoothstep(1.0, 0.18, r));",   /* let the rim fall into the page */
  "  float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);",
  "  col += (g - 0.5) * 0.013;",
  "  gl_FragColor = vec4(col * plate, plate);",
  "}"].join("\n");

  const U: Record<string, WebGLUniformLocation | null> = {};
  let ok = false;
  if(gl){
    const sh = function(type: number, src: string){
      const s = gl.createShader(type);
      if (s) { gl.shaderSource(s, src); gl.compileShader(s); }
      return s;
    };
    const prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, VS);
    const fs = sh(gl.FRAGMENT_SHADER, FS);
    if (prog && vs && fs) {
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
    }
    if(prog && gl.getProgramParameter(prog, gl.LINK_STATUS)){
      ok = true;
      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ["uRes","uT","uAmp","uAge","uCool","uN1","uK1","uN2","uK2"].forEach(function(n){ U[n] = gl.getUniformLocation(prog, n); });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
  }

  function resize(){
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if(w && h && (cv.width !== w || cv.height !== h)){
      cv.width = w; cv.height = h;
      if(ok && gl) gl.viewport(0, 0, w, h);
    }
  }

  /* ---------------- modes ---------------- */
  var MODES = {
    all:   {n1:4, k1:11.0, n2:7, k2:17.5, cool:0.26},
    kshyv: {n1:3, k1:9.20, n2:6, k2:15.1, cool:0.00},
    aum:   {n1:5, k1:13.5, n2:8, k2:21.0, cool:0.58}
  };
  function songMode(s: Release){
    const i = s.index;
    return {
      n1: 3 + (i % 4),
      k1: 8.6 + i * 1.18,
      n2: 5 + (i % 5),
      k2: 14.0 + i * 1.55,
      cool: s.channel === "aum" ? 0.58 : 0.0
    };
  }
  var cur = {n1:4, k1:11.0, n2:7, k2:17.5, cool:0.26};
  var tgt = {n1:4, k1:11.0, n2:7, k2:17.5, cool:0.26};

  /* ---------------- audio ---------------- */
  let ac: AudioContext | null = null;
  let master: GainNode;
  let ana: AnalyserNode | undefined;
  let drone: {g: GainNode; os: OscillatorNode[]} | null = null;
  let buf8: Uint8Array<ArrayBuffer> | undefined;
  function audio(){
    if(ac) return ac;
    var AC = window.AudioContext || (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if(!AC) return null;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.9;
    ana = ac.createAnalyser(); ana.fftSize = 512;
    buf8 = new Uint8Array(ana.fftSize);
    master.connect(ana); ana.connect(ac.destination);
    return ac;
  }
  function stopDrone(){
    if(!drone || !ac) return;
    const context = ac;
    var d = drone; drone = null;
    try{
      d.g.gain.cancelScheduledValues(context.currentTime);
      d.g.gain.setTargetAtTime(0.0001, context.currentTime, 0.25);
      d.os.forEach(function(o){ o.stop(context.currentTime + 1.6); });
    }catch(e){}
  }
  function playDrone(hz: number){
    const ac = audio();
    if(!ac) return;
    if(ac.state === "suspended") ac.resume();
    stopDrone();
    var g = ac.createGain(); g.gain.value = 0.0001;
    var lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1150; lp.Q.value = 0.6;
    g.connect(lp); lp.connect(master);
    const os: OscillatorNode[] = [];
    [[1, 0.5], [2, 0.16], [3, 0.07], [1.5, 0.1]].forEach(function(pair){
      var o = ac.createOscillator();
      o.type = "sine";
      o.frequency.value = hz * pair[0];
      var og = ac.createGain(); og.gain.value = pair[1];
      o.connect(og); og.connect(g);
      o.start();
      os.push(o);
    });
    /* a slow breath on the drone, the way a sustained chant moves */
    var lfo = ac.createOscillator(); lfo.frequency.value = 0.19;
    var lg = ac.createGain(); lg.gain.value = 0.10;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    os.push(lfo);
    g.gain.setTargetAtTime(0.5, ac.currentTime, 0.5);
    drone = {g:g, os:os};
  }
  function strike(hz: number){
    const ac = audio();
    if(!ac) return;
    if(ac.state === "suspended") ac.resume();
    var t0 = ac.currentTime;
    /* bowl partials, not a harmonic series */
    [[1, 0.42, 3.6], [2.01, 0.22, 2.6], [3.02, 0.13, 1.9], [4.18, 0.07, 1.3]].forEach(function(p){
      var o = ac.createOscillator(); o.type = "sine"; o.frequency.value = hz * p[0];
      var g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(p[1], t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + p[2]);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + p[2] + 0.1);
    });
    age = 0;
  }

  /* ---------------- ring of covers ---------------- */
  const plate = page.querySelector<HTMLElement>("#plate")!;
  var ringEl = page.querySelector<HTMLElement>("#ring")!;
  var hint = page.querySelector<HTMLElement>("#hint")!;
  const segments = page.querySelectorAll<HTMLButtonElement>(".seg button");
  let visible: Release[] = [];
  let nodes: HTMLButtonElement[] = [];

  function refill(){
    visible = SONGS.filter(s => channel === "all" || s.channel === channel).slice(0, 10);
    nodes = visible.map(function(s, i){
      var b = document.createElement("button");
      b.className = "node";
      b.type = "button";
      b.setAttribute("aria-label", s.name + ", " + channels[s.channel].name);
      var im = document.createElement("img");
      im.src = s.cover; im.alt = ""; im.width = 256; im.height = 256;
      im.loading = i < 6 ? "eager" : "lazy"; im.decoding = "async";
      b.appendChild(im);
      b.addEventListener("click", function(){ select(i); });
      return b;
    });
    ringEl.replaceChildren(...nodes);
  }

  function layout(){
    var size = plate.clientWidth;
    var rad = size * 0.372;
    var cs = Math.max(46, Math.round(size * 0.128));
    nodes.forEach(function(b, i){
      var a = -Math.PI / 2 + (i / nodes.length) * Math.PI * 2;
      b.style.setProperty("--x", (Math.cos(a) * rad).toFixed(1) + "px");
      b.style.setProperty("--y", (Math.sin(a) * rad).toFixed(1) + "px");
      b.style.setProperty("--s", cs + "px");
    });
  }

  /* ---------------- selection ---------------- */
  var sel = -1, age = 99;
  let channel: keyof typeof MODES = "all";
  var rest = page.querySelector<HTMLElement>("#title-rest")!;
  var now = page.querySelector<HTMLElement>("#now")!;
  var npCh = page.querySelector<HTMLElement>("#np-ch")!, npT = page.querySelector<HTMLElement>("#np-title")!;
  var npTone = page.querySelector<HTMLElement>("#np-tone")!, npLink = page.querySelector<HTMLAnchorElement>("#np-link")!;

  function paint(){
    nodes.forEach(function(b, i){
      b.classList.toggle("active", i === sel);
      b.classList.toggle("faded", sel >= 0 && i !== sel);
      b.style.setProperty("--x", b.dataset.x || b.style.getPropertyValue("--x"));
    });
    if(sel >= 0){
      nodes[sel].style.setProperty("--x", "0px");
      nodes[sel].style.setProperty("--y", "0px");
    }
    hint.style.opacity = sel >= 0 ? "0" : "1";
  }

  function select(i: number){
    if(sel === i){ clear(); return; }
    sel = i;
    layout(); paint();
    var s = visible[i];
    npCh.textContent = channels[s.channel].name;
    npCh.style.color = s.channel === "aum" ? "var(--ghost)" : "var(--brass)";
    npT.textContent = s.name;
    npTone.textContent = s.hz.toFixed(2) + " Hz";
    npLink.href = s.youtubeUrl;
    npLink.setAttribute("aria-label", "Watch " + s.name + " on YouTube");
    rest.classList.add("dim"); now.hidden = false;
    requestAnimationFrame(function(){ now.classList.remove("dim"); });
    tgt = songMode(s);
    playDrone(s.hz);
    strike(s.hz);
  }

  function clear(){
    sel = -1;
    layout(); paint();
    now.classList.add("dim");
    setTimeout(function(){ if(sel < 0) now.hidden = true; }, 420);
    rest.classList.remove("dim");
    tgt = MODES[channel];
    stopDrone();
  }

  segments.forEach(function(b){
    b.addEventListener("click", function(){
      channel = b.dataset.ch as keyof typeof MODES;
      segments.forEach(function(o){
        o.setAttribute("aria-pressed", String(o === b));
      });
      refill();
      if(sel >= 0) clear(); else { tgt = MODES[channel]; layout(); paint(); }
      page.style.setProperty("--brass", channel === "aum" ? "#8fb0d8" : "#e9ab63");
      page.querySelector<HTMLElement>("h1 .deva")!.style.color = channel === "aum" ? "var(--ghost)" : "#e9ab63";
    });
  });

  page.querySelector<HTMLElement>("#strike")!.addEventListener("click", function(){
    strike(sel >= 0 ? visible[sel].hz : (channel === "aum" ? 174.61 : 110.0));
  });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape" && sel >= 0) clear(); }, {signal: events.signal});

  /* ---------------- loop ---------------- */
  var amp = 0.28, t = 0, last = performance.now();
  let frameId: number;
  function frame(nowMs: number){
    var dt = Math.min((nowMs - last) / 1000, 0.05);
    last = nowMs;
    t += dt * (REDUCED ? 0.12 : 1);
    age += dt;

    var target;
    if(ana && drone && buf8){
      ana.getByteTimeDomainData(buf8);
      var sum = 0;
      for(var i = 0; i < buf8.length; i++){ var d = (buf8[i] - 128) / 128; sum += d * d; }
      target = 0.26 + Math.min(Math.sqrt(sum / buf8.length) * 2.9, 0.95);
    } else {
      target = 0.28 + (REDUCED ? 0 : 0.055 * Math.sin(t * 0.42));
    }
    amp += (target - amp) * 0.07;

    (["n1","k1","n2","k2","cool"] as const).forEach(function(k){ cur[k] += (tgt[k] - cur[k]) * 0.035; });

    if(ok && gl){
      resize();
      gl.uniform2f(U.uRes, cv.width, cv.height);
      gl.uniform1f(U.uT, t);
      gl.uniform1f(U.uAmp, amp);
      gl.uniform1f(U.uAge, age);
      gl.uniform1f(U.uCool, cur.cool);
      gl.uniform1f(U.uN1, cur.n1);
      gl.uniform1f(U.uK1, cur.k1);
      gl.uniform1f(U.uN2, cur.n2);
      gl.uniform1f(U.uK2, cur.k2);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    frameId = requestAnimationFrame(frame);
  }

  window.addEventListener("resize", function(){ layout(); resize(); }, {signal: events.signal});
  document.addEventListener("astro:before-swap", () => {
    events.abort();
    cancelAnimationFrame(frameId);
    void ac?.close();
  }, {once: true});
  refill(); layout(); paint(); resize();
  frameId = requestAnimationFrame(frame);
}

document.addEventListener("astro:page-load", initNada);
