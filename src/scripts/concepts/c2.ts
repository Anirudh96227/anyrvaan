import { channels, songs } from "../../data/kshyv-aum";
import { conceptMeta } from "../../data/kshyv-aum-concepts";

function initDarshan(){
  const page = document.querySelector<HTMLElement>(".c2-page");
  if (!page) return;
  const events = new AbortController();
  const SONGS = songs.map(song => ({
    ...song,
    deva: conceptMeta[song.id]?.deva,
    name: song.label ?? song.title.trim(),
  }));
  if (!SONGS.length) return;
  const TOTAL = SONGS.length;

  var art = page.querySelector<HTMLImageElement>("#art")!, count = page.querySelector<HTMLElement>("#count")!;
  var ch = page.querySelector<HTMLElement>("#ch")!, deva = page.querySelector<HTMLElement>("#deva")!;
  var title = page.querySelector<HTMLElement>("#title")!, line = page.querySelector<HTMLElement>("#line")!;
  var listen = page.querySelector<HTMLAnchorElement>("#listen")!, ticksEl = page.querySelector<HTMLElement>("#ticks")!;
  var i = 0, busy = false;
  let changeTimer: number | undefined;

  var ticks = SONGS.map(function(s, n){
    var b = document.createElement("button");
    b.className = "tick"; b.type = "button";
    b.setAttribute("aria-label", "Release " + (n + 1) + ", " + s.name);
    b.addEventListener("click", function(){ go(n); });
    ticksEl.appendChild(b);
    return b;
  });

  function pad(n: number){ return (n < 10 ? "0" : "") + n; }

  function render(){
    var s = SONGS[i];
    ch.textContent = channels[s.channel].name;
    deva.textContent = s.deva ?? "";
    deva.hidden = !s.deva;
    title.textContent = s.name;
    line.textContent = s.subtitle ?? "";
    line.hidden = !s.subtitle;
    listen.href = s.youtubeUrl;
    listen.setAttribute("aria-label", "Listen to " + s.name + " on YouTube");
    count.textContent = pad(i + 1) + " / " + TOTAL;
    ticks.forEach(function(b, n){ b.setAttribute("aria-current", String(n === i)); });
    var ahead = new Image(); ahead.src = SONGS[(i + 1) % SONGS.length].cover;
  }

  function go(n: number){
    if(busy || n === i) return;
    busy = true;
    i = (n + SONGS.length) % SONGS.length;
    art.classList.add("out");
    changeTimer = window.setTimeout(function(){
      art.src = SONGS[i].cover;
      render();
      art.classList.remove("out");
      busy = false;
    }, 280);
  }

  page.querySelector<HTMLElement>("#prev")!.addEventListener("click", function(){ go(i - 1); });
  page.querySelector<HTMLElement>("#next")!.addEventListener("click", function(){ go(i + 1); });
  document.addEventListener("keydown", function(e){
    if(e.key === "ArrowLeft") go(i - 1);
    if(e.key === "ArrowRight") go(i + 1);
  }, {signal: events.signal});
  document.addEventListener("astro:before-swap", () => {
    events.abort();
    window.clearTimeout(changeTimer);
  }, {once: true});

  render();
}

document.addEventListener("astro:page-load", initDarshan);
