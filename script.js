const $ = (selector) => document.querySelector(selector);
const mobile = matchMedia("(max-width:900px)");
const digits = (n) => Number(n).toLocaleString("ar-EG");
const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
const favorites = new Set((read("favorites") || "").split(",").filter(Boolean));
const themes = {
  dark: ["ليلي", "#265653"],
  sunset: ["غروب", "#9e496a"],
  ocean: ["محيط", "#4289be"],
  forest: ["غابة", "#587747"],
  cream: ["كريمي", "#f7edcc"],
  warm: ["دافئ", "#dfac81"],
  matrix: ["أخضر", "#18b779"],
};
let posts = [],
  current,
  onlySaved = false,
  request = 0;
function theme(name) {
  document.body.dataset.theme = name;
  for (const item of $("#colors").children)
    item.setAttribute("aria-pressed", item.dataset.name === name);
  store("selectedTheme", name);
}
for (const [name, [title, swatch]] of Object.entries(themes)) {
  const b = document.createElement("button");
  b.title = title;
  b.setAttribute("aria-label", title);
  b.dataset.name = name;
  b.style.setProperty("--swatch", swatch);
  b.onclick = () => theme(name);
  $("#colors").append(b);
}
theme(
  Object.hasOwn(themes, read("selectedTheme")) ? read("selectedTheme") : "dark",
);
let scale = Number(read("fontSizeMultiplier")) || 1;
function resize(value) {
  scale = Math.min(3, Math.max(0.8, value));
  document.documentElement.style.setProperty("--font", scale);
  $("#size").value = digits(Math.round(scale * 100)) + "٪";
  $("#smaller").disabled = scale <= 0.8;
  $("#larger").disabled = scale >= 3;
  store("fontSizeMultiplier", scale);
}
resize(scale);
$("#smaller").onclick = () => resize(Math.round(scale * 10 - 1) / 10);
$("#larger").onclick = () => resize(Math.round(scale * 10 + 1) / 10);
function settings(show) {
  $("#settings").hidden = !show;
  $("#options").setAttribute("aria-expanded", show);
}
$("#options").onclick = () => settings($("#settings").hidden);
document.addEventListener("click", (e) => {
  if (!e.target.closest("#settings,#options")) settings(false);
});
function drawer(show) {
  const opened = show && mobile.matches;
  $("aside").classList.toggle("open", opened);
  $("#veil").hidden = !opened;
  $("#menu").setAttribute("aria-expanded", opened);
  $("header").inert = $("main").inert = opened;
  if (opened) {
    $("#close").focus();
    document
      .querySelector("nav [aria-current]")
      ?.scrollIntoView({ block: "nearest" });
  } else if (mobile.matches) $("#menu").focus();
}
$("#menu").onclick = () => drawer(true);
$("#veil").onclick = $("#close").onclick = () => drawer(false);
mobile.addEventListener("change", () => drawer(false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!$("#veil").hidden) drawer(false);
    else if (!$("#settings").hidden) {
      settings(false);
      $("#options").focus();
    }
  }
});
const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/ى/g, "ي")
    .trim();
function list() {
  const nav = $("nav"),
    filter = normalize($("#query").value);
  nav.replaceChildren();
  posts.forEach((post, i) => {
    if (
      (onlySaved && !favorites.has(post.id)) ||
      !normalize(post.title).includes(filter)
    )
      return;
    const link = document.createElement("a"),
      number = document.createElement("small");
    link.href = "#" + post.id;
    number.textContent = digits(i + 1);
    link.append(number, post.title);
    if (post === current) link.setAttribute("aria-current", "page");
    link.onclick = () => {
      if (mobile.matches) drawer(false);
      if (post === current) window.scrollTo(0, 0);
    };
    nav.append(link);
  });
  if (!nav.children.length)
    nav.textContent = filter
      ? "لا توجد نتائج مطابقة"
      : "اضغط على علامة الحفظ لإضافة ورد إلى المفضلة.";
}
$("#query").oninput = list;
function tab(saved) {
  onlySaved = saved;
  $("#saved").setAttribute("aria-pressed", saved);
  $("#all").setAttribute("aria-pressed", !saved);
  $("#query").value = "";
  list();
}
$("#all").onclick = () => tab(false);
$("#saved").onclick = () => tab(true);
function savedState() {
  const saved = favorites.has(current.id);
  $("#save").setAttribute("aria-pressed", saved);
  $("#save").title = saved ? "إزالة من المفضلة" : "حفظ في المفضلة";
  $("#save").setAttribute("aria-label", $("#save").title);
}
$("#save").onclick = () => {
  if (!current) return;
  const id = current.id;
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  store("favorites", [...favorites].join(","));
  savedState();
  list();
};
async function fetchFile(url) {
  const r = await fetch(url);
  if (!r.ok) throw Error(r.status);
  return r;
}
function failure(retry) {
  const b = document.createElement("button");
  b.textContent = "تعذّر التحميل. إعادة المحاولة";
  b.onclick = retry;
  $("article").replaceChildren(b);
  $("article").setAttribute("aria-busy", "false");
}
function adjacent(selector, post, label) {
  const a = $(selector);
  a.hidden = !post;
  if (post) {
    a.href = "#" + post.id;
    a.textContent = label + " · " + post.title;
  }
}
// Map each digit separately to preserve leading zeroes and existing punctuation.
const arabicDigits = (text) => text.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
function formatArabic(article) {
  const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const tokens =
    /\[سورة [^\]\n]+\]|﴿[٠-٩]+﴾|\(?[٠-٩]+ مرات\)?|\(?[٠-٩]+ مرة\)?|[^\s]+ +[ۖۗۘۙۚۛۜ.]|﴿[^\s﴾]+|[^\s﴿]+﴾[،.؟]?/gu;
  for (const node of nodes) {
    const source = (node.data = arabicDigits(node.data));
    const parts = document.createDocumentFragment();
    let offset = 0;
    for (const match of source.matchAll(tokens)) {
      const text = match[0];
      const span = document.createElement("span");
      span.className = "unit";
      if (text.startsWith("[سورة ")) {
        span.classList.add("citation");
        const range = text.match(/[٠-٩]+ *- *[٠-٩]+/);
        if (range) {
          const numbers = document.createElement("bdi");
          // Read the range from the right while keeping each number's digits together.
          numbers.dir = "rtl";
          for (const part of range[0].split(/( *- *)/)) {
            const endpoint = document.createElement("bdi");
            endpoint.dir = "ltr";
            endpoint.textContent = part;
            numbers.append(endpoint);
          }
          span.append(
            text.slice(0, range.index),
            numbers,
            text.slice(range.index + range[0].length),
          );
        } else span.textContent = text;
      } else span.textContent = text;
      parts.append(source.slice(offset, match.index), span);
      offset = match.index + text.length;
    }
    if (offset) {
      parts.append(source.slice(offset));
      node.replaceWith(parts);
    }
  }
  for (const count of article.querySelectorAll("code")) {
    if (/^×[٠-٩]+$/.test(count.textContent)) count.dir = "ltr";
  }
}

async function show() {
  const token = ++request;
  current = posts.find((p) => p.id === location.hash.slice(1)) || posts[0];
  const i = posts.indexOf(current),
    article = $("article");
  $("h1").textContent = current.title;
  $(".number").textContent = digits(i + 1) + " من " + digits(posts.length);
  document.title = current.title + " | الأوراد والأحزاب";
  savedState();
  list();
  adjacent("#prev", posts[i - 1], "السابق");
  adjacent("#next", posts[i + 1], "التالي");
  article.setAttribute("aria-busy", "true");
  article.textContent = "جارٍ تحميل النص…";
  window.scrollTo(0, 0);
  try {
    const md = await (await fetchFile(current.file)).text();
    if (token !== request) return;
    article.innerHTML = marked.parse(md);
    const heading = article.querySelector("h1");
    if (heading) {
      $("h1").textContent = arabicDigits(heading.textContent);
      heading.remove();
      if (article.firstElementChild?.matches("hr"))
        article.firstElementChild.remove();
    }
    for (const el of article.querySelectorAll("p")) {
      const value = el.textContent.trim();
      if (/^✨+$/u.test(value)) el.replaceWith(document.createElement("hr"));
      if (normalize(value) === "بسم الله الرحمن الرحيم")
        el.classList.add("basmala");
    }
    formatArabic(article);
    article.setAttribute("aria-busy", "false");
  } catch {
    if (token === request) failure(show);
  }
}
function progress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  $("#progress").style.width =
    (max > 0 ? Math.min(100, (100 * scrollY) / max) : 0) + "%";
}
window.addEventListener("scroll", progress, { passive: true });
new ResizeObserver(progress).observe($("main"));
async function start() {
  try {
    posts = await (await fetchFile("posts-index.json")).json();
    window.addEventListener("hashchange", show);
    show();
  } catch {
    failure(start);
  }
}
$(".skip").onclick = (event) => {
  event.preventDefault();
  $("main").focus();
  $("main").scrollIntoView();
};
start();
