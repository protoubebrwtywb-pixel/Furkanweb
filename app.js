"use strict";
const byId = id => document.getElementById(id);
const videos = window.furkanVideos;
const player = byId("movie");
const start = byId("play");
const save = byId("save");
const download = byId("download");
const shelf = byId("shelf");
const appleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
// Pages serves video/mp4 for playback. The raw copy is an octet-stream file download.
const rawRoot = "https://raw.githubusercontent.com/protoubebrwtywb-pixel/Furkanweb/main/";
const saveLabel = appleMobile ? "حفظ في الصور" : "حفظ ومشاركة";
const downloadHelp = byId("ios-help").textContent;
if (appleMobile) {
  byId("download-label").textContent = "تنزيل للملفات";
  byId("ios-help").hidden = false;
}
let current, selected, timer, pendingShare, shareFile;
const urlFor = (video, file) => "media/" + encodeURIComponent(video.id) + "/" + encodeURIComponent(file) +
  (video.revision ? "?v=" + encodeURIComponent(video.revision) : "");
const fragment = (video, index) => "#" + video.id + (index ? "/" + index : "");
const notify = text => {
  clearTimeout(timer);
  byId("toast").textContent = text;
  timer = setTimeout(() => { byId("toast").textContent = ""; }, 2900);
};
const formatTime = s => [Math.floor(s / 60), Math.floor(s % 60)].map(n => String(n).padStart(2, "0")).join(":");
const label = (node, value) => {node.querySelector("span").textContent = value;};

function selectEdition(index, rememberPosition) {
  const info = current.editions[index];
  const resume = rememberPosition && !player.paused && !player.ended;
  const pos = rememberPosition && !player.ended ? player.currentTime : 0;
  selected = index;
  player.pause();
  player.onloadedmetadata = null;
  pendingShare?.abort();
  pendingShare = null;
  shareFile = null;
  save.disabled = false;
  if (appleMobile) byId("ios-help").textContent = downloadHelp;
  label(save, saveLabel);
  byId("error").hidden = true;
  [...byId("variants").children].forEach((e,i) => e.setAttribute("aria-pressed", String(i === index)));
  const media = urlFor(current,info.file);
  download.href = appleMobile ? rawRoot + media : media;
  download.download = info.file;
  download.setAttribute("aria-label", "تنزيل الفيديو " + info.label);
  byId("mb").textContent = (info.bytes / 1000000).toFixed(1) + " MB";
  player.preload = pos || resume ? "metadata" : "none";
  player.src = media;
  player.controls = Boolean(pos || resume);
  start.hidden = player.controls;
  if (pos) player.onloadedmetadata = () => {
    player.currentTime = Math.min(pos, player.duration - 0.05);
  };
  if (resume) begin();
}

async function begin() {
  start.hidden = true;
  player.controls = true;
  try { await player.play(); }
  catch (err) {
    if (err.name === "AbortError") return;
    start.hidden = false;
    player.controls = false;
    if (err.name !== "NotAllowedError") player.dispatchEvent(new Event("error"));
  }
}
start.onclick = begin;
player.addEventListener("ended", () => {player.controls = false;start.hidden = false;});
player.addEventListener("play", () => {player.controls = true;start.hidden = true;});
player.addEventListener("error", () => {
  byId("error").hidden = false;
  byId("error").textContent = "تعذّرت المعاينة. تگدر تنزّل الفيديو من الزر أعلاه.";
});

function openVideo(video, index) {
  const same = current === video;
  if (same && selected === index) return;
  if (!same) {
    current = video;
    byId("client").textContent = video.client;
    byId("category").textContent = video.type;
    byId("name").textContent = video.title;
    byId("duration").textContent = formatTime(video.seconds);
    byId("res").textContent = video.width + " × " + video.height;
    byId("player").style.aspectRatio = video.width + " / " + video.height;
    document.title = video.title + " | " + video.client;
    player.poster = urlFor(video,video.poster);
    player.setAttribute("aria-label", "معاينة " + video.title);
    byId("cover").href = player.poster;
    byId("cover").download = video.poster;
    byId("image-format").textContent = video.poster.split(".").pop().toUpperCase();
    player.replaceChildren();
    if (video.captions) {
      const track = document.createElement("track");
      track.kind = "captions";
      track.srclang = "ar";
      track.label = "العربية";
      track.src = urlFor(video,video.captions);
      player.append(track);
    }
    const choices = byId("variants");
    choices.hidden = video.editions.length === 1;
    choices.replaceChildren();
    video.editions.forEach((edition,i) => {
      const b = document.createElement("button");
      b.type = "button";
      if (["music","mic"].includes(edition.icon)) {
        b.innerHTML = '<svg aria-hidden="true"><use href="#' + edition.icon + '"/></svg>';
      }
      b.append(edition.label);
      b.onclick = () => {
        if (selected === i) return;
        history.replaceState(null, "", fragment(video,i));
        selectEdition(i,true);
      };
      choices.append(b);
    });
    [...shelf.children].forEach(a => {
      if (a.hash === fragment(video,0)) a.setAttribute("aria-current","true");
      else a.removeAttribute("aria-current");
    });
  }
  selectEdition(index,same);
}

function route() {
  if (location.hash === "#library" && current) return;
  const [id,edition] = location.hash.slice(1).split("/");
  const v = videos.find(x => x.id === id) || videos[0];
  const i = Number(edition);
  openVideo(v,Number.isInteger(i) && i >= 0 && i < v.editions.length ? i : 0);
  if (location.hash !== "#library") window.scrollTo({top:0,behavior:"instant"});
}
if (videos.length > 1) {
  byId("library").hidden = byId("all").hidden = false;
  videos.forEach(video => {
    const a = document.createElement("a");
    a.href = fragment(video,0);
    a.innerHTML = '<img loading="lazy" alt=""><strong></strong><span></span>';
    a.querySelector("img").src = urlFor(video,video.poster);
    a.querySelector("strong").textContent = video.title;
    label(a,video.client);
    shelf.append(a);
  });
}
window.addEventListener("hashchange",route);
route();

byId("copy").onclick = async () => {
  const url = new URL(fragment(current,selected),location.href).href;
  try {await navigator.clipboard.writeText(url);notify("تم نسخ رابط الفيديو");}
  catch {window.prompt("انسخ رابط الفيديو",url);}
};

// On iOS, the share sheet needs its own user gesture after fetching a large MP4.
if (navigator.canShare && navigator.share) {
  try {save.hidden = !navigator.canShare({files:[new File(["video"],"reel.mp4",{type:"video/mp4"})]});}
  catch {save.hidden = true;}
}
save.onclick = async () => {
  if (shareFile) {
    try {await navigator.share({files:[shareFile],title:current.title});}
    catch (err) {if (err.name !== "AbortError") notify("استخدم زر تنزيل الفيديو");}
    return;
  }
  const req = new AbortController();
  pendingShare = req;
  save.disabled = true;
  label(save,"جاري التجهيز…");
  try {
    const result = await fetch(player.src,{signal:req.signal});
    if (!result.ok) throw Error("fetch");
    const file = new File([await result.blob()], download.download, {type:"video/mp4"});
    if (req.signal.aborted) return;
    if (file.size !== current.editions[selected].bytes || !navigator.canShare({files:[file]})) throw Error("share");
    shareFile = file;
    label(save,appleMobile ? "اضغط لحفظ الفيديو" : "فتح خيارات الحفظ");
    if (appleMobile) byId("ios-help").textContent = "من قائمة المشاركة اختار «حفظ الفيديو» حتى ينحفظ بالصور.";
    if (navigator.userActivation?.isActive) {
      try {await navigator.share({files:[file],title:current.title});}
      catch(err) {if (err.name !== "AbortError") notify("اضغط لفتح خيارات الحفظ");}
    } else {notify("الفيديو جاهز، اضغط لفتح خيارات الحفظ");}
  } catch(err) {
    if (!req.signal.aborted) {
      label(save,saveLabel);
      notify("استخدم زر تنزيل الفيديو");
    }
  } finally {
    if (pendingShare === req) {pendingShare = null;save.disabled = false;}
  }
};
