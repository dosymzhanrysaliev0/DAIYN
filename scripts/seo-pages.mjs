import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (file) => JSON.parse(await readFile(path.join(root, file), "utf8"));
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

function difficultyList(plan) {
  return `<ul class="guide-metrics"><li><strong>${plan.difficulty.easy}</strong><span>A · базалық</span></li><li><strong>${plan.difficulty.medium}</strong><span>B · орташа</span></li><li><strong>${plan.difficulty.hard}</strong><span>C · жоғары</span></li></ul>`;
}

function layout({ title, description, canonical, css, body, structuredData }) {
  const jsonLd = JSON.stringify(structuredData).replace(/</g, "\\u003c");
  const themeScript = css.startsWith("../..") ? "../../theme.js?v=1" : "../theme.js?v=1";
  return `<!doctype html>
<html lang="kk">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#f5f7f8">
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="icon" href="${css === "../subject-guide.css" ? "../favicon.svg" : "../../favicon.svg"}" type="image/svg+xml">
  <script src="${themeScript}"></script>
  <link rel="stylesheet" href="${css}">
  <script type="application/ld+json">${jsonLd}</script>
  <title>${escapeHtml(title)}</title>
</head>
<body>
${body}
</body>
</html>
`;
}

export async function generateSubjectPages(output, siteUrl) {
  const [manifest, specifications, config] = await Promise.all([
    readJson("site/data/manifest.json"),
    readJson("site/data/subject-specifications.json"),
    readJson("site/data/exam-config.json"),
  ]);
  const specById = new Map(specifications.subjects.map((subject) => [subject.id, subject]));
  const subjectById = new Map(manifest.subjects.map((subject) => [subject.id, subject]));
  const base = path.join(output, "subjects");
  await mkdir(base, { recursive: true });
  const urls = [`${siteUrl}/`, `${siteUrl}/subjects/`];
  const totalQuestionCount = manifest.subjects.reduce((total, subject) => total + subject.questionCount, 0);
  const approvedQuestionCount = manifest.subjects.reduce((total, subject) => total + subject.approvedQuestionCount, 0);
  const cards = manifest.subjects.map((subject) => `<a class="subject-card" href="./${encodeURIComponent(subject.id)}/"><span class="subject-card-top"><span>${subject.mandatory ? "МІНДЕТТІ ПӘН" : "БЕЙІНДІК ПӘН"}</span><span>${subject.questionCount} жазба</span></span><strong>${escapeHtml(subject.name)}</strong><span>${subject.topics.length} бастапқы тақырып белгісі · ${subject.approvedQuestionCount} сарапшы мақұлдаған</span><span class="card-link">Пән бөлімдерін көру <span aria-hidden="true">→</span></span></a>`).join("");
  const directoryBody = `<header class="guide-header"><a class="guide-brand" href="../index.html"><span class="guide-mark">Д</span><span><strong>дайын</strong><small>ТЕГІН ҰБТ ДАЙЫНДЫҒЫ</small></span></a><nav><a href="../index.html">Басты бет</a><a class="guide-cta" href="../index.html?view=tests">Тест таңдау</a><button class="theme-button" type="button" data-theme-toggle aria-label="Қараңғы режимді қосу"><span class="theme-icon" aria-hidden="true">☾</span><span class="theme-label">Қараңғы режим</span></button></nav></header>
<main class="guide-main"><p class="guide-breadcrumb"><a href="../index.html">Басты бет</a> / Пәндер</p><p class="guide-kicker">ҰТО СПЕЦИФИКАЦИЯСЫ · 2026</p><h1>ҰБТ пәндері мен бөлімдері</h1><p class="guide-lead">Әр пәннің ресми 2026 спецификациясындағы бөлімдерін көр. Бұл беттер дайындық аясын таныстырады; жергілікті демо сұрақтар пән маманымен әлі тексерілмеген.</p><div class="guide-notice"><strong>Сұрақ қоры:</strong> ${manifest.subjects.length} пәнде ${totalQuestionCount} жазба бар. Сарапшы мақұлдаған сұрақ саны — ${approvedQuestionCount}. 20 сұрақтық пән тесті 20 бірегей мақұлданған сұрақ пен 10/6/4 қиындық үлесі жиналғанда ғана ашылады.</div><section class="subject-grid" aria-label="Пәндер">${cards}</section><section class="guide-footnote"><h2>ҰБТ форматы</h2><p>ҰТО жариялаған толық оқу мерзіміндегі формат: 3 міндетті және 2 бейіндік пән, 120 тапсырма, 140 балл, 240 минут. Толық ресми ақпаратты ҰТО-дан тексер.</p><a href="https://testcenter.kz/?page_id=23360" target="_blank" rel="noopener noreferrer">ҰТО формат беті ↗</a></section></main>
<footer class="guide-footer">Дайын · тегін оқу платформасы · <a href="../privacy.html">Құпиялық</a></footer>`;
  const directory = layout({
    title: "ҰБТ пәндері мен ресми бөлімдері · Дайын",
    description: "ҰБТ-ның 16 пәні бойынша ҰТО-ның 2026 жылғы ресми спецификация бөлімдері және сұрақ қорының ашық мәртебесі.",
    canonical: `${siteUrl}/subjects/`,
    css: "../subject-guide.css",
    body: directoryBody,
    structuredData: { "@context": "https://schema.org", "@type": "CollectionPage", name: "ҰБТ пәндері мен ресми бөлімдері", inLanguage: "kk", url: `${siteUrl}/subjects/`, isPartOf: { "@type": "WebSite", name: "Дайын", url: `${siteUrl}/` } },
  });
  await writeFile(path.join(base, "index.html"), directory);

  for (const subject of manifest.subjects) {
    const specification = specById.get(subject.id);
    if (!specification) throw new Error(`Official specification missing for ${subject.id}`);
    const plan = config.subjectBlueprints[subject.id] || (subject.mandatory ? config.mandatory.find((item) => item.subjectId === subject.id) : config.profileSubject);
    if (!plan) throw new Error(`Exam blueprint missing for ${subject.id}`);
    const taskTypes = Object.entries(plan.questionTypes || {}).filter(([, count]) => count > 0).map(([type, count]) => {
      const labels = { "single-choice": "бір дұрыс жауап", "context-single-choice": "контекстегі бір дұрыс жауап", "multiple-select": "бір немесе бірнеше дұрыс жауап", matching: "сәйкестендіру" };
      return `<li><strong>${count}</strong> · ${labels[type] || escapeHtml(type)}</li>`;
    }).join("");
    const topics = specification.officialSections.map((section) => `<li>${escapeHtml(section)}</li>`).join("");
    const profileCombos = manifest.combos.filter((pair) => pair.includes(subject.id)).map((pair) => {
      const other = pair.find((id) => id !== subject.id);
      const otherSubject = subjectById.get(other);
      return otherSubject ? `<li><a href="../${encodeURIComponent(other)}/">${escapeHtml(otherSubject.name)}</a></li>` : "";
    }).join("");
    const description = `${subject.name}: ҰТО-ның 2026 спецификация бөлімдері, ҰБТ тапсырма құрылымы және Дайын сайтындағы ашық сұрақ қоры.`;
    const pageUrl = `${siteUrl}/subjects/${encodeURIComponent(subject.id)}/`;
    const body = `<header class="guide-header"><a class="guide-brand" href="../../index.html"><span class="guide-mark">Д</span><span><strong>дайын</strong><small>ТЕГІН ҰБТ ДАЙЫНДЫҒЫ</small></span></a><nav><a href="../index.html">Барлық пән</a><a class="guide-cta" href="../../index.html?view=tests">Тест таңдау</a><button class="theme-button" type="button" data-theme-toggle aria-label="Қараңғы режимді қосу"><span class="theme-icon" aria-hidden="true">☾</span><span class="theme-label">Қараңғы режим</span></button></nav></header>
<main class="guide-main"><p class="guide-breadcrumb"><a href="../../index.html">Басты бет</a> / <a href="../index.html">Пәндер</a> / ${escapeHtml(subject.name)}</p><p class="guide-kicker">${subject.mandatory ? "МІНДЕТТІ ПӘН" : "БЕЙІНДІК ПӘН"} · ҰТО СПЕЦИФИКАЦИЯСЫ</p><h1>ҰБТ-ға ${escapeHtml(subject.name)} пәнінен дайындық</h1><p class="guide-lead">Бұл пәннің ҰТО жариялаған бөлімдері мен тапсырма құрылымын бір жерден қара. Спецификация 2026 жылдан қолдануға арналған; 2027 жылға бөлек расталмаған өзгерісті қоспадық.</p>
<div class="guide-columns"><section class="guide-panel"><h2>Пәндік тест құрылымы</h2><ul class="guide-stat-list"><li><strong>${plan.questionCount}</strong><span>сұрақ</span></li><li><strong>${plan.maxPoints}</strong><span>ең жоғары балл</span></li><li><strong>50 / 30 / 20%</strong><span>A / B / C қиындық үлесі</span></li></ul>${difficultyList(plan)}<h3>Тапсырма түрлері</h3><ul class="guide-type-list">${taskTypes}</ul></section><section class="guide-panel guide-source"><h2>Сұрақ қорының мәртебесі</h2><p><strong>${subject.questionCount}</strong> жазба, <strong>${subject.approvedQuestionCount}</strong> сарапшы мақұлдаған сұрақ.</p><p>Бір пәндік 20 сұрақтық тест 20 бірегей мақұлданған сұрақ пен 10/6/4 қиындық үлесі жиналғанда ғана ашылады.</p><a class="guide-cta" href="../../index.html?view=tests">20 сұрақтық тестті көру</a><a class="guide-text-link" href="${escapeHtml(specification.specificationUrl)}" target="_blank" rel="noopener noreferrer">ҰТО-ның пән спецификациясын ашу ↗</a></section></div>
<section class="guide-panel guide-sections"><h2>Ресми спецификациядағы бөлімдер</h2><ol>${topics}</ol><p class="guide-note">Бұл — 2026 спецификациясынан алынған бөлім атаулары. Қазіргі демо сұрақтардың оқу мақсаттарына сәйкестігі әзірге сараптамадан өтпеген.</p></section>
${profileCombos ? `<section class="guide-panel"><h2>Осы пән кіретін бейіндік жұптар</h2><ul class="guide-type-list">${profileCombos}</ul></section>` : ""}
<section class="guide-footnote"><h2>Дереккөз және тексерілген күн</h2><p>Ұлттық тестілеу орталығының ресми спецификациясы · ${escapeHtml(specification.appliesFrom)} жылдан бастап · ${escapeHtml(specifications.checkedOn)} күні қаралды.</p><p>ҰБТ форматы туралы соңғы мәліметті ҰТО-ның ресми бетінен қайта тексер.</p><a href="https://testcenter.kz/?page_id=23360" target="_blank" rel="noopener noreferrer">ҰТО форматы ↗</a> · <a href="https://new.testcenter.kz/?page_id=23376" target="_blank" rel="noopener noreferrer">Барлық спецификация ↗</a></section></main>
<footer class="guide-footer">Дайын · тегін оқу платформасы · <a href="../../privacy.html">Құпиялық</a></footer>`;
    const html = layout({ title: `ҰБТ-ға ${subject.name} дайындық · Дайын`, description, canonical: pageUrl, css: "../../subject-guide.css", body, structuredData: { "@context": "https://schema.org", "@type": "WebPage", name: `ҰБТ-ға ${subject.name} дайындық`, description, inLanguage: "kk", url: pageUrl, isPartOf: { "@type": "WebSite", name: "Дайын", url: `${siteUrl}/` }, about: { "@type": "Thing", name: subject.name } } });
    const subjectDirectory = path.join(base, subject.id);
    await mkdir(subjectDirectory, { recursive: true });
    await writeFile(path.join(subjectDirectory, "index.html"), html);
    urls.push(pageUrl);
  }
  return urls;
}
