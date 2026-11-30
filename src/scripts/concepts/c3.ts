import { channels, songs } from "../../data/kshyv-aum";
import { conceptMeta } from "../../data/kshyv-aum-concepts";

type RGB = [number, number, number];

function initTheDay(){
  const page = document.querySelector<HTMLElement>(".c3-page");
  if (!page) return;
  const events = new AbortController();
  /* hour: when this hymn belongs in the day of worship */
  const SONGS = songs.flatMap(song => {
    const meta = conceptMeta[song.id];
    return meta ? [{...song, ...meta, name: song.label ?? song.title.trim()}] : [];
  }).sort((a, b) => a.hour - b.hour);
  if (!SONGS.length) return;

  /* sky keys: hour, top colour, bottom colour */
  var SKY: [number, RGB, RGB][] = [
    [4.0,  [16,26,58],   [42,34,80]],
    [6.2,  [107,58,86],  [217,138,90]],
    [7.6,  [63,110,168], [240,192,116]],
    [9.2,  [90,143,196], [188,216,234]],
    [12.0, [127,178,221],[225,238,245]],
    [15.0, [134,176,214],[233,228,214]],
    [16.5, [154,143,176],[239,192,138]],
    [18.6, [138,63,58],  [232,128,63]],
    [20.2, [47,42,82],   [123,74,116]],
    [23.0, [7,10,28],    [27,31,62]]
  ];

  function lerp(a: number, b: number, k: number){ return a + (b - a) * k; }
  function mix(c1: RGB, c2: RGB, k: number): RGB{ return [Math.round(lerp(c1[0],c2[0],k)), Math.round(lerp(c1[1],c2[1],k)), Math.round(lerp(c1[2],c2[2],k))]; }
  function rgb(c: RGB){ return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")"; }
  function lum(c: RGB){ return (0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2]) / 255; }

  function skyAt(h: number){
    if(h <= SKY[0][0]) return {a:SKY[0][1], b:SKY[0][2]};
    for(var i = 1; i < SKY.length; i++){
      if(h <= SKY[i][0]){
        var k = (h - SKY[i-1][0]) / (SKY[i][0] - SKY[i-1][0]);
        return {a: mix(SKY[i-1][1], SKY[i][1], k), b: mix(SKY[i-1][2], SKY[i][2], k)};
      }
    }
    return {a:SKY[SKY.length-1][1], b:SKY[SKY.length-1][2]};
  }

  /* build the rail */
  var rail = page.querySelector<HTMLElement>("#rail")!;
  SONGS.forEach(function(s){
    var el = document.createElement("article");
    el.className = "hour";
    var hh = Math.floor(s.hour), mm = Math.round((s.hour - hh) * 60);
    el.innerHTML =
      '<span class="t">' + (hh<10?"0":"") + hh + ":" + (mm<10?"0":"") + mm + '</span>' +
      '<img src="' + s.cover + '" alt="" width="256" height="256" loading="lazy" decoding="async">' +
      '<span class="ch"></span><p class="deva"></p><h2></h2><p class="why"></p>' +
      '<a target="_blank" rel="noopener">Listen on YouTube →</a>';
    el.querySelector(".ch")!.textContent = channels[s.channel].name;
    el.querySelector(".deva")!.textContent = s.deva;
    el.querySelector("h2")!.textContent = s.name;
    el.querySelector(".why")!.textContent = s.why;
    var a = el.querySelector("a")!;
    a.href = s.youtubeUrl;
    a.setAttribute("aria-label", "Listen to " + s.name + " on YouTube");
    rail.appendChild(el);
  });

  var clock = page.querySelector<HTMLElement>("#clock")!, disc = page.querySelector<HTMLElement>("#disc")!;
  var root = page;
  var H0 = SONGS[0].hour, H1 = SONGS[SONGS.length - 1].hour;
  var queued = false;

  function paint(){
    queued = false;
    var span = rail.scrollWidth - rail.clientWidth;
    var p = span > 0 ? Math.min(Math.max(rail.scrollLeft / span, 0), 1) : 0;
    var h = lerp(H0, H1, p);

    var sky = skyAt(h);
    root.style.setProperty("--sky-a", rgb(sky.a));
    root.style.setProperty("--sky-b", rgb(sky.b));

    /* keep the type readable whatever the sky is doing */
    var bright = lum(sky.b) > 0.56;
    root.style.setProperty("--fg", bright ? "#14150f" : "#f3efe6");
    root.style.setProperty("--fg-mute", bright ? "#14150fa6" : "#f3efe6a8");
    root.style.setProperty("--card", bright ? "#ffffff5c" : "#ffffff14");
    root.style.setProperty("--edge", bright ? "#14150f2b" : "#ffffff2e");
    root.style.setProperty("color-scheme", bright ? "light" : "dark");

    var hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    if(mm === 60){ mm = 0; hh += 1; }
    clock.textContent = (hh<10?"0":"") + hh + ":" + (mm<10?"0":"") + mm;

    /* the disc rides an arc: up through the morning, down past dusk */
    var night = h >= 18.6;
    disc.classList.toggle("moon", night);
    var arc = night ? (h - 18.6) / (24 - 18.6) : (h - 4) / (18.6 - 4);
    disc.style.left = (p * 100) + "%";
    disc.style.bottom = (Math.sin(Math.min(Math.max(arc,0),1) * Math.PI) * 78) + "%";
  }

  rail.addEventListener("scroll", function(){
    if(!queued){ queued = true; requestAnimationFrame(paint); }
  }, {passive:true});
  window.addEventListener("resize", paint, {signal: events.signal});
  document.addEventListener("astro:before-swap", () => events.abort(), {once: true});
  paint();
}

document.addEventListener("astro:page-load", initTheDay);
