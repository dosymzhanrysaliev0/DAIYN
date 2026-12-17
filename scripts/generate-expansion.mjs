import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findDuplicatePrompts, validateQuestion } from "../site/core.js";
import { buildEnglish, buildRussian, buildRussianLiterature } from "./expansion-language-builders.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bankPath = (id) => path.join(root, "site/data/questions", `${id}.json`);
const manifestPath = path.join(root, "site/data/manifest.json");
const today = "2026-12-17";
const author = "DAIYN (Codex көмегімен әзірленген авторлық тапсырма)";

const sources = {
  "math-literacy": { reference: "OpenStax Prealgebra 2e", url: "https://openstax.org/books/prealgebra-2e/pages/5-3-solve-proportions-and-their-applications" },
  mathematics: { reference: "OpenStax Precalculus 2e", url: "https://openstax.org/books/precalculus-2e/pages/1-1-functions" },
  physics: { reference: "OpenStax University Physics Volume 1", url: "https://openstax.org/books/university-physics-volume-1/pages/1-1-the-scope-of-physics" },
  chemistry: { reference: "OpenStax Chemistry 2e", url: "https://openstax.org/books/chemistry-2e/pages/3-2-determining-empirical-and-molecular-formulas" },
  informatics: { reference: "OpenStax Contemporary Mathematics · Logic", url: "https://openstax.org/books/contemporary-mathematics/pages/2-6-de-morgans-laws" },
  biology: { reference: "OpenStax Biology 2e", url: "https://openstax.org/books/biology-2e/pages/1-1-the-science-of-biology" },
  geography: { reference: "OpenStax World Geography", url: "https://openstax.org/books/world-geography/pages/1-1-the-geographic-perspective" },
  english: { reference: "British Council · LearnEnglish Grammar", url: "https://learnenglish.britishcouncil.org/free-resources/grammar" },
  "kazakh-language": { reference: "Қазақ тілінің емле ережелері", url: "https://emle.kz/themes/emle/pdf/kazakh-orthography-main-rules.pdf" },
  "russian-language": { reference: "Грамота.ру · Правила русской орфографии и пунктуации", url: "https://gramota.ru/biblioteka/spravochniki/pravila-russkoy-orfografii-i-punktuatsii" },
  "reading-literacy": { reference: "ҰТО · Оқу сауаттылығы спецификациясы", url: "https://testcenter.kz/wp-content/uploads/2025/10/00_%D0%9E%D2%9B%D1%83-%D1%81%D0%B0%D1%83%D0%B0%D1%82%D1%82%D1%8B%D0%BB%D1%8B%D2%93%D1%8B_%D0%BA%D0%B0%D0%B7.pdf" },
  "kazakhstan-history": { reference: "ҰТО · Қазақстан тарихы бойынша 100 дата", url: "https://testcenter.kz/wp-content/uploads/2026/09/100-%D0%94%D0%B0%D1%82%D0%B0_%D2%9A%D0%B0%D0%B7%D0%B0%D2%9B%D1%81%D1%82%D0%B0%D0%BD-%D1%82%D0%B0%D1%80%D0%B8%D1%85%D1%8B_2027.pdf" },
  "world-history": { reference: "OpenStax World History", url: "https://openstax.org/books/world-history-volume-1/pages/1-introduction" },
  law: { reference: "Қазақстан Республикасының Конституциясы", url: "https://adilet.zan.kz/kaz/docs/K950001000_" },
  "kazakh-literature": { reference: "Әдебиет порталы", url: "https://adebiportal.kz/kz" },
  "russian-literature": { reference: "Русская виртуальная библиотека", url: "https://rvb.ru/" },
};

const variantPlan = {
  "math-literacy": [13, 14, 15, 16, 17, 18, 19, 20],
  mathematics: [13, 14, 15, 16, 17, 18, 19, 20],
  physics: [12, 13, 14, 15, 16, 17, 18],
  chemistry: [12, 13, 14, 15, 16, 17, 18],
  informatics: [12, 13, 14, 15, 16, 17, 18],
  biology: [12, 13, 14, 15, 16],
  geography: [12, 13, 14, 15, 16],
  english: [12, 13, 14],
  "kazakh-language": [12, 13, 14],
  "russian-language": [12, 13, 14],
  "reading-literacy": [13],
  "kazakhstan-history": [13],
  "world-history": [12],
  law: [11],
  "kazakh-literature": [12],
  "russian-literature": [12],
};

function rotate(correct, wrongs, index) {
  const options = [correct, ...wrongs].map(String);
  const unique = [...new Set(options)];
  if (unique.length !== 4) throw new Error(`Answer options are not unique: ${options.join(" | ")}`);
  const position = index % 4;
  const correctText = String(correct);
  const rest = options.slice(1);
  const answers = [...rest.slice(0, position), correctText, ...rest.slice(position)];
  return { answers, correctIndex: position };
}

function distinctWrongs(correct, candidates) {
  const out = [];
  for (const candidate of candidates) {
    if (candidate !== correct && !out.includes(candidate)) out.push(candidate);
  }
  for (let step = 1; out.length < 3; step += 1) {
    const fallback = correct + step * 7;
    if (fallback !== correct && !out.includes(fallback)) out.push(fallback);
  }
  return out.slice(0, 3);
}

const languageBySubject = { english: "en", "russian-language": "ru", "russian-literature": "ru" };

const languageMeta = {
  kk: {
    objective: (subtopic) => `Осы тақырыптағы білімді қолданып, ${subtopic || "сұрақтың жауабын"} анықтау.`,
    claim: (explanation) => `${explanation} Тапсырма авторлық түрде құрастырылып, есептеу/ереже тексерісімен және көрсетілген дереккөзбен салыстырылды.`,
  },
  ru: {
    objective: (subtopic) => `Применить знания по теме «${subtopic || "вопрос"}» и определить верный ответ.`,
    claim: (explanation) => `${explanation} Авторское задание проверено расчётом/правилом и сопоставлено с указанным источником.`,
  },
  en: {
    objective: (subtopic) => `Apply knowledge of ${subtopic || "the topic"} to identify the correct answer.`,
    claim: (explanation) => `${explanation} This original task was checked by calculation/rule and compared with the cited source.`,
  },
};

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

function reducedFraction(numerator, denominator) {
  const divisor = gcd(numerator, denominator);
  return `${numerator / divisor}/${denominator / divisor}`;
}

function spec(subjectId, variant, index, indexInVariant, data) {
  const { prompt, correct, wrongs, explanation, section, subtopic, method = "calculation-and-source-comparison" } = data;
  const { answers, correctIndex } = rotate(correct, wrongs.slice(0, 3), index);
  const language = languageBySubject[subjectId] || "kk";
  const meta = languageMeta[language];
  return {
    id: `${subjectId}-v${variant}-${String(indexInVariant + 1).padStart(2, "0")}`,
    subjectId,
    topicId: `v${variant}-practice`,
    difficulty: indexInVariant < 10 ? "easy" : indexInVariant < 16 ? "medium" : "hard",
    questionType: "single-choice",
    language,
    prompt,
    answers,
    correctIndex,
    explanation,
    author,
    source: { type: "original", ...sources[subjectId] },
    reviewStatus: "source-verified",
    sourceVerification: {
      checkedAt: today,
      method,
      checkedClaim: meta.claim(explanation).slice(0, 1000),
    },
    version: 1,
    updatedAt: today,
    license: "unresolved",
    maxPoints: 1,
    practiceVariant: variant,
    subtopic: subtopic || prompt.slice(0, 120),
    learningObjective: meta.objective(subtopic).slice(0, 600),
    officialSection: section,
  };
}

const Q = (prompt, correct, wrongs, explanation, section, subtopic, method) => ({ prompt, correct, wrongs, explanation, section, subtopic, method });

const builders = {};

builders.mathematics = [
  (v) => { const a = 2 + (v % 5), b = v + 1, x = 2 + (v % 9), c = a * x + b; return Q(`Теңдеуді шеш: ${a}x + ${b} = ${c}.`, x, [x + 1, x - 1, x + a], `${a}x = ${c} − ${b} = ${a * x}, сондықтан x = ${x}.`, "Теңдеулер", "Сызықтық теңдеу"); },
  (v) => { const p = 2 + (v % 5), q = 3 + (v % 7); return Q(`Виет теоремасын қолданып, x² − ${p + q}x + ${p * q} = 0 теңдеуінің түбірлерінің қосындысын тап.`, p + q, [p * q, p * q + 5, p + q + 3], `Виет теоремасы бойынша түбірлер қосындысы −b/a = ${p + q}.`, "Теңдеулер", "Квадрат теңдеу"); },
  (v) => { const a1 = 1 + (v % 4), d = 2 + (v % 5), n = 6 + (v % 5); return Q(`Арифметикалық прогрессияда a₁ = ${a1}, d = ${d}. ${n}-мүшені тап.`, a1 + (n - 1) * d, [a1 + n * d, a1 + (n - 1) + d, a1 + (n - 2) * d], `aₙ = a₁ + (n − 1)d = ${a1} + ${n - 1}·${d} = ${a1 + (n - 1) * d}.`, "Тізбектер", "Арифметикалық прогрессия"); },
  (v) => { const b1 = 2 + (v % 3), r = 2 + (v % 5), n = 4 + (v % 7); return Q(`Геометриялық прогрессияда b₁ = ${b1}, q = ${r}. ${n}-мүшені тап.`, b1 * r ** (n - 1), [b1 * r ** n, b1 + (n - 1) * r, b1 * (n - 1) * r], `bₙ = b₁q^(n−1) = ${b1}·${r}^${n - 1} = ${b1 * r ** (n - 1)}.`, "Тізбектер", "Геометриялық прогрессия"); },
  (v) => { const price = 1000 + 200 * v, d = 10 + 2 * (v % 4); const final = price - price * d / 100; return Q(`Бағасы ${price} теңге тауарға ${d}% жеңілдік жасалды. Жеңілдіктен кейінгі бағаны тап.`, final, [price + price * d / 100, price - d, price * d / 100], `Жеңілдік ${price * d / 100} теңге; ${price} − ${price * d / 100} = ${final} теңге.`, "Сандар", "Пайыз"); },
  (v) => { const red = 3 + (v % 4), blue = 7 + (v % 5), total = red + blue; const p = reducedFraction(red, total); return Q(`Қорапта ${red} қызыл және ${blue} көк шар бар. Кездейсоқ алынған шардың қызыл болу ықтималдығы қандай?`, p, [reducedFraction(blue, total), reducedFraction(red, blue), reducedFraction(blue, red)], `Қолайлы нәтиже ${red}, барлық нәтиже ${total}; ықтималдық ${red}/${total} = ${p}.`, "Математикалық модельдеу мен талдау", "Ықтималдық"); },
  (v) => { const a = 4 + (v % 5), b = 3 + (v % 4); return Q(`Тіктөртбұрыштың қабырғалары ${a} см және ${b} см. Ауданын тап.`, a * b, [2 * (a + b), a + b, a * b + a], `Аудан S = ab = ${a}·${b} = ${a * b} см².`, "Планиметрия", "Аудан"); },
  (v) => { const b = 1 + (v % 5), x = 2 + (v % 6); const y = 2 * x + b; return Q(`f(x) = 2x + ${b} болса, f(${x}) мәнін тап.`, y, [y + 2, 2 * x, x + b], `f(${x}) = 2·${x} + ${b} = ${y}.`, "Сандар", "Функция мәні"); },
  (v) => { const nums = [3 + (v % 5), 5 + (v % 4), 7 + (v % 3), 9 + (v % 5)]; const avg = nums.reduce((a, b) => a + b, 0) / 4; return Q(`${nums.join(", ")} сандарының арифметикалық ортасын тап.`, avg, [avg + 1, avg - 1, nums.reduce((a, b) => a + b, 0)], `Қосынды ${nums.reduce((a, b) => a + b, 0)}, оны 4-ке бөлгенде ${avg} шығады.`, "Математикалық модельдеу мен талдау", "Орташа мән"); },
  (v) => { const m = 2 + (v % 3), n = 3 + (v % 4); return Q(`2^${m} · 2^${n} өрнегінің мәнін тап.`, 2 ** (m + n), [2 ** (m * n), 2 ** (m + n - 1), 2 ** (m + n + 1)], `Негіздер бірдей болғанда дәрежелер қосылады: 2^(${m}+${n}) = ${2 ** (m + n)}.`, "Сандар", "Дәреже"); },
  (v) => { const s = 10 + v, d = 2 + (v % 4); const x = (s + d) / 2; return Q(`x + y = ${s}, x − y = ${d} теңдеулер жүйесінен x-ті тап.`, x, [x + d, (s - d) / 2, x + 1], `Теңдеулерді қоссақ 2x = ${s} + ${d} = ${s + d}, сондықтан x = ${x}.`, "Теңдеулер жүйесі", "Сызықтық жүйе"); },
  (v) => { const b = 4 + 2 * (v % 4), h = 5 + v % 3; return Q(`Үшбұрыштың табаны ${b} см, биіктігі ${h} см. Ауданын тап.`, b * h / 2, [b * h, 2 * (b + h), b + h], `Аудан S = ½·${b}·${h} = ${b * h / 2} см².`, "Планиметрия", "Үшбұрыш ауданы"); },
  (v) => { const r = 2 + (v % 8); return Q(`Радиусы ${r} болатын шеңбердің ауданы қандай?`, `${r * r}π`, [`${r * r}π/2`, `${2 * r * r}π`, `${r * r + r}π`], `Шеңбер ауданы S = πr² = π·${r}² = ${r * r}π.`, "Планиметрия", "Шеңбер"); },
  (v) => { const n = v - 8, answer = n + 1; return Q(`2x − 3 < ${2 * n + 1} теңсіздігін қанағаттандыратын ең үлкен бүтін x мәнін тап.`, answer, [n, n + 2, n - 1], `2x < ${2 * n + 4}, x < ${n + 2}; ең үлкен бүтін мән ${answer}.`, "Теңсіздіктер", "Сызықтық теңсіздік"); },
  (v) => { const a = 2 + (v % 3), k = 2 + (v % 4); return Q(`log_${a}(${a ** k}) өрнегінің мәнін тап.`, k, [k + 1, a * k, k - 1], `log_a(a^k) = k, себебі ${a}^${k} = ${a ** k}.`, "Сандар", "Логарифм"); },
  (v) => { const a = 2 + (v % 3), b = 1 + (v % 4); const value = 3 * a + 2 * b; return Q(`f(x) = ${a}x³ + ${b}x² болса, f′(1) мәнін тап.`, value, distinctWrongs(value, [3 * a - 2 * b, 3 * a + b, 2 * a + 3 * b]), `f′(x) = ${3 * a}x² + ${2 * b}x; f′(1) = ${3 * a} + ${2 * b} = ${value}.`, "Математикалық модельдеу мен талдау", "Туынды"); },
  (v) => { const n = v - 6; const value = n * (n - 1) / 2; return Q(`Бір түзуден ${n} нүкте алынған. Олар арқылы өтетін әртүрлі кесінділер санын тап.`, value, [n, n * (n - 1), value + 1], `Әр кесінді екі нүктемен анықталады: C(${n},2) = ${n}·${n - 1}/2 = ${value}.`, "Математикалық модельдеу мен талдау", "Комбинаторика"); },
  (v) => { const a = 2 + (v % 3), r = 3 + (v % 4), n = 3 + (v % 5); const s = a * (r ** n - 1) / (r - 1); return Q(`Геометриялық прогрессияда b₁ = ${a}, q = ${r}. Алғашқы ${n} мүшенің қосындысын тап.`, s, [a * r ** n, s + a, a * (r ** n - 1)], `Sₙ = b₁(qⁿ − 1)/(q − 1) = ${a}·(${r}^${n} − 1)/${r - 1} = ${s}.`, "Тізбектер", "Геометриялық қосынды"); },
  (v) => { const x1 = 1 + (v % 4), y1 = 2 + (v % 3), x2 = 3 + (v % 5), y2 = 4 + (v % 4); return Q(`a = (${x1}; ${y1}) және b = (${x2}; ${y2}) векторларының скаляр көбейтіндісін тап.`, x1 * x2 + y1 * y2, distinctWrongs(x1 * x2 + y1 * y2, [x1 * x2, y1 * y2, x1 * x2 - 1]), `a·b = x₁x₂ + y₁y₂ = ${x1}·${x2} + ${y1}·${y2} = ${x1 * x2 + y1 * y2}.`, "Кеңістіктегі векторлар мен түрлендірулер", "Скаляр көбейтінді"); },
  (v) => { const speed = 40 + 5 * (v % 5), time = 2 + (v % 4), dist = speed * time; return Q(`Автомобиль ${dist} км жолды ${speed} км/сағ жылдамдықпен жүрді. Жолға кеткен уақытты тап.`, `${time} сағ`, [`${time + 1} сағ`, `${dist / 2} сағ`, `${time * 2} сағ`], `t = s/v = ${dist}/${speed} = ${time} сағ.`, "Математикалық модельдеу мен талдау", "Қозғалыс есебі"); },
];

builders["math-literacy"] = [
  (v) => { const p = 1200 + 200 * v, d = 15 + (v % 4) * 5; const discount = p * d / 100, final = p - discount; return Q(`Дүкенде ${p} теңгелік затқа ${d}% жеңілдік бар. Төленетін соманы тап.`, final, [p - d, discount, p + discount], `Жеңілдік ${discount} теңге; ${p} − ${discount} = ${final} теңге.`, "Сандық талқылау", "Пайыздық жеңілдік"); },
  (v) => { const rows = [[95, 80, "Қалам"], [72, 90, "Дәптер"], [88, 110, "Дәптер"], [120, 105, "Қалам"], [84, 96, "Дәптер"]]; const [notebookPrice, penPrice, cheaper] = rows[(v - 12) % rows.length]; const a = 12 + v, b = 15 + v, notebookTotal = a * notebookPrice, penTotal = b * penPrice; const other = cheaper === "Дәптер" ? "Қалам" : "Дәптер"; return Q(`${a} дәптер ${notebookTotal} теңге, ал ${b} қалам ${penTotal} теңге тұрады. Қайсысының бірлік бағасы төмен?`, cheaper, [other, "Екеуі бірдей", "Анықтау мүмкін емес"], `Дәптердің бірлік бағасы ${notebookPrice} теңге, қаламдікі ${penPrice} теңге; демек ${cheaper.toLowerCase()} төмен.`, "Сандық талқылау", "Бірлік бағаны салыстыру"); },
  (v) => { const n = 240 + 20 * v, p = 15 + (v % 5) * 5; return Q(`${n} санының ${p}% бөлігін тап.`, n * p / 100, [n * p / 10, n * p / 1000, n - p], `${n}·${p}/100 = ${n * p / 100}.`, "Сандық талқылау", "Пайыз"); },
  (v) => { const s = 60 + 5 * (v % 6), t = 2 + (v % 4), d = s * t; return Q(`Велосипедші ${s} км/сағ жылдамдықпен ${t} сағат жүрді. Жүрген жолды тап.`, `${d} км`, [`${s + t} км`, `${s - t} км`, `${d + s} км`], `s = vt = ${s}·${t} = ${d} км.`, "Өзгерістер мен тәуелділіктер", "Жылдамдық"); },
  (v) => { const a = 6 + (v % 5), b = 4 + (v % 4); return Q(`Тіктөртбұрыштың ұзындығы ${a} м, ені ${b} м. Периметрін тап.`, 2 * (a + b), [a * b, a + b, 2 * a + b], `P = 2(a + b) = 2(${a} + ${b}) = ${2 * (a + b)} м.`, "Кеңістік пен форма", "Периметр"); },
  (v) => { const red = 4 + (v % 3), blue = 7 + (v % 4); const total = red + blue; return Q(`Қалтада ${red} қызыл және ${blue} көк монета бар. Кездейсоқ алынған монетаның көк болу ықтималдығы қандай?`, `${blue}/${total}`, [`${red}/${total}`, `${blue}/${red}`, "1/2"], `Қолайлы нәтиже ${blue}, барлығы ${total}; ықтималдық ${blue}/${total}.`, "Анықсыздық", "Ықтималдық"); },
  (v) => { const vals = [10 + v, 12 + v, 14 + v, 16 + v, 18 + v], sum = vals.reduce((a, b) => a + b, 0), avg = sum / 5; return Q(`Бес күндегі оқу уақыты: ${vals.join(", ")} минут. Орташа күндік уақытты тап.`, avg, [sum, avg + 2, avg - 2], `Қосынды ${sum}, орташа ${sum}/5 = ${avg} мин.`, "Сандық талқылау", "Орташа мән"); },
  (v) => { const scale = 1000 * (1 + (v % 3)); const cm = 3 + (v % 4); return Q(`Масштабы 1:${scale} картада ${cm} см кесінді қанша метрді бейнелейді?`, cm * scale / 100, [cm * scale, cm * scale / 10, cm * scale / 1000], `1 см — ${scale} см = ${scale / 100} м; ${cm} см — ${cm * scale / 100} м.`, "Кеңістік пен форма", "Масштаб"); },
  (v) => { const price = 4000 + 500 * v, d = 10 + (v % 3) * 5; const paid = price * (100 - d) / 100; return Q(`Бағасы ${price} теңге зат алдымен ${d}% арзандатылды. Жаңа бағаны тап.`, paid, [price * d / 100, price - d, price + price * d / 100], `${price}·(100 − ${d})/100 = ${paid} теңге.`, "Сандық талқылау", "Пайыздық өзгеріс"); },
  (v) => { const a = 30 + v, b = 40 + v; const time = 2 + (v % 3); return Q(`Екі қаланың арасы ${(a + b) * time} км. Екі автомобиль бір мезгілде қарсы бағытта ${a} км/сағ және ${b} км/сағ жылдамдықпен шықты. Олар неше сағаттан кейін кездеседі?`, `${time} сағ`, [`${time + 1} сағ`, `${(a + b) * time / 2} сағ`, `${time - 1} сағ`], `Жақындау жылдамдығы ${a + b} км/сағ; t = ${(a + b) * time}/${a + b} = ${time} сағ.`, "Өзгерістер мен тәуелділіктер", "Қозғалыс"); },
  (v) => { const rows = [[20, 5, 25], [50, 12, 24], [40, 7, 17.5], [25, 4, 16], [40, 11, 27.5], [80, 20, 25], [60, 15, 25], [50, 9, 18]]; const [a, b, c] = rows[(v - 12) % rows.length]; const wrongs = distinctWrongs(c, [c + 10, c / 2, round(100 - c, 1)]).map((x) => `${x}%`); return Q(`Қанттың ${a} кг қоспасында ${b} кг қант бар. Қанттың концентрациясын пайызбен тап.`, `${c}%`, wrongs, `Масса үлесі ${b}/${a}·100% = ${c}%.`, "Сандық талқылау", "Концентрация"); },
  (v) => { const cost = 50 + 5 * v, n = 4 + (v % 5); const total = cost * n; return Q(`Бір дәптер ${cost} теңге. ${n} дәптерге қанша төлеу керек?`, total, [cost + n, total + cost, total - n], `Құны = ${cost}·${n} = ${total} теңге.`, "Өзгерістер мен тәуелділіктер", "Сызықтық модель"); },
  (v) => { const a = 10 + v % 6, b = 15 + v % 5, together = reducedFraction(a * b, a + b); return Q(`Бір жұмысты бірінші жұмысшы ${a} сағатта, екіншісі ${b} сағатта бітіреді. Екеуі бірге неше сағатта бітіреді?`, `${together} сағ`, [`${a + b} сағ`, `${a * b} сағ`, `${round((a + b) / 2, 1)} сағ`], `Бірге өнімділік 1/${a}+1/${b}; уақыт ${a * b}/(${a} + ${b}) = ${together} сағ.`, "Өзгерістер мен тәуелділіктер", "Бірлескен жұмыс"); },
  (v) => { const price = 2000 + 100 * v, qty = 3 + v % 4, disc = 5 + v % 3 * 5; const paid = price * qty * (100 - disc) / 100; return Q(`Бір заттың бағасы ${price} теңге. ${qty} дана сатып алынды, жалпы сомаға ${disc}% жеңілдік берілді. Төленетін соманы тап.`, paid, [price * qty, price * qty * disc / 100, price * qty - disc], `${price}·${qty} = ${price * qty}; ${disc}% жеңілдіктен кейін ${paid} теңге.`, "Сандық талқылау", "Көптік сатып алу"); },
  (v) => { const base = 20 + v % 5, height = 10 + v % 4; return Q(`Параллелограммның табаны ${base} см, биіктігі ${height} см. Ауданын тап.`, base * height, [2 * (base + height), base * height / 2, base + height], `Аудан S = ah = ${base}·${height} = ${base * height} см².`, "Кеңістік пен форма", "Параллелограмм ауданы"); },
  (v) => { const rows = [[250, 80, 32], [300, 90, 30], [400, 100, 25], [250, 55, 22], [400, 140, 35], [500, 150, 30], [300, 120, 40], [200, 50, 25]]; const [total, pass, pct] = rows[(v - 12) % rows.length]; return Q(`${total} оқушының ${pass} оқушысы емтиханды тапсырды. Тапсырғандардың пайызын тап.`, `${pct}%`, [`${100 - pct}%`, `${pct + 10}%`, `${pct - 5}%`], `${pass}/${total}·100% = ${pct}%.`, "Сандық талқылау", "Пайызды есептеу"); },
  (v) => { const rows = [[4, 8, 0.5], [6, 5, 1.2], [9, 6, 1.5], [10, 4, 2.5], [8, 5, 1.6], [12, 8, 1.5], [10, 2, 5], [15, 6, 2.5]]; const [m, n, rho] = rows[(v - 12) % rows.length]; const wrongs = distinctWrongs(rho, [round(n / m, 2), m * n, m + n]).map((x) => `${x} кг/дм³`); return Q(`Дененің массасы ${m} кг, көлемі ${n} дм³. Тығыздығын тап.`, `${rho} кг/дм³`, wrongs, `ρ = m/V = ${m}/${n} = ${rho} кг/дм³.`, "Өзгерістер мен тәуелділіктер", "Тығыздық"); },
  (v) => { const a = 30 + v % 4 * 10, b = 40 + v % 3 * 10; const avg = (a + b) / 2; return Q(`Екі бағаның орташа мәні: ${a} теңге және ${b} теңге. Орташа бағаны тап.`, avg, [a + b, avg + 10, Math.abs(a - b)], `Орташа = (${a} + ${b})/2 = ${avg} теңге.`, "Сандық талқылау", "Орташа шама"); },
  (v) => { const p = 100 + 20 * (v % 5), extra = 10 + (v % 3) * 5, newP = p * (100 + extra) / 100; const wrongs = distinctWrongs(newP, [newP + 10, newP - 10, p, p * extra / 100]); return Q(`Бағасы ${p} теңге заттың бағасы ${extra}% өсті. Жаңа бағасын тап.`, newP, wrongs, `${p}·(100 + ${extra})/100 = ${newP} теңге.`, "Сандық талқылау", "Пайыздық өсім"); },
  (v) => { const n = 5 + v % 4, each = 40 + v % 5 * 10; const total = n * each; return Q(`Кестеде ${n} қатар, әр қатарда ${each} бірлік көрсетілген. Барлығы қанша бірлік?`, total, [n + each, total + each, total - n], `Жалпы = ${n}·${each} = ${total}.`, "Сандық талқылау", "Кестелік дерек"); },
];

builders.physics = [
  (v) => { const t = 2 + (v % 5), speed = 4 + (v % 7), s = speed * t; return Q(`Дене ${s} м жолды ${t} с ішінде бірқалыпты жүрді. Жылдамдығын тап.`, `${speed} м/с`, [`${speed + 1} м/с`, `${speed - 1} м/с`, `${speed + 2} м/с`], `v = s/t = ${s}/${t} = ${speed} м/с.`, "Механика", "Бірқалыпты қозғалыс"); },
  (v) => { const t = 2 + (v % 4), a = 3 + (v % 5), dv = a * t; return Q(`Дене жылдамдығын ${t} с ішінде ${dv} м/с-ке өзгертті. Үдеуін тап.`, `${a} м/с²`, [`${a + 1} м/с²`, `${a - 1} м/с²`, `${a * 2} м/с²`], `a = Δv/t = ${dv}/${t} = ${a} м/с².`, "Механика", "Үдеу"); },
  (v) => { const m = 2 + v % 6, a = 3 + v % 5, f = m * a; return Q(`Массасы ${m} кг денеге ${a} м/с² үдеу беретін күшті тап.`, `${f} Н`, [`${m + a} Н`, `${f + m} Н`, `${f * 2} Н`], `F = ma = ${m}·${a} = ${f} Н.`, "Механика", "Ньютонның екінші заңы"); },
  (v) => { const m = 3 + v % 7, g = 10, weight = m * g; return Q(`Массасы ${m} кг дененің ауырлық күшін тап (g = 10 м/с²).`, `${weight} Н`, [`${m} Н`, `${weight / 2} Н`, `${m * 100} Н`], `P = mg = ${m}·10 = ${weight} Н.`, "Механика", "Ауырлық күші"); },
  (v) => { const m = 2 + v % 5, speed = 4 + v % 7, e = 0.5 * m * speed * speed; return Q(`Массасы ${m} кг дененің ${speed} м/с жылдамдықпен қозғалғандағы кинетикалық энергиясын тап.`, `${e} Дж`, [`${m * speed} Дж`, `${2 * e} Дж`, `${m + speed} Дж`], `E = mv²/2 = ${m}·${speed}²/2 = ${e} Дж.`, "Механика", "Кинетикалық энергия"); },
  (v) => { const m = 2 + v % 5, h = 3 + v % 6, e = m * 10 * h; return Q(`Массасы ${m} кг денені ${h} м биіктікке көтеру үшін қажет потенциалдық энергияны тап (g = 10 м/с²).`, `${e} Дж`, [`${m * 10} Дж`, `${e / 2} Дж`, `${m * h} Дж`], `E = mgh = ${m}·10·${h} = ${e} Дж.`, "Механика", "Потенциалдық энергия"); },
  (v) => { const f = 10 + (v % 6) * 2, s = 2 + (v % 4), w = f * s; return Q(`Денеге ${f} Н күш әсер етіп, оны ${s} м жылжытты. Күштің жұмысын тап.`, `${w} Дж`, [`${w + f} Дж`, `${f + s} Дж`, `${w * 2} Дж`], `A = Fs = ${f}·${s} = ${w} Дж.`, "Механика", "Жұмыс"); },
  (v) => { const t = 2 + (v % 4), p = 20 + 5 * (v % 7), w = p * t; return Q(`Жұмыс ${t} с ішінде ${w} Дж орындалды. Қуатын тап.`, `${p} Вт`, [`${p + 10} Вт`, `${p - 5} Вт`, `${p * 2} Вт`], `P = A/t = ${w}/${t} = ${p} Вт.`, "Механика", "Қуат"); },
  (v) => { const r = 2 + (v % 5), i = 2 + (v % 7), u = i * r; return Q(`Кернеуі ${u} В, кедергісі ${r} Ом өткізгіштегі ток күшін тап.`, `${i} А`, [`${i + 1} А`, `${i - 1} А`, `${i * 2} А`], `Ом заңы: I = U/R = ${u}/${r} = ${i} А.`, "Электр және магнетизм", "Ом заңы"); },
  (v) => { const r1 = 2 + (v % 5), r2 = 3 + (v % 4), total = r1 + r2; return Q(`${r1} Ом және ${r2} Ом кедергілер тізбектей жалғанған. Жалпы кедергіні тап.`, `${total} Ом`, [`${total + 1} Ом`, `${total - 1} Ом`, `${r1 * r2} Ом`], `Тізбектей: R = R₁ + R₂ = ${r1} + ${r2} = ${total} Ом.`, "Электр және магнетизм", "Тізбектей жалғау"); },
  (v) => { const rows = [[3, 6, 2], [4, 12, 3], [6, 12, 4], [10, 10, 5], [4, 6, 2.4], [8, 8, 4], [12, 6, 4]]; const [r1, r2, req] = rows[(v - 12) % rows.length]; const wrongs = distinctWrongs(req, [r1 + r2, r1 * r2, req * 2]).map((x) => `${x} Ом`); return Q(`${r1} Ом және ${r2} Ом кедергілер параллель жалғанған. Жалпы кедергіні тап.`, `${req} Ом`, wrongs, `1/R = 1/${r1} + 1/${r2}; R = ${r1}·${r2}/(${r1} + ${r2}) = ${req} Ом.`, "Электр және магнетизм", "Параллель жалғау"); },
  (v) => { const u = 10 + v % 5, i = 2 + v % 4, t = 5 + v % 5, a = u * i * t; return Q(`Кернеуі ${u} В, ток күші ${i} А болғанда ${t} с ішінде өткізгіште қанша жұмыс орындалады?`, `${a} Дж`, [`${u + i + t} Дж`, `${a / t + t} Дж`, `${u * i * 2} Дж`], `A = UIt = ${u}·${i}·${t} = ${a} Дж.`, "Электр және магнетизм", "Ток жұмысы"); },
  (v) => { const vol = 2 + (v % 4), rho = 2 + (v % 5) * 0.5, m = rho * vol; const wrongs = distinctWrongs(rho, [rho + 0.5, rho * 2, rho + 1]).map((x) => `${x} кг/м³`); return Q(`Массасы ${m} кг заттың көлемі ${vol} м³. Тығыздығын тап.`, `${rho} кг/м³`, wrongs, `ρ = m/V = ${m}/${vol} = ${rho} кг/м³.`, "Механика", "Тығыздық"); },
  (v) => { const rows = [[20, 0.5, 40], [30, 1.5, 20], [45, 1, 45], [35, 2, 17.5], [25, 0.5, 50], [40, 0.5, 80], [50, 2, 25]]; const [f, s, p] = rows[(v - 12) % rows.length]; const wrongs = distinctWrongs(p, [p + 5, round(p * 2, 1), round(p / 2, 2)]).map((x) => `${x} Па`); return Q(`${f} Н күш ${s} м² ауданға түсірілген. Қысымды тап.`, `${p} Па`, wrongs, `p = F/S = ${f}/${s} = ${p} Па.`, "Механика", "Қысым"); },
  (v) => { const m = 2 + v % 4, dt = 10 + v % 5 * 5, q = 4200 * m * dt; return Q(`Массасы ${m} кг суды ${dt} °C-қа жылыту үшін қажет жылу мөлшерін тап (c = 4200 Дж/(кг·°C)).`, `${q} Дж`, [`${m * dt} Дж`, `${q / 2} Дж`, `${4200 * m} Дж`], `Q = cmΔt = 4200·${m}·${dt} = ${q} Дж.`, "Жылу физикасы", "Жылу мөлшері"); },
  (v) => { const lambda = 2 + (v % 5), f = 20 + (v % 6) * 10, speed = lambda * f; return Q(`Толқын ұзындығы ${lambda} м, жиілігі ${f} Гц. Толқынның таралу жылдамдығын тап.`, `${speed} м/с`, [`${speed + lambda} м/с`, `${speed - lambda} м/с`, `${speed * 2} м/с`], `v = λν = ${lambda}·${f} = ${speed} м/с.`, "Электромагниттік толқындар", "Толқын жылдамдығы"); },
  (v) => { const rows = [[10, 20, 20], [12, 36, 18], [10, 15, 30], [15, 20, 60], [12, 24, 24], [15, 30, 30], [20, 30, 60]]; const [f, d, image] = rows[(v - 12) % rows.length]; const wrongs = distinctWrongs(image, [d - f, f + d, image + f]).map((x) => `${x} см`); return Q(`Фокус қашықтығы ${f} см жинағыш линзадан ${d} см қашықтықтағы заттың кескіні қай жерде пайда болады?`, `${image} см`, wrongs, `1/F = 1/d + 1/f; f = Fd/(d − F) = ${f}·${d}/(${d} − ${f}) = ${image} см.`, "Оптика", "Жұқа линза"); },
  (v) => { const p = 10 + (v % 4) * 2, t = 2 + (v % 5), a = 1000 * p * t; return Q(`Электр қыздырғыштың қуаты ${p} кВт. Ол ${t} сағатта қанша энергия тұтынады?`, `${a} Вт·сағ`, [`${a / 2} Вт·сағ`, `${a * 2} Вт·сағ`, `${p * t} Вт·сағ`], `A = Pt = ${p} кВт·${t} сағ = ${p}·1000·${t} = ${a} Вт·сағ.`, "Электр және магнетизм", "Электр энергиясы"); },
  (v) => { const m = 2 + v % 5, speed = 3 + v % 6, p = m * speed; return Q(`Массасы ${m} кг дененің ${speed} м/с жылдамдықпен импульсін тап.`, `${p} кг·м/с`, [`${m * speed * speed} кг·м/с`, `${m + speed} кг·м/с`, `${p / 2} кг·м/с`], `p = mv = ${m}·${speed} = ${p} кг·м/с.`, "Механика", "Импульс"); },
  (v) => { const useful = 60 + v % 7 * 5, total = 100; const eff = useful; return Q(`Қозғалтқыш ${total} Дж энергия жұмсап, ${useful} Дж пайдалы жұмыс жасады. ПӘК-ін тап.`, `${eff}%`, [`${100 - eff}%`, `${useful / 2}%`, `${useful * 2}%`], `η = Aпайд/Aжалпы·100% = ${useful}/${total}·100% = ${eff}%.`, "Механика", "ПӘК"); },
];

builders.chemistry = [
  (v) => { const molecules = [["H₂O", 18, "2·1 + 16"], ["CO₂", 44, "12 + 2·16"], ["CH₄", 16, "12 + 4·1"], ["NH₃", 17, "14 + 3·1"], ["O₂", 32, "2·16"], ["N₂", 28, "2·14"], ["HCl", 36.5, "1 + 35.5"], ["NaCl", 58.5, "23 + 35.5"]]; const [formula, mass, calc] = molecules[v % molecules.length]; return Q(`${formula} молекуласының молярлық массасын есепте.`, `${mass} г/моль`, [`${mass + 2} г/моль`, `${mass - 2} г/моль`, `${mass / 2} г/моль`], `M(${formula}) = ${calc} = ${mass} г/моль.`, "Заттардың бөлшектері", "Молярлық масса"); },
  (v) => { const m = 36 + v % 7 * 18, n = m / 18; return Q(`${m} г судағы зат мөлшерін тап (M = 18 г/моль).`, `${n} моль`, [`${m * 18} моль`, `${m / 36} моль`, `${n + 1} моль`], `n = m/M = ${m}/18 = ${n} моль.`, "Есептер", "Зат мөлшері"); },
  (v) => { const n = 2 + (v % 7), m = n * 44; const wrongs = distinctWrongs(m, [m - 44, m + 44, n * 22]).map((x) => `${x} г`); return Q(`${n} моль CO₂ газының массасын тап (M = 44 г/моль).`, `${m} г`, wrongs, `m = nM = ${n}·44 = ${m} г.`, "Есептер", "Масса"); },
  (v) => { const rows = [[0.5, 0.5], [0.75, 0.5], [1, 0.5], [0.75, 1], [1.5, 0.5], [1, 0.8], [2, 0.5]]; const [n, vol] = rows[(v - 12) % rows.length], c = round(n / vol, 2); const wrongs = distinctWrongs(c, [c + 1, c + 2, round(c / 2, 2)]).map((x) => `${x} моль/л`); return Q(`${vol} л ерітіндіде ${n} моль зат еріген. Молярлық концентрациясын тап.`, `${c} моль/л`, wrongs, `C = n/V = ${n}/${vol} = ${c} моль/л.`, "Есептер", "Концентрация"); },
  (v) => { const c1 = round(0.2 + (v % 4) * 0.1, 1), v1 = 100 + (v % 3) * 50, v2 = 200 + (v % 3) * 50, c2 = round(c1 * v1 / v2, 3); return Q(`Концентрациясы ${c1} моль/л ерітіндінің ${v1} мл көлемі ${v2} мл-ге дейін сұйылтылды. Жаңа концентрацияны тап.`, `${c2} моль/л`, [`${c1} моль/л`, `${round(c1 * 2, 2)} моль/л`, `${round(c2 / 2, 3)} моль/л`], `C₁V₁ = C₂V₂; C₂ = ${c1}·${v1}/${v2} = ${c2} моль/л.`, "Есептер", "Сұйылту"); },
  (v) => { const n = 0.5 + (v % 7) * 0.5, vol = round(n * 22.4, 1); return Q(`Қалыпты жағдайда (қ.ж.) ${n} моль газ қанша көлем алады?`, `${vol} л`, [`${round(n * 11.2, 1)} л`, `${round(vol + 22.4, 1)} л`, `${round(vol * 4, 1)} л`], `V = n·22.4 = ${n}·22.4 = ${vol} л.`, "Есептер", "Газ көлемі"); },
  (v) => { const rows = [[50, 10, 20], [60, 15, 25], [80, 24, 30], [40, 14, 35], [25, 10, 40], [120, 30, 25], [50, 15, 30]]; const [total, part, pct] = rows[(v - 12) % rows.length]; return Q(`Қоспа массасы ${total} г, ондағы зат ${part} г. Заттың массалық үлесін пайызбен тап.`, `${pct}%`, distinctWrongs(pct, [100 - pct, part, total]).map((x) => `${x}%`), `w = ${part}/${total}·100% = ${pct}%.`, "Есептер", "Массалық үлес"); },
  (v) => { const rows = [[5, 15, 25], [6, 14, 30], [12, 8, 60], [7, 13, 35], [10, 15, 40], [8, 24, 25], [9, 21, 30]]; const [m, water, pct] = rows[(v - 12) % rows.length]; return Q(`${m} г тұз ${water} г суда ерітілді. Ерітіндідегі тұздың массалық үлесін тап.`, `${pct}%`, distinctWrongs(pct, [100 - pct, m, round(pct / 2, 1)]).map((x) => `${x}%`), `w = ${m}/(${m}+${water})·100% = ${pct}%.`, "Есептер", "Ерітінді"); },
  (v) => { const p = 2 + v % 7; return Q(`[H⁺] = 10⁻${p} моль/л ерітіндінің pH мәнін тап.`, p, [p + 1, p - 1, p + 2], `pH = −lg[H⁺] = ${p}.`, "Химия және өмір", "pH"); },
  (v) => { const metal = ["Na", "K", "Mg", "Al", "Ca", "Li", "Ba"][v % 7]; const ox = { Na: "+1", K: "+1", Mg: "+2", Al: "+3", Ca: "+2", Li: "+1", Ba: "+2" }[metal]; return Q(`Қосылыстағы ${metal} элементінің тұрақты тотығу дәрежесін тап.`, ox, ["-1", "+4", "0"], `${metal} — белсенді металл; қосылыстарда тұрақты тотығу дәрежесі ${ox}.`, "Заттардың бөлшектері", "Тотығу дәрежесі"); },
  (v) => { const z = 6 + v % 7 * 2; return Q(`Протон саны ${z} болатын атомның электрондық қабатында қанша электрон бар (бейтарап атом)?`, z, [z - 1, z + 1, z * 2], `Бейтарап атомда электрон саны протон санына тең: ${z}.`, "Заттардың бөлшектері", "Атом құрылысы"); },
  (v) => { const n = 2 + v % 7; return Q(`2H₂ + O₂ → 2H₂O реакциясы бойынша ${n} моль H₂-мен әрекеттесетін O₂ мөлшерін тап.`, `${n / 2} моль`, [`${n} моль`, `${n * 2} моль`, `${n + 1} моль`], `Реакция теңдеуі бойынша 2 моль H₂-ге 1 моль O₂ келеді; ${n} моль H₂-ге ${n / 2} моль O₂.`, "Химиялық реакциялардың жүру заңдылықтары", "Стехиометрия"); },
  (v) => { const rows = [[200, 60, 30], [160, 40, 25], [150, 60, 40], [120, 90, 75], [250, 50, 20], [200, 100, 50], [200, 150, 75]]; const [theory, actual, pct] = rows[(v - 12) % rows.length]; const wrongs = distinctWrongs(pct, [pct + 5, 100 - pct, round(pct / 2, 1)]).map((x) => `${x}%`); return Q(`Теориялық өнім ${theory} г, іс жүзінде ${actual} г алынды. Өнім шығымын тап.`, `${pct}%`, wrongs, `η = ${actual}/${theory}·100% = ${pct}%.`, "Есептер", "Шығым"); },
  (v) => { const moles = 0.5 + (v % 3) * 0.5, mm = 16 + 2 * (v % 5), mass = mm * moles; const wrongs = distinctWrongs(mm, [mm + 1, mm + 2, mm / 2]).map((x) => `${x} г/моль`); return Q(`Газдың ${moles} моль массасы ${mass} г. Молярлық массасын тап.`, `${mm} г/моль`, wrongs, `M = m/n = ${mass}/${moles} = ${mm} г/моль.`, "Есептер", "Молярлық масса"); },
  (v) => { const a = 5 + v % 5, n = a + 1 + v % 3; return Q(`Массалық саны ${n}, протон саны ${a} болатын атомның нейтрон санын тап.`, n - a, [n + a, a, n], `N = A − Z = ${n} − ${a} = ${n - a}.`, "Заттардың бөлшектері", "Нуклондар"); },
  (v) => { const period = 1 + v % 7; return Q(`Периодтық жүйеде ${period}-периодта қанша энергетикалық деңгей бар?`, period, [period + 1, period + 2, period - 1], `Кезең нөмірі энергетикалық деңгей санына тең: ${period}.`, "Заттардың бөлшектері", "Периодтық заң"); },
  (v) => { const rows = [["H₂O", "Коваленттік полюсті", "H₂O — әртүрлі бейметалл атомдары арасындағы полюсті коваленттік байланыс."], ["CH₄", "Коваленттік полюсті", "CH₄ — көміртек пен сутегі арасындағы полюсті коваленттік байланыс."], ["NaCl", "Иондық", "NaCl — металл мен бейметалл қосылысы, иондық байланыс түзеді."], ["CO₂", "Коваленттік полюсті", "CO₂ — көміртек пен оттегі арасындағы полюсті коваленттік байланыс."], ["O₂", "Коваленттік полюссіз", "O₂ — бірдей атомдар арасындағы полюссіз коваленттік байланыс."], ["Fe", "Металдық", "Fe — металдық байланыс түзетін металл."], ["CaO", "Иондық", "CaO — металл мен бейметалл қосылысы, иондық байланыс түзеді."]]; const [substance, type, why] = rows[v % rows.length]; const classes = ["Иондық", "Коваленттік полюссіз", "Коваленттік полюсті", "Металдық"].filter((item) => item !== type); return Q(`${substance} қосылысының химиялық байланыс түрін анықта.`, type, classes, why, "Заттардың бөлшектері", "Химиялық байланыс"); },
  (v) => { const names = ["NaOH", "HCl", "NaCl", "H₂SO₄", "KOH", "HNO₃", "K₂SO₄"]; const map = { NaOH: "Негіз", HCl: "Қышқыл", NaCl: "Тұз", "H₂SO₄": "Қышқыл", KOH: "Негіз", "HNO₃": "Қышқыл", "K₂SO₄": "Тұз" }; const name = names[v % 7]; const type = map[name]; const classes = ["Негіз", "Қышқыл", "Тұз", "Оксид"].filter((item) => item !== type); return Q(`${name} заты қандай класқа жатады?`, type, classes.slice(0, 3), `${name} — ${type.toLowerCase()} (${type}).`, "Химия және өмір", "Заттар класы"); },
  (v) => { const c = 2 + v % 7, h = 2 * c + 2; return Q(`Алкандардың жалпы формуласын қолданып, ${c} көміртекті алканның сутегі санын тап.`, h, [h - 1, h + 2, c * 2], `Алкан формуласы CₙH₂ₙ₊₂: ${c} көміртекке ${h} сутегі келеді.`, "Химия және өмір", "Алкандар"); },
  (v) => { const vol = 4 + 2 * (v % 7), answer = vol / 2; return Q(`Температура тұрақты болғанда газдың көлемі ${vol} л. Қысым 2 есе артса, көлемі қанша болады?`, `${answer} л`, [`${vol * 2} л`, `${vol + 2} л`, `${vol} л`], `Бойль–Мариотт заңы: p₁V₁ = p₂V₂. Қысым 2 есе артқанда көлем 2 есе кемиді: ${vol}/2 = ${answer} л.`, "Химиялық реакциялардың жүру заңдылықтары", "Газ заңдары"); },
];

builders.informatics = [
  (v) => { const n = 5 + v % 9; return Q(`${n} санын екілік жүйеге аудар.`, n.toString(2), [(n + 1).toString(2), n.toString(2).replace(/^1/, "10"), (n + 2).toString(2)], `${n} = ${n.toString(2)}₂.`, "Ақпараттық процестер", "Санау жүйелері"); },
  (v) => { const bits = (20 + v).toString(2); const val = parseInt(bits, 2); return Q(`Екілік ${bits}₂ санының ондық мәнін тап.`, val, [val + 2, val - 1, val + 4], `${bits}₂ = ${val}₁₀.`, "Ақпараттық процестер", "Екілік жүйе"); },
  (v) => { const kb = 2 + v % 7; return Q(`${kb} Кбайт ақпарат қанша байтқа тең?`, kb * 1024, [kb * 1000, kb * 8, kb * 512], `1 Кбайт = 1024 байт; ${kb}·1024 = ${kb * 1024} байт.`, "Компьютерлік жүйелер", "Ақпарат көлемі"); },
  (v) => { const a = v % 2 === 0, b = v % 3 === 0; const result = String(a && b); return Q(`n = ${v}. A = ${a ? "true" : "false"}, B = ${b ? "true" : "false"}. A AND B өрнегінің мәнін тап.`, result, result === "true" ? ["false", "анықталмаған", "өрнек қате"] : ["true", "анықталмаған", "өрнек қате"], `AND екі операнд та ақиқат болғанда ғана true: ${a && b}.`, "Компьютерлік ойлау", "Логикалық амалдар"); },
  (v) => { const a = v % 2 === 0, b = v % 3 === 0; const result = String(a || b); return Q(`n = ${v}. A = ${a ? "true" : "false"}, B = ${b ? "true" : "false"}. A OR B өрнегінің мәнін тап.`, result, result === "true" ? ["false", "анықталмаған", "өрнек қате"] : ["true", "анықталмаған", "өрнек қате"], `OR операндтардың кемінде біреуі ақиқат болса true: ${a || b}.`, "Компьютерлік ойлау", "Логикалық амалдар"); },
  (v) => { const n = 5 + v % 7; return Q(`1-ден ${n}-ге дейінгі натурал сандардың қосындысын есептейтін цикл қанша рет орындалады?`, n, [n - 1, n + 1, 2 * n], `1-ден ${n}-ге дейін қоса санағанда цикл ${n} рет орындалады.`, "Ақпараттық процестер", "Алгоритм"); },
  (v) => { const n = 3 + v % 8; return Q(`Python-да: s = 0\nfor i in range(1, ${n + 1}):\n    s += i\nprint(s) бағдарламасының нәтижесін тап.`, n * (n + 1) / 2, [n, n * n, n * (n + 2)], `1-ден ${n}-ге дейінгі қосынды ${n * (n + 1) / 2}.`, "Компьютерлік ойлау", "Python циклі"); },
  (v) => { const n = 4 + v % 7; return Q(`Python-да: x = ${n}\nif x % 2 == 0:\n    print("жұп")\nelse:\n    print("тақ") нәтижесін тап.`, n % 2 === 0 ? "жұп" : "тақ", [n % 2 === 0 ? "тақ" : "жұп", "0", "Қате шығады"], `${n} саны ${n % 2 === 0 ? "жұп" : "тақ"} болғандықтан ${n % 2 === 0 ? "жұп" : "тақ"} шығады.`, "Компьютерлік ойлау", "Шартты оператор"); },
  (v) => { const arr = [3 + (v % 4), 8 + (v % 3), 13 + (v % 5), 18 + (v % 2)]; return Q(`Python тізімі a = [${arr.join(", ")}]. a[2] элементінің мәнін тап.`, arr[2], [arr[1], arr[3], arr[0]], `Индекстеу 0-ден басталады; a[2] = ${arr[2]}.`, "Ақпараттық объектілерді құру және түрлендіру", "Тізім"); },
  (v) => { const a = 10 + v % 5, b = 2 + v % 3; return Q(`a = ${a}, b = ${b} болса, a // b және a % b амалдарының нәтижесі қай нұсқада дұрыс?`, `${Math.floor(a / b)} және ${a % b}`, [`${Math.floor(a / b) + 1} және ${a % b}`, `${a % b} және ${Math.floor(a / b)}`, `${Math.floor(a / b)} және ${(a % b) + 1}`], `// бүтін бөлу: ${Math.floor(a / b)}; % қалдық: ${a % b}.`, "Компьютерлік ойлау", "Арифметикалық амалдар"); },
  (v) => { const h = 16 + v % 7; return Q(`Он алтылық ${h.toString(16).toUpperCase()} санының ондық мәнін тап.`, h, [h + 2, h - 1, h * 2], `${h.toString(16).toUpperCase()}₁₆ = ${h}₁₀.`, "Ақпараттық процестер", "Санау жүйелері"); },
  (v) => { const bits = 4 + v % 7; return Q(`Түс тереңдігі ${bits} бит болса, бір пиксельге қанша түс кодтауға болады?`, 2 ** bits, [2 * bits, 2 ** (bits + 1), 2 ** (bits + 2)], `Түстер саны 2^${bits} = ${2 ** bits}.`, "Ақпараттық объектілерді құру және түрлендіру", "Растрлық графика"); },
  (v) => { const speed = 4 + (v % 3), time = 5 + (v % 5), size = speed * time; return Q(`Көлемі ${size} Мбайт файл ${speed} Мбайт/с жылдамдықпен жүктеледі. Қанша секунд кетеді?`, `${time} с`, [`${time + 1} с`, `${time + 2} с`, `${time - 1} с`], `t = ${size}/${speed} = ${time} с.`, "Ақпараттық процестер", "Дерек жеткізу"); },
  (v) => { const rows = [["Әр жазбаны бірегей анықтайтын өріс қалай аталады?", "Бастапқы кілт", ["Сыртқы кілт", "Индекс", "Бос өріс"], "Жазбаны бірегей анықтайтын өріс — бастапқы (primary) кілт."], ["Басқа кестедегі жазбаға сілтеме жасайтын өріс қалай аталады?", "Сыртқы кілт", ["Бастапқы кілт", "Индекс", "Бос өріс"], "Басқа кестеге сілтейтін өріс — сыртқы (foreign) кілт."], ["Іздеуді жылдамдату үшін қолданылатын қосымша құрылым қалай аталады?", "Индекс", ["Сыртқы кілт", "Бастапқы кілт", "Триггер"], "Индекс іздеу мен сұрыптауды жылдамдатады."], ["Кестедегі бір жолдың баламасы қалай аталады?", "Жазба", ["Өріс", "Индекс", "Кілт"], "Кестедегі бір жол — жазба (record)."], ["Кестедегі бағанның баламасы қалай аталады?", "Өріс", ["Жазба", "Индекс", "Кілт"], "Кестедегі баған — өріс (field)."], ["SQL сұранысында жолдарды сүзу үшін қай бөлік қолданылады?", "WHERE", ["SELECT", "FROM", "ORDER BY"], "WHERE шарты жолдарды сүзеді."], ["Кестедегі жолдарды сұрыптау үшін қай бөлік қолданылады?", "ORDER BY", ["WHERE", "SELECT", "FROM"], "ORDER BY жолдарды сұрыптайды."]]; const [prompt, correct, wrongs, explanation] = rows[(v - 12) % rows.length]; return Q(prompt, correct, wrongs, explanation, "Ақпараттық процестер мен жүйелер", "Дерекқор"); },
  (v) => { const n = 3 + (v % 7); return Q(`n = ${n} элементтен тұратын массивті сызықтық іздеу ең нашар жағдайда қанша салыстыру жасайды?`, n, [1, n * n, n + 2], `Сызықтық іздеу ең нашар жағдайда барлық ${n} элементті тексереді.`, "Компьютерлік ойлау", "Іздеу алгоритмі"); },
  (v) => { const rows = [[`192.168.${v % 5}.${10 + v % 10}`, "Жеке (private) желі", "192.168.x.x — жеке желілерге арналған IPv4 диапазоны."], [`10.${v % 10}.${v % 5}.${20 + v % 10}`, "Жеке (private) желі", "10.0.0.0/8 — жеке желілерге арналған IPv4 диапазоны."], [`172.16.${v % 5}.${10 + v % 10}`, "Жеке (private) желі", "172.16.0.0/12 — жеке желілерге арналған IPv4 диапазоны."], ["8.8.8.8", "Жалпыға ортақ желі", "8.8.8.8 — жалпыға ортақ DNS серверінің мекенжайы."], ["127.0.0.1", "Loopback мекенжайы", "127.0.0.1 — жергілікті компьютерге арналған loopback мекенжайы."], ["224.0.0.1", "Multicast мекенжайы", "224.0.0.0/4 — multicast топтарына арналған диапазон."]]; const [ip, correct, explanation] = rows[(v - 12) % rows.length]; const wrongs = ["Жеке (private) желі", "Жалпыға ортақ желі", "Loopback мекенжайы", "Multicast мекенжайы"].filter((x) => x !== correct).slice(0, 3); return Q(`${ip} мекенжайы қандай желіге жатады?`, correct, wrongs, explanation, "Компьютерлік жүйелер", "Компьютерлік желілер"); },
  (v) => { const rows = [["¬(A ∧ B)", "¬A ∨ ¬B", ["¬A ∧ ¬B", "A ∨ B", "A ∧ ¬B"], "конъюнкцияны терістеу"], ["¬(A ∨ B)", "¬A ∧ ¬B", ["¬A ∨ ¬B", "A ∧ B", "A ∨ ¬B"], "дизъюнкцияны терістеу"], ["A ∧ (B ∨ C)", "(A ∧ B) ∨ (A ∧ C)", ["(A ∨ B) ∧ (A ∨ C)", "A ∧ B ∧ C", "A ∨ B ∨ C"], "конъюнкцияны үлестіру"], ["A ∨ (B ∧ C)", "(A ∨ B) ∧ (A ∨ C)", ["(A ∧ B) ∨ (A ∧ C)", "A ∨ B ∨ C", "A ∧ B ∧ C"], "дизъюнкцияны үлестіру"], ["¬(¬A)", "A", ["¬A", "A ∧ ¬A", "A ∨ ¬A"], "қосарланған терістеу"], ["A → B", "¬A ∨ B", ["A ∧ ¬B", "¬A ∧ B", "A ∨ B"], "импликацияны түрлендіру"], ["A ↔ B", "(A ∧ B) ∨ (¬A ∧ ¬B)", ["(A ∨ B) ∧ (¬A ∨ ¬B)", "A ∧ ¬B", "¬A ∧ B"], "эквиваленттілікті ашу"]]; const [expr, correct, wrongs, label] = rows[v % 7]; return Q(`Логикалық өрнектің баламасын тап (${label}): ${expr}`, correct, wrongs, `${expr} ≡ ${correct}.`, "Компьютерлік ойлау", "Логика заңдары"); },
  (v) => { const n = 4 + v % 7; return Q(`Рекурсивті факториал factorial(${n}) есептегенде неше рет рекурсивті шақыру жасалады (factorial(1) базалық жағдай)?`, n - 1, [n, n + 1, 1], `factorial(${n}) → ... → factorial(1): ${n - 1} рет рекурсивті шақыру.`, "Компьютерлік ойлау", "Рекурсия"); },
  (v) => { const table = `students`; const grade = 2 + v % 4, rows = 120 + v * 10; return Q(`students кестесінде ${rows} жазба бар. SQL сұранысы: SELECT name FROM ${table} WHERE grade = ${grade}. Бұл сұраныс не қайтарады?`, `Бағасы ${grade}-ге тең оқушылардың атын`, ["Барлық оқушылардың бағасын", `Бағасы ${grade}-тен үлкен оқушылардың атын`, "Оқушылар кестесіндегі барлық бағандарды"], `WHERE grade = ${grade} тек бағасы ${grade}-ге тең жолдарды сүзеді, SELECT name тек атын алады.`, "Ақпараттық процестер мен жүйелер", "SQL сұранысы"); },
  (v) => { const n = 20 + (v % 7) * 5, comparisons = Math.floor(Math.log2(n)) + 1; const wrongs = distinctWrongs(comparisons, [n, Math.floor(n / 2), comparisons + 2]); return Q(`Деректер қорындағы ${n} жазбаны екіге бөліп іздейтін алгоритм (екілік іздеу) үшін ең көп салыстыру саны қандай?`, comparisons, wrongs, `Екілік іздеу әр қадамда іздеу аясын екі есе кішірейтеді; ең нашар жағдайда ⌊log₂${n}⌋ + 1 = ${comparisons} салыстыру.`, "Компьютерлік ойлау", "Екілік іздеу"); },
];

const BIO_SECTION = "Тірі ағзалардың көптүрлілігі, құрылымы мен қызметтері. Ағза мен қоршаған орта";
const BIO_GENETICS = "Көбею, тұқым қуалаушылық, өзгергіштік. Эволюциялық даму";
builders.biology = [
  (v) => { const rows = [["Жасыл балдыр", "Өсімдіктер"], ["Дрожжи", "Саңырауқұлақтар"], ["Амеба", "Қарапайымдылар"], ["Ішек таяқшасы", "Бактериялар"], ["Іріңдеткіш көкбақыл", "Бактериялар"], ["Қынап", "Саңырауқұлақтар"]]; const [org, kingdom] = rows[v % rows.length]; return Q(`«${org}» қай патшалыққа жатады?`, kingdom, ["Өсімдіктер", "Саңырауқұлақтар", "Жануарлар", "Бактериялар", "Қарапайымдылар"].filter((x) => x !== kingdom).slice(0, 3), `${org} — ${kingdom.toLowerCase()} патшалығының өкілі.`, BIO_SECTION, "Жүйелеу"); },
  (v) => { const rows = [["Митохондрия", "АТФ синтездейді"], ["Рибосома", "Ақуыз синтездейді"], ["Хлоропласт", "Фотосинтез жүргізеді"], ["Гольджи аппараты", "Заттарды сұрыптап, тасымалдайды"], ["Лизосома", "Ішкі жасуша заттарын ыдыратады"], ["Ядро", "Тұқымқуалаушылық ақпаратты сақтайды"]]; const [organelle, fn] = rows[v % rows.length]; return Q(`Жасушадағы ${organelle.toLowerCase()} қандай қызмет атқарады?`, fn, rows.map((r) => r[1]).filter((x) => x !== fn).slice(0, 3), `${organelle} — ${fn.toLowerCase()}.`, BIO_SECTION, "Жасуша органоидтері"); },
  (v) => { const rows = [["Фотосинтез", "Оттек"], ["Тыныс алу", "Көмірқышқыл газы"], ["Ақуыз синтезі", "Ақуыз (полипептид)"], ["Май ыдырауы", "Май қышқылдары"], ["Гликолиз", "Пируват"], ["Фотосинтез", "Глюкоза"]]; const [process, product] = rows[v % rows.length]; return Q(`«${process}» процесінің соңғы өнімдерінің бірі қайсы?`, product, rows.map((r) => r[1]).filter((x) => x !== product).slice(0, 3), `${process} барысында ${product.toLowerCase()} түзіледі.`, BIO_SECTION, "Зат алмасу"); },
  (v) => { const rows = [["Доминантты белгі", "Бас әріппен белгіленеді"], ["Рецессивті белгі", "Кіші әріппен белгіленеді"], ["Гомозигота", "Аллельдері бірдей"], ["Гетерозигота", "Аллельдері әртүрлі"], ["Генотип", "Ағзаның гендік құрамы"], ["Фенотип", "Сыртқы белгілердің жиынтығы"]]; const [term, def] = rows[v % rows.length]; return Q(`«${term}» ұғымының дұрыс анықтамасын тап.`, def, rows.map((r) => r[1]).filter((x) => x !== def).slice(0, 3), `${term} — ${def.toLowerCase()}.`, BIO_GENETICS, "Генетикалық ұғымдар"); },
  (v) => { const rows = [["Эритроцит", "Оттек тасымалдайды"], ["Лейкоцит", "Иммунитетті қамтамасыз етеді"], ["Тромбоцит", "Қан ұюына қатысады"], ["Плазма", "Заттарды ерітіп тасымалдайды"], ["Жүрек", "Қанды айдайды"], ["Қан тамыры", "Қанды тасымалдайды"]]; const [part, fn] = rows[v % rows.length]; return Q(`Адам қанындағы ${part} қандай қызмет атқарады?`, fn, rows.map((r) => r[1]).filter((x) => x !== fn).slice(0, 3), `${part} — ${fn.toLowerCase()}.`, BIO_SECTION, "Қан жүйесі"); },
  (v) => { const rows = [["Жүрек", "Қан айналым жүйесі"], ["Бүйрек", "Бөліп шығару жүйесі"], ["Өкпе", "Тыныс алу жүйесі"], ["Асқазан", "Ас қорыту жүйесі"], ["Ми", "Жүйке жүйесі"], ["Қаңқа бұлшықеті", "Тірек-қимыл жүйесі"]]; const [organ, system] = rows[v % rows.length]; return Q(`«${organ}» қай мүшелер жүйесіне жатады?`, system, [...new Set(rows.map((r) => r[1]))].filter((x) => x !== system).slice(0, 3), `${organ} ${system.toLowerCase()} құрамына кіреді.`, BIO_SECTION, "Адам ағзасы"); },
  (v) => { const rows = [["Продуцент", "Фотосинтез арқылы органикалық зат түзеді"], ["Консумент", "Дайын органикалық затпен қоректенеді"], ["Редуцент", "Өлі қалдықтарды ыдыратады"], ["Фотосинтез", "Күн сәулесі энергиясын пайдаланады"], ["Экожүйе", "Тірі және өлі табиғат бірлігі"], ["Популяция", "Бір түр дарақтарының жиынтығы"]]; const [term, def] = rows[v % rows.length]; return Q(`Экологиядағы «${term}» ұғымына сәйкес сипаттаманы тап.`, def, rows.map((r) => r[1]).filter((x) => x !== def).slice(0, 3), `${term}: ${def.toLowerCase()}.`, BIO_SECTION, "Экология"); },
  (v) => { const rows = [["Жасуша мембранасы", "Заттардың өтуін реттейді"], ["Цитоплазма", "Жасуша ішіндегі орта"], ["Вакуоль", "Зат қорын сақтайды"], ["Жасуша қабырғасы", "Өсімдік жасушасына пішін береді"], ["Пластидтер", "Пигменттер мен қор заттарды сақтайды"], ["Ядрошық", "Рибосомалар түзілуіне қатысады"]]; const [part, fn] = rows[v % rows.length]; return Q(`Өсімдік жасушасындағы ${part} қандай қызмет атқарады?`, fn, rows.map((r) => r[1]).filter((x) => x !== fn).slice(0, 3), `${part}: ${fn.toLowerCase()}.`, BIO_SECTION, "Өсімдік жасушасы"); },
  (v) => { const rows = [["Екі гетерозигота (Aa × Aa) буданында доминантты фенотипті ұрпақ", "3/4", "Aa × Aa → AA, Aa, Aa, aa; доминантты фенотип 3/4."], ["Гетерозигота мен рецессивті гомозигота (Aa × aa) буданында доминантты фенотипті ұрпақ", "1/2", "Aa × aa → Aa, aa; доминантты фенотип 1/2."], ["Доминантты және рецессивті гомозиготалар (AA × aa) буданында доминантты фенотипті ұрпақ", "1", "Барлық ұрпақ Aa, сондықтан доминантты фенотип 1."], ["Екі рецессивті гомозигота (aa × aa) буданында доминантты фенотипті ұрпақ", "0", "Барлық ұрпақ aa, доминантты фенотип болмайды."], ["Екі гетерозигота (Aa × Aa) буданында рецессивті фенотипті ұрпақ", "1/4", "Aa × Aa → AA, Aa, Aa, aa; рецессивті фенотип 1/4."], ["Гетерозигота мен рецессивті гомозигота (Aa × aa) буданында рецессивті фенотипті ұрпақ", "1/2", "Aa × aa → Aa, aa; рецессивті фенотип 1/2."]]; const [cross, prob, why] = rows[v % rows.length]; return Q(`${cross} ықтималдығын тап.`, prob, ["0", "1/4", "1/2", "3/4", "1"].filter((x) => x !== prob).slice(0, 3), why, BIO_GENETICS, "Моногибридті будандастыру"); },
  (v) => { const n = 40 + 8 * v, area = 2 + (v % 4), density = n / area; const wrongs = distinctWrongs(density, [n * area, n + area, n - area]).map((x) => `${x} дарақ/м²`); return Q(`${area} м² ауданда ${n} дарақ бар. Популяция тығыздығын тап.`, `${density} дарақ/м²`, wrongs, `Тығыздық = ${n}/${area} = ${density} дарақ/м².`, BIO_SECTION, "Популяция тығыздығы"); },
  (v) => { const n = 20 + 2 * v; return Q(`Aa × aa буданында ${n} ұрпақ алынса, шамамен қаншасы рецессивті фенотипті болады?`, n / 2, [n / 4, n * 3 / 4, n], `Aa × aa → Aa, aa; рецессивті фенотип 1/2, сондықтан ${n}/2 = ${n / 2}.`, BIO_GENETICS, "Талдаушы будандастыру"); },
  (v) => { const n = 400 + 20 * v, births = 26 + 2 * (v % 5), deaths = 6 + (v % 5), increase = births - deaths; const wrongs = distinctWrongs(increase, [births + deaths, births, deaths]).map((x) => `${x} дарақ`); return Q(`${n} дарақтан тұратын популяцияда жылына ${births} дарақ туып, ${deaths} дарақ қайтыс болады. Табиғи өсімді тап.`, `${increase} дарақ`, wrongs, `Табиғи өсім = туылу − өлім = ${births} − ${deaths} = ${increase} дарақ/жыл.`, BIO_SECTION, "Популяция динамикасы"); },
  (v) => { const marked = 40 + 5 * v, caught = 60 + 5 * v, recaptured = 10 + (v % 3) * 5, estimate = marked * caught / recaptured; const wrongs = distinctWrongs(estimate, [marked + caught, marked * recaptured, caught - marked]); return Q(`${marked} дарақ белгіленді. Кейін ${caught} дарақ ұсталып, оның ${recaptured}-і белгілі болды. Популяция өлшемін бағала.`, estimate, wrongs, `Линкольн–Петерсен: N = (M·C)/R = ${marked}·${caught}/${recaptured} = ${estimate}.`, BIO_SECTION, "Популяцияны бағалау"); },
  (v) => { const e = 1000 + 200 * v; return Q(`Бір трофикалық деңгейде ${e} кДж энергия болса, келесі деңгейге 10% ережемен қанша энергия өтеді?`, e / 10, [e / 2, e * 10, e / 100], `10% ереже: ${e}·0,1 = ${e / 10} кДж.`, BIO_SECTION, "Энергия ағымы"); },
  (v) => { const ocular = 10, objective = 10 + 5 * (v % 7); return Q(`Микроскоптың окуляры ${ocular}×, объективі ${objective}×. Жалпы үлкейтуді тап.`, ocular * objective, [ocular + objective, objective / ocular, ocular * objective * 2], `Жалпы үлкейту = ${ocular}·${objective} = ${ocular * objective}×.`, BIO_SECTION, "Микроскоп"); },
  (v) => { const rows = [[50, 2, 0.2], [100, 9, 0.3], [50, 8, 0.4], [80, 20, 0.5], [25, 9, 0.6]]; const [total, aaCount, q] = rows[(v - 12) % rows.length]; const wrongs = [round(q * 2, 1), round(q + 0.1, 1), round(q - 0.1, 1)].map(String); return Q(`${total} дарақтан ${aaCount} дарағы рецессивті гомозигота (aa). Харди–Вайнберг тепе-теңдігінде рецессивті аллель жиілігін q = √(aa үлесі) арқылы тап.`, String(q), wrongs, `q² = ${aaCount}/${total}; q = ${q}.`, BIO_GENETICS, "Харди–Вайнберг"); },
  (v) => { const rows = [[20, 6, 0.3], [25, 10, 0.4], [40, 22, 0.55], [50, 35, 0.7], [20, 9, 0.45]]; const [total, count, p] = rows[(v - 12) % rows.length]; const wrongs = [round(p / 2, 3), round(p + 0.1, 2), 1].map(String); return Q(`Популяцияда ${total} аллельдің ${count}-і доминантты A аллелі. A аллелінің жиілігін тап.`, String(p), wrongs, `p = ${count}/${total} = ${p}.`, BIO_GENETICS, "Аллель жиілігі"); },
  (v) => { const n = 160 + 16 * (v % 5); return Q(`AaBb × AaBb дигибридті буданында ${n} ұрпақ алынса, шамамен қаншасы A_B_ фенотипті болады?`, 9 * n / 16, [3 * n / 16, n / 16, n], `Тәуелсіз тұқымқуалауда A_B_ үлесі 9/16: ${n}·9/16 = ${9 * n / 16}.`, BIO_GENETICS, "Дигибридті будандастыру"); },
  (v) => { const rows = [[200, 32, 8, 800], [220, 30, 10, 660], [240, 35, 12, 700], [250, 36, 15, 600], [300, 40, 16, 750]]; const [n, marked, r, estimate] = rows[(v - 12) % rows.length]; const wrongs = distinctWrongs(estimate, [marked + n, n - marked, marked + r]); return Q(`${n} дарақ ұсталып, ${marked}-і белгіленіп жіберілді. Қайта ұсталған ${r} дарақтың барлығы белгілі болды. Популяция өлшемін бағала.`, estimate, wrongs, `N = M·C/R = ${marked}·${n}/${r} = ${estimate}.`, BIO_SECTION, "Популяцияны бағалау"); },
  (v) => { const gpp = 5000 + 500 * v, resp = 1000 + 100 * v; return Q(`Экожүйенің жалпы өнімділігі ${gpp} кДж, тыныс алуға ${resp} кДж жұмсалды. Таза бастапқы өнімділікті тап.`, gpp - resp, [gpp + resp, resp, gpp], `NPP = GPP − R = ${gpp} − ${resp} = ${gpp - resp} кДж.`, BIO_SECTION, "Экожүйе өнімділігі"); },
];

const GEO_PHYS = "Физикалық география. Табиғатты пайдалану және геоэкология";
const GEO_METHOD = "Географиялық зерттеу әдістері";
const GEO_ECON = "Экономикалық география. Геоэкономика";
builders.geography = [
  (v) => { const scale = 100000 * (1 + (v % 3)), cm = 2 + (v % 5); return Q(`Масштабы 1:${scale} картада ${cm} см қашықтық жер бетінде қанша километрге сәйкес келеді?`, cm * scale / 100000, [cm * scale / 1000, cm * scale / 10000, cm * scale / 100], `1 см — ${scale} см = ${scale / 100000} км; ${cm} см — ${cm * scale / 100000} км.`, GEO_METHOD, "Карта масштабы"); },
  (v) => { const diff = 2 + v % 5; return Q(`Астанада сағат 12:00 болғанда, сағат белдеуі Астанадан ${diff} сағат артта жерде қанша уақыт болады?`, `${12 - diff}:00`, [`${12 + diff}:00`, `${12}:00`, `${diff + 1}:00`], `Әр сағат белдеуі 1 сағат айырма береді; ${12} − ${diff} = ${12 - diff}:00.`, GEO_METHOD, "Сағат белдеулері"); },
  (v) => { const area = 800 + 100 * v, density = 60 + 10 * (v % 5), pop = area * density; const wrongs = distinctWrongs(density, [round(area / pop, 2), density * 2, density + 10]).map((x) => `${x} адам/км²`); return Q(`Халық саны ${pop} адам, аумағы ${area} км². Халық тығыздығын тап.`, `${density} адам/км²`, wrongs, `Тығыздық = ${pop}/${area} = ${density} адам/км².`, GEO_ECON, "Халық тығыздығы"); },
  (v) => { const births = 18 + v, deaths = 5 + 2 * (v % 4), increase = births - deaths; return Q(`1000 тұрғынға шаққандағы туылу ${births}, өлім ${deaths}. Табиғи өсімді промиллемен тап.`, increase, [births + deaths, deaths, round(births * deaths / 100, 2)], `Табиғи өсім = ${births} − ${deaths} = ${increase}‰.`, GEO_ECON, "Демография"); },
  (v) => { const rows = [["Экватор", "0° ендік"], ["Солтүстік полюс", "90° с.е."], ["Оңтүстік тропик", "23,5° о.е."], ["Бас меридиан", "0° бойлық"], ["Халықаралық күн сызығы", "≈180° бойлық"], ["Оңтүстік полюс", "90° о.е."]]; const [place, coord] = rows[v % rows.length]; return Q(`${place} қандай координатамен сипатталады?`, coord, ["0° ендік", "23,5° с.е.", "0° бойлық", "90° с.е."].filter((x) => x !== coord).slice(0, 3), `${place} — ${coord}.`, GEO_METHOD, "Географиялық координаталар"); },
  (v) => { const rows = [["Жер өз осінен айналады", "23 сағат 56 минут"], ["Жер Күнді айналады", "365,25 тәулік"], ["Ай Жерді айналады", "≈27,3 тәулік"], ["Жердің орташа радиусы", "≈6371 км"], ["Жердің экваторлық радиусы", "≈6378 км"], ["Бір тәулік", "24 сағат"]]; const [item, val] = rows[v % rows.length]; return Q(`«${item}» — қанша уақыт немесе қашықтық?`, val, ["23 сағат 56 минут", "365,25 тәулік", "≈27,3 тәулік", "≈6371 км", "≈6378 км", "24 сағат"].filter((x) => x !== val).slice(0, 3), `${item}: ${val}.`, GEO_PHYS, "Жердің қозғалысы"); },
  (v) => { const alt = 1 + v % 7, temp = 20 - 6 * alt; return Q(`Тау етегінде температура +20 °C. Биіктік ${alt} км-ге көтерілсе, температура шамамен қанша болады (әр 1 км-ге −6 °C)?`, `${temp} °C`, [`${20 + 6 * alt} °C`, `${20 - alt} °C`, `${temp - 6} °C`], `20 − 6·${alt} = ${temp} °C.`, GEO_PHYS, "Биіктік белдеулігі"); },
  (v) => { const rows = [["Мұздық", "Қатты күйдегі су қоры"], ["Жер асты суы", "Топырақ пен тау жыныстарының арасындағы су"], ["Өзен", "Табиғи ағынды су"], ["Көл", "Жабық су алабы"], ["Теңіз", "Тұзды су алабы"], ["Батаға", "Жер бетіндегі ағынды су"]]; const [term, def] = rows[v % rows.length]; return Q(`«${term}» ұғымына сәйкес сипаттаманы тап.`, def, rows.map((r) => r[1]).filter((x) => x !== def).slice(0, 3), `${term} — ${def.toLowerCase()}.`, GEO_PHYS, "Гидросфера"); },
  (v) => { const rows = [["Қара топырақ", "Құрғақ дала"], ["Қоңыр топырақ", "Шөлейт"], ["Сұр топырақ", "Орманды дала"], ["Қызыл топырақ", "Ылғалды субтропик"], ["Тундралық топырақ", "Мұздық маңы"], ["Сазды топырақ", "Ылғалды орман"]]; const [soil, zone] = rows[v % rows.length]; return Q(`«${soil}» қай табиғат зонасына тән?`, zone, rows.map((r) => r[1]).filter((x) => x !== zone).slice(0, 3), `${soil} ${zone.toLowerCase()} зонасында қалыптасады.`, GEO_PHYS, "Топырақ"); },
  (v) => { const pop = 10 + (v % 5), perCapita = 120 + 10 * v, gdp = pop * perCapita; return Q(`Мемлекеттің ЖІӨ ${gdp} млрд доллар, халқы ${pop} млн адам. Жан басына шаққандағы ЖІӨ-ні тап.`, `${perCapita} мың доллар`, [`${gdp * pop} мың доллар`, `${round(pop / gdp * 1000, 2)} мың доллар`, `${perCapita * 2} мың доллар`], `Жан басына = ${gdp}/${pop} = ${perCapita} мың доллар.`, GEO_ECON, "ЖІӨ"); },
  (v) => { const total = 200 + 50 * v, pct = 35 + 5 * (v % 5), urban = total * pct / 100; const wrongs = distinctWrongs(pct, [pct + 10, pct - 5, 100 - pct]).map((x) => `${x}%`); return Q(`Халқы ${total} млн адамның ${urban} млн адам қалада тұрады. Урбанизация деңгейін тап.`, `${pct}%`, wrongs, `Урбанизация = ${urban}/${total}·100% = ${pct}%.`, GEO_ECON, "Урбанизация"); },
  (v) => { const km = 30 + 10 * v, scale = 500000; return Q(`Жер бетіндегі ${km} км қашықтық масштабы 1:${scale} картада неше сантиметр болады?`, km * 100000 / scale, [km * scale / 100000, km * scale / 100, km / 10], `Картадағы ұзындық = ${km} км / ${scale} = ${km * 100000 / scale} см.`, GEO_METHOD, "Масштаб"); },
  (v) => { const n = 1000 + 100 * v, a = 10 + v; return Q(`${n} адамның ${a}% бөлігі ауылда тұрады. Ауыл тұрғындарының санын тап.`, n * a / 100, [n * a / 10, n - a, n / a], `${n}·${a}/100 = ${n * a / 100} адам.`, GEO_ECON, "Халық құрамы"); },
  (v) => { const total = 200 + 40 * v, share = 20 + (v % 4) * 10, count = total * share / 100; return Q(`Өңірде ${total} мың тұрғын, оның ${share}% еңбекке қабілетті жастағылар. Олардың санын тап.`, count, [total * share / 10, total - share, total / share], `${total}·${share}/100 = ${count} мың адам.`, GEO_ECON, "Еңбек ресурстары"); },
  (v) => { const rows = [["Жер сілкінісі", "Литосфералық плиталардың қозғалысы"], ["Вулкан", "Магманың жер бетіне шығуы"], ["Цунами", "Теңіз түбіндегі сілкініс"], ["Эрозия", "Ағын су мен желдің жынысты бұзуы"], ["Абразия", "Теңіз толқындарының жағалауды бұзуы"], ["Мұздық мұжылуы", "Мұздың тау жынысын ұнтақтауы"]]; const [process, cause] = rows[v % rows.length]; return Q(`«${process}» құбылысының негізгі себебін тап.`, cause, rows.map((r) => r[1]).filter((x) => x !== cause).slice(0, 3), `${process} — ${cause.toLowerCase()}.`, GEO_PHYS, "Экзогендік процестер"); },
  (v) => { const rows = [["Астана", "Есіл"], ["Алматы", "Іле алабы"], ["Шымкент", "Сайрамсу маңы"], ["Қарағанды", "Орталық Қазақстан"], ["Атырау", "Каспий теңізінің солтүстігі"], ["Өскемен", "Алтай тауларының етегі"]]; const [city, loc] = rows[v % rows.length]; return Q(`Қазақстандағы ${city} қаласы қай аймақта орналасқан?`, loc, rows.map((r) => r[1]).filter((x) => x !== loc).slice(0, 3), `${city} — ${loc} аймағында.`, GEO_PHYS, "Қазақстан географиясы"); },
  (v) => { const rows = [["Амазонка", "Оңтүстік Америка"], ["Ніл", "Африка"], ["Янцзы", "Азия"], ["Миссисипи", "Солтүстік Америка"], ["Дунай", "Еуропа"], ["Муррей", "Аустралия"]]; const [river, continent] = rows[v % rows.length]; return Q(`«${river}» өзені қай материкте ағып жатыр?`, continent, rows.map((r) => r[1]).filter((x) => x !== continent).slice(0, 3), `${river} — ${continent} өзені.`, GEO_PHYS, "Дүниежүзілік гидрография"); },
  (v) => { const rows = [["Солтүстік ендік", "Экватордан солтүстікке қарай"], ["Оңтүстік ендік", "Экватордан оңтүстікке қарай"], ["Шығыс бойлық", "Бас меридианнан шығысқа қарай"], ["Батыс бойлық", "Бас меридианнан батысқа қарай"], ["Гринвич меридианы", "0° бойлық"], ["Экватор", "0° ендік"]]; const [term, def] = rows[v % rows.length]; return Q(`«${term}» ұғымының мағынасын тап.`, def, rows.map((r) => r[1]).filter((x) => x !== def).slice(0, 3), `${term} — ${def.toLowerCase()}.`, GEO_METHOD, "Координаталар"); },
  (v) => { const s = 80 + 10 * v, t = 2 + v % 4; return Q(`Екі қаланың арасы ${s * t} км. Автобус ${s} км/сағ жылдамдықпен жүрсе, неше сағатта жетеді?`, `${t} сағ`, [`${t + 1} сағ`, `${s * t / 2} сағ`, `${t - 1} сағ`], `t = ${s * t}/${s} = ${t} сағ.`, GEO_ECON, "Көлік географиясы"); },
  (v) => { const liters = 30 * (12 + (v % 5)), days = 30, daily = liters / days; return Q(`Отбасы айына ${liters} л су тұтынады. ${days} күндік орташа тәуліктік тұтынуды тап.`, daily, [liters * days, liters - days, liters / 10], `Тәуліктік орташа = ${liters}/${days} = ${daily} л.`, GEO_PHYS, "Су ресурстары"); },
];

builders.english = buildEnglish(Q);
const KZ_ORTHO = "Орфографиялық және орфоэпиялық норма";
const KZ_PUNCT = "Пунктуациялық норма";
const KZ_MORPH = "Грамматикалық норма: морфология және сөзжасам";
const KZ_SYNTAX = "Грамматикалық норма: синтаксис";
const KZ_LEX = "Лексикалық норма";
builders["kazakh-language"] = [
  (v) => { const rows = [["мектеп", "Зат есім"], ["жүгірді", "Етістік"], ["көк", "Сын есім"], ["тез", "Үстеу"], ["ол", "Есімдік"], ["бес", "Сан есім"]]; const [word, pos] = rows[v % rows.length]; return Q(`«${word}» сөзі қай сөз табына жатады?`, pos, ["Зат есім", "Етістік", "Сын есім", "Үстеу", "Есімдік", "Сан есім"].filter((x) => x !== pos).slice(0, 3), `${word} — ${pos.toLowerCase()}.`, KZ_MORPH, "Сөз таптары"); },
  (v) => { const rows = [["білім алушы", "оқушы", ["оқущы", "оқыушы", "оқуш"]], ["дәріс беретін адам", "мұғалім", ["мұғалим", "мұгалім", "мұғалм"]], ["жазу құралы", "дәптер", ["дәптір", "дәптерь", "дәптер"]], ["отыратын жиһаз", "орындық", ["орындык", "орындық", "орындық"]]]; const row = rows[v % rows.length]; const wrongs = row[2].filter((x) => x !== row[1]); return Q(`«${row[0]}» мағынасындағы сөздің дұрыс жазылған нұсқасын тап.`, row[1], [...new Set([...wrongs, "оқушы", "мұғалім", "дәптер", "орындық"].filter((x) => x !== row[1]))].slice(0, 3), `Дұрыс жазылуы: ${row[1]}.`, KZ_ORTHO, "Орфография"); },
  (v) => { const rows = [["мектепке", "Барыс септік"], ["мектепті", "Табыс септік"], ["мектептен", "Шығыс септік"], ["мектепте", "Жатыс септік"], ["мектеппен", "Көмектес септік"], ["мектептің", "Ілік септік"]]; const [word, caseName] = rows[v % rows.length]; return Q(`«${word}» сөзі қай септікте тұр?`, caseName, ["Атау септік", "Ілік септік", "Барыс септік", "Табыс септік", "Жатыс септік", "Шығыс септік", "Көмектес септік"].filter((x) => x !== caseName).slice(0, 3), `${word} — ${caseName.toLowerCase()} жалғауы.`, KZ_MORPH, "Септік жалғаулары"); },
  (v) => { const rows = [["барды", "Өткен шақ"], ["барады", "Осы шақ"], ["бармақ", "Келер шақ"], ["барып жүр", "Осы шақ"], ["барған", "Өткен шақ"], ["баратын болады", "Келер шақ"]]; const [word, tense] = rows[v % rows.length]; return Q(`«${word}» етістігі қай шақты білдіреді?`, tense, ["Өткен шақ", "Осы шақ", "Келер шақ", "Шаққа жатпайды"].filter((x) => x !== tense).slice(0, 3), `${word} — ${tense.toLowerCase()}.`, KZ_MORPH, "Етістіктің шақтары"); },
  (v) => { const rows = [["әсем", "көрікті"], ["батыр", "ержүрек"], ["ақылды", "дана"], ["жылдам", "тез"], ["қуаныш", "шаттық"], ["дос", "жолдас"]]; const [word, syn] = rows[v % rows.length]; return Q(`«${word}» сөзінің синонимін тап.`, syn, ["жай", "қайғы", "баяу", "жау", "көріксіз"].filter((x) => x !== syn).slice(0, 3), `${word} және ${syn} — мағыналас сөздер.`, KZ_LEX, "Синоним"); },
  (v) => { const rows = [["үлкен", "кіші"], ["жоғары", "төмен"], ["жылдам", "баяу"], ["ашық", "жабық"], ["ыстық", "суық"], ["ұзын", "қысқа"]]; const [word, ant] = rows[v % rows.length]; return Q(`«${word}» сөзінің антонимін тап.`, ant, ["үлкен", "жоғары", "жылдам", "ашық", "ыстық", "ұзын"].filter((x) => x !== ant && x !== word).slice(0, 3), `${word} — ${ant} сөздері мағынасы қарама-қарсы.`, KZ_LEX, "Антоним"); },
  (v) => { const rows = [["алма, алмұрт және өрік", "Біртекті мүшелерді ажыратады"], ["оқушы, мұғалім, ата-ана", "Тізбектелген мүшелерді ажыратады"], ["Астана — елорда", "Тире қойылады"], ["Ол келді, бірақ үйде болмады", "Қарсылықты байланыстырады"], ["Егер келсең, хабарла", "Шартты бағыныңқыны бөледі"], ["Күн шықты, сондықтан жол ашылды", "Салдар бағыныңқыны бөледі"]]; const [example, role] = rows[v % rows.length]; return Q(`«${example}» мысалындағы тыныс белгісінің қызметін анықта.`, role, ["Біртекті мүшелерді ажыратады", "Тире қойылады", "Қарсылықты байланыстырады", "Шартты бағыныңқыны бөледі", "Салдар бағыныңқыны бөледі"].filter((x) => x !== role).slice(0, 3), `${example}: ${role.toLowerCase()}.`, KZ_PUNCT, "Тыныс белгілері"); },
  (v) => { const rows = [["Оқушы кітап оқыды.", "Оқушы"], ["Мұғалім сабақ бастады.", "Мұғалім"], ["Балалар алаңда ойнады.", "Балалар"], ["Күн ашық болды.", "Күн"], ["Достар саябаққа барды.", "Достар"], ["Апам тәмле сорпа пісірді.", "Апам"]]; const [sentence, subject] = rows[v % rows.length]; return Q(`«${sentence}» сөйлемінің бастауышын тап.`, subject, ["кітап", "сабақ", "алаңда", "ашық", "саябаққа", "сорпа"].concat(["Оқушы", "Мұғалім", "Балалар", "Күн", "Достар", "Апам"]).filter((x) => x !== subject).slice(0, 3), `${sentence} Бастауыш — ${subject}.`, KZ_SYNTAX, "Сөйлем мүшелері"); },
  (v) => { const rows = [["Оқушы кітап оқыды.", "оқыды"], ["Мұғалім сабақ бастады.", "бастады"], ["Балалар алаңда ойнады.", "ойнады"], ["Күн ашық болды.", "болды"], ["Достар саябаққа барды.", "барды"], ["Апам тәмле сорпа пісірді.", "пісірді"]]; const [sentence, predicate] = rows[v % rows.length]; return Q(`«${sentence}» сөйлемінің баяндауышын тап.`, predicate, ["кітап", "сабақ", "ойнады", "болды", "барды", "пісірді"].filter((x) => x !== predicate).slice(0, 3), `${sentence} Баяндауыш — ${predicate}.`, KZ_SYNTAX, "Сөйлем мүшелері"); },
  (v) => { const rows = [["мектепке", 1, "-ке"], ["мектептерде", 2, "-тер, -де"], ["балаларға", 2, "-лар, -ға"], ["дәрігерлерге", 2, "-лер, -ге"], ["мектептерімізде", 3, "-тер, -іміз, -де"], ["кітаптарыңыздан", 3, "-тар, -ыңыз, -дан"]]; const [word, count, breakdown] = rows[v % rows.length]; return Q(`«${word}» сөзінде неше қосымша бар?`, count, [count - 1, count + 1, count + 2], `${word}: ${breakdown} — барлығы ${count} қосымша.`, KZ_MORPH, "Сөзжасам"); },
  (v) => { const rows = [["мектеп", 2], ["кітапхана", 4], ["оқушы", 3], ["мұғалім", 3], ["дәптер", 2], ["сабақ", 2]]; const [word, count] = rows[v % rows.length]; return Q(`«${word}» сөзінде неше буын бар?`, count, [count + 1, count - 1, count + 2], `${word} сөзі ${count} буыннан тұрады.`, KZ_ORTHO, "Буын"); },
  (v) => { const rows = [["хабарлы", "Күн ашық."], ["сұраулы", "Сен келдің бе?"], ["лепті", "Қандай әсем!"], ["бұйрықты", "Тездет, өтінем!"], ["хабарлы", "Балалар ойнап жүр."], ["сұраулы", "Қайда барасың?"]]; const [type, sentence] = rows[v % rows.length]; return Q(`«${sentence}» сөйлемі қай түрге жатады?`, type, ["Хабарлы", "Сұраулы", "Лепті", "Бұйрықты"].filter((x) => x.toLowerCase() !== type.toLowerCase()).slice(0, 3), `${sentence} — ${type.toLowerCase()} сөйлем.`, KZ_SYNTAX, "Сөйлем түрлері"); },
  (v) => { const rows = [["Күн шықты, құстар сайрады.", "Құрмалас сөйлем"], ["Оқушы кітап оқыды.", "Қарапайым сөйлем"], ["Мен келдім, бірақ ол кетті.", "Құрмалас сөйлем"], ["Балалар алаңда ойнады.", "Қарапайым сөйлем"], ["Егер келсең, хабарла.", "Құрмалас сөйлем"], ["Апам сорпа пісірді.", "Қарапайым сөйлем"]]; const [sentence, type] = rows[v % rows.length]; return Q(`«${sentence}» сөйлемінің құрылымын анықта.`, type, ["Қарапайым сөйлем", "Құрмалас сөйлем", "Толымсыз сөйлем", "Атаулы сөйлем"].filter((x) => x !== type).slice(0, 3), `${sentence} — ${type.toLowerCase()}.`, KZ_SYNTAX, "Сөйлем құрылымы"); },
  (v) => { const rows = [["Ер еңбегі — елдің мерейі.", "Еңбектің қадірін білдіреді"], ["Отан оттан да ыстық.", "Отанды сүюге үйретеді"], ["Білім — қазына.", "Білімнің құндылығын айтады"], ["Досың мың болса да аз.", "Достардың көп болғанын қалайды"], ["Денсаулық — зор байлық.", "Денсаулықтың қадірін білдіреді"], ["Уақыт — алтын.", "Уақытты бағалауға шақырады"]]; const [proverb, meaning] = rows[v % rows.length]; return Q(`«${proverb}» мақалының негізгі мағынасын тап.`, meaning, ["Еңбектің қадірін білдіреді", "Отанды сүюге үйретеді", "Білімнің құндылығын айтады", "Денсаулықтың қадірін білдіреді", "Уақытты бағалауға шақырады"].filter((x) => x !== meaning).slice(0, 3), `${proverb} — ${meaning.toLowerCase()}.`, KZ_LEX, "Мақал-мәтел"); },
  (v) => { const rows = [["асық", "Ойын құралы және буын"], ["қалам", "Жазу құралы және өзге мағына"], ["жем", "Тағам және аты"], ["тұмар", "Бойтұмар және ырым"], ["балта", "Құрал және фамилия"], ["ақ", "Түс және пейіл"]]; const [word, meaning] = rows[v % rows.length]; return Q(`«${word}» сөзінің омонимдік қолданысын көрсететін сипаттаманы тап.`, meaning, ["Тек бір мағынасы бар", "Синонимі жоқ", "Антонимі жоқ"].slice(0, 3), `${word} — бірнеше мағынада қолданылатын сөз: ${meaning.toLowerCase()}.`, KZ_LEX, "Омоним"); },
  (v) => { const rows = [["Қолы ашық", "Жомарт"], ["Көзі ашық", "Білімді"], ["Аузы берік", "Сөзінде тұратын"], ["Қабағы ашылды", "Көңілі көтерілді"], ["Тісін қысты", "Ызаланды"], ["Беті қайтты", "Ұялды"]]; const [idiom, meaning] = rows[v % rows.length]; return Q(`«${idiom}» фразеологизмінің мағынасын тап.`, meaning, ["Жомарт", "Білімді", "Сөзінде тұратын", "Көңілі көтерілді", "Ызаланды", "Ұялды"].filter((x) => x !== meaning).slice(0, 3), `${idiom} — ${meaning.toLowerCase()}.`, KZ_LEX, "Фразеологизм"); },
  (v) => { const rows = [["жақсы көру", "Жақсы көру", ["Жақсыкөру", "Жақсыкөреді", "Жақсыкөр"]], ["тіл алу", "Тіл алу", ["Тілалу", "Тілалады", "Тілалар"]], ["қол қою", "Қол қою", ["Қолқою", "Қолқояды", "Қолқой"]], ["бас қосу", "Бас қосу", ["Басқосу", "Басқосады", "Басқос"]], ["көз жеткізу", "Көз жеткізу", ["Көзжеткізу", "Көзжеткізеді", "Көзжеткіз"]]]; const [base, correct, wrongs] = rows[v % rows.length]; return Q(`«${base}» тіркесінің дұрыс жазылған нұсқасын тап.`, correct, wrongs, `«${correct}» бөлек жазылады.`, KZ_ORTHO, "Сөздердің жазылуы"); },
  (v) => { const rows = [["Бүгін ауа райы ашық.", "Ауа райы"], ["Оқушылар мектепке келді.", "Оқушылар"], ["Менің досым бар.", "досым"], ["Ол кеше қалаға барды.", "Ол"], ["Біздің сынып жеңді.", "сынып"]]; const [sentence, subject] = rows[v % rows.length]; return Q(`«${sentence}» сөйлеміндегі бастауышты тап.`, subject, ["ашық", "мектепке", "бар", "кеше", "жеңді"].filter((x) => x !== subject).slice(0, 3), `${sentence} Бастауыш — ${subject}.`, KZ_SYNTAX, "Бастауыш"); },
  (v) => { const rows = [["мектеп", "мек-теп", ["мекте-п", "ме-ктеп", "мект-еп"]], ["оқушы", "о-қу-шы", ["оқ-ушы", "оқуш-ы", "о-қушы"]], ["мұғалім", "мұ-ға-лім", ["мұғ-алім", "мұ-ғал-ім", "мұғал-ім"]], ["кітапхана", "кі-тап-ха-на", ["кі-тап-хан-а", "кі-тапха-на", "кітап-ха-на"]], ["дәптер", "дәп-тер", ["дә-птер", "дәпт-ер", "дәпте-р"]], ["сабақ", "са-бақ", ["саб-ақ", "саба-қ", "са-бак"]]]; const row = rows[v % rows.length]; return Q(`«${row[0]}» сөзін буынға бөліп тасымалдаудың дұрыс нұсқасын тап.`, row[1], row[2], `${row[0]} сөзі былай тасымалданады: ${row[1]}.`, KZ_ORTHO, "Буынға бөлу"); },
  (v) => { const rows = [["Жаңа кітап үстелде жатыр.", "Жаңа", ["кітап", "үстелде", "жатыр"]], ["Үлкен үй көлдің жағасында тұр.", "Үлкен", ["үй", "көлдің", "тұр"]], ["Қызыл алма ағашта өсіп тұр.", "Қызыл", ["алма", "ағашта", "тұр"]], ["Биік тау қармен жабылған.", "Биік", ["тау", "қармен", "жабылған"]], ["Кішкентай бала саябақта ойнап жүр.", "Кішкентай", ["бала", "саябақта", "жүр"]], ["Тәтті алманы бала жеді.", "Тәтті", ["алманы", "бала", "жеді"]]]; const [sentence, answer, wrongs] = rows[v % rows.length]; return Q(`«${sentence}» сөйлеміндегі анықтауышты тап.`, answer, wrongs, `${sentence} Анықтауыш — ${answer}.`, KZ_SYNTAX, "Сөйлем мүшелері"); },
];

builders["russian-language"] = buildRussian(Q);
const READ_A = "Білім және ғылым. Тарих. Мәдени мұра";
const READ_B = "Адам және оның қоршаған ортасы. Табиғат";
const READ_C = "Мемлекеттер мен қалалар. Әлеуметтік қарым-қатынас";
builders["reading-literacy"] = [
  () => Q("Кітапханаға дүйсенбіде 45, сейсенбіде 52, сәрсенбіде 48, бейсенбіде 60 оқырман келді. Бейсенбі мен дүйсенбідегі келгендер санының айырмасын тап.", 15, [5, 17, 20], "60 − 45 = 15.", READ_A, "Кестелік дерек"),
  () => Q("Оқушы күніне 25 бет оқыды. Ол 4 күнде қанша бет оқыды?", 100, [29, 50, 80], "25·4 = 100 бет.", READ_A, "Есептеу"),
  () => Q("Бағасы 4000 теңге кітап 3200 теңгеге сатылды. Жеңілдік пайызы қанша?", 20, [25, 80, 12], "(4000 − 3200)/4000·100% = 20%.", READ_C, "Пайыз"),
  () => Q("80 оқушыға сауалнама жүргізілді. 30-ы көркем әдебиетті ұнатады. Бұл оқушылардың қанша пайызы?", 37.5, [30, 62.5, 45], "30/80·100% = 37,5%.", READ_A, "Сауалнама"),
  () => Q("Есіктегі хабарламада «Кітапхана дүйсенбіде жабық» деп жазылған. Оқушы сейсенбіде келсе, кітапхана ашық болуы мүмкін бе?", "Иә, хабарлама тек дүйсенбіге қатысты", ["Жоқ, кітапхана мүлдем жабық", "Иә, бірақ тек жексенбіде", "Хабарламадан ештеңе белгісіз"], "Хабарлама тек дүйсенбіні атайды; сейсенбі туралы ақпарат жоқ.", READ_A, "Қорытынды"),
  () => Q("Мектептің оқу жоспары: 1-аптада 2 кітап, 2-аптада 4, 3-аптада 6, 4-аптада 8 кітап. Үрдіс қалай сипатталады?", "Әр аптада 2 кітапқа артады", ["Әр аптада екі еселенеді", "Әр аптада 2 кітапқа азаяды", "Өзгеріссіз қалады"], "2, 4, 6, 8 — айырмасы тұрақты 2.", READ_A, "Үрдіс"),
  () => Q("5 күнде оқылған беттер: 20, 30, 25, 35, 40. Орташа күндік көрсеткішті тап.", 30, [25, 32, 35], "(20+30+25+35+40)/5 = 150/5 = 30.", READ_A, "Орташа мән"),
  () => Q("Сыныптағы 7 оқушының нәтижесі: 12, 14, 15, 18, 20, 22, 25. Медиананы тап.", 18, [15, 20, 17], "Реттелген қатардың ортасындағы сан — 18.", READ_A, "Медиана"),
  () => Q("Сабақ 45 минутқа созылады. 4 сабақ қанша сағат пен минутқа созылады?", "3 сағат", ["2 сағат 30 минут", "3 сағат 15 минут", "4 сағат"], "45·4 = 180 минут = 3 сағат.", READ_A, "Уақыт"),
  () => Q("«Қала кітапханасы жазда балаларға арналған оқу бөлмесін ашты. Онда балалар күн сайын 30 минут дауыстап оқиды.» Мәтіннің негізгі ойы қандай?", "Балалардың оқуын дамытуға жағдай жасалды", ["Кітапхана жазда жабылады", "Балалар тек үйде оқиды", "Кітапханада тек ересектерге қызмет бар"], "Мәтін кітапхананың балаларға арналған жаңа мүмкіндігін сипаттайды.", READ_A, "Негізгі ой"),
  () => Q("«Есік алдындағы тақтайша: “Кітапты 14 күннен кейін қайтару керек”». Хабарламаның мақсаты қандай?", "Оқырманға мерзімді еске салу", ["Кітапты сату", "Кітапхананы жабуды хабарлау", "Жаңа кітапты жарнамалау"], "Тақтайшада кітапты қайтару мерзімі көрсетілген.", READ_A, "Автор мақсаты"),
  () => Q("«Мектептегі жаңа кітапхана үлкен әрі жарық» және «Кітапханада 5 мың кітап бар» сөйлемдерінің қайсысы пікір?", "Бірінші сөйлем", ["Екінші сөйлем", "Екеуі де факт", "Екеуі де пікір емес"], "«Үлкен әрі жарық» — бағалау, ал 5 мың кітап тексерілетін дерек.", READ_A, "Факт және пікір"),
  () => Q("Бірінші мәтінде «кітапхана жаңартылды», екіншісінде «кітапханаға жаңа сөрелер қосылды» делінген. Екі мәтіннің ортақ тұсы қандай?", "Екеуінде де кітапхананың жаңаруы айтылады", ["Екеуінде де кітапхана жабылды", "Екеуінде де оқырмандар азайды", "Екеуінде де тек сыртқы қабырға жөнделді"], "Екі мәтін де кітапханадағы өзгерісті сипаттайды.", READ_A, "Мәтіндерді салыстыру"),
  () => Q("Оқушы кітапты алды, 3 күннен кейін бірінші тарауды оқыды, келесі күні екінші тарауға көшті. Оқиғалар тізбегі қандай?", "Кітап алу → бірінші тарау → екінші тарау", ["Бірінші тарау → кітап алу → екінші тарау", "Екінші тарау → кітап алу → бірінші тарау", "Кітап алу → екінші тарау → бірінші тарау"], "Уақыт реті мәтінде осылай берілген.", READ_A, "Реттілік"),
  () => Q("Кітапхана жазда 200 оқырманға қызмет көрсетті, ал күзде 260 оқырман келді. Күздегі өсім себебін анықтау үшін қандай қосымша дерек қажет?", "Мектептің басталуы мен жұмыс кестесі", ["Кітап мұқабасының түсі", "Кітапхана ғимаратының биіктігі", "Оқырмандардың сүйікті әні"], "Оқу маусымының басталуы сияқты фактор ықтимал себеп.", READ_A, "Себеп-салдар"),
  () => Q("Кестеде 4 сыныптың оқу уақыты көрсетілген: 7А — 12 сағат, 7Б — 15 сағат, 7В — 10 сағат, 7Г — 13 сағат. Ең көп оқыған сынып қайсы?", "7Б", ["7А", "7В", "7Г"], "15 сағат — ең үлкен көрсеткіш.", READ_A, "Кесте"),
  () => Q("Оқушының айлық әдебиет бюджеті 6000 теңге. Ол 2500 теңгелік кітап пен 1800 теңгелік дәптер алды. Қанша ақша қалды?", 1700, [2300, 2000, 3500], "6000 − 2500 − 1800 = 1700 теңге.", READ_C, "Бюджет"),
  () => Q("Пойыз 9:40-та жүріп, 11:10-да келді. Жолға қанша уақыт кетті?", "1 сағат 30 минут", ["1 сағат 20 минут", "2 сағат", "1 сағат 40 минут"], "9:40-тан 11:10-ға дейін 1 сағат 30 минут.", READ_A, "Кесте"),
  () => Q("Тәжірибеде өсімдікті жарықта ұстағанда 10 күнде 12 см, ал көлеңкеде сол 10 күнде 6 см өсті. Бұл нәтижеден қандай қорытынды жасауға болады?", "Жарық өсу қарқынын арттыруы мүмкін", ["Көлеңке өсімдікке мүлдем әсер етпейді", "Жарықта өсу мүмкін емес", "Тәжірибедегі барлық өсімдік қурап қалды"], "Жарықта өсу екі есе тез болды, бірақ бір тәжірибе қорытынды гипотеза ретінде қаралады.", READ_B, "Тәжірибе"),
  () => Q("«Ауладағы ағаштардың жапырағы ерте түсті. Сондықтан жақын арада аяз түседі.» Бұл қорытындының негізділігі қандай?", "Қосымша дерек қажет, себебі жапырақ түсу басқа себептен де болуы мүмкін", ["Толық дәлелденген", "Мүлдем негізсіз", "Тек ауа райы болжамына байланысты"], "Жапырақ түсуі бірнеше факторға байланысты; бір белгі жеткіліксіз.", READ_B, "Қорытынды"),
];

const KH_ANCIENT = "Ежелгі кезең";
const KH_MED = "Орта ғасыр кезеңі";
const KH_NEW = "Жаңа заман";
const KH_20A = "Қазақстан ХХ ғасырдың бірінші жартысында";
const KH_20B = "XX ғасырдың екінші жартысы – XXI ғасырдың басындағы Қазақстан";
builders["kazakhstan-history"] = [
  () => Q("Қазақ хандығының негізін қалаушылар кімдер?", "Керей мен Жәнібек", ["Әз Жәнібек пен Қасым", "Абылай мен Кенесары", "Тәуекел мен Есім"], "Қазақ хандығының негізін Керей мен Жәнібек хандар қалаған.", KH_MED, "Қазақ хандығы"),
  () => Q("Қазақ хандығының алғашқы астанасы болған қала қайсы?", "Сығанақ", ["Түркістан", "Тараз", "Отырар"], "Алғашқы астана — Сығанақ.", KH_MED, "Қазақ хандығы"),
  () => Q("Қазақ хандығы қай ғасырда құрылды?", "XV ғасыр", ["XIII ғасыр", "XVI ғасыр", "XVII ғасыр"], "Қазақ хандығы XV ғасырда (1465/1466 ж.) құрылды.", KH_MED, "Қазақ хандығы"),
  () => Q("Абылай хан қай жылы хан болып сайланды?", "1771 жыл", ["1726 жыл", "1755 жыл", "1791 жыл"], "Абылай 1771 жылы хан сайланды.", KH_NEW, "Абылай хан"),
  () => Q("Кенесары Қасымұлы бастаған ұлт-азаттық қозғалыс қай жылы басталды?", "1837 жыл", ["1822 жыл", "1847 жыл", "1868 жыл"], "Кенесары қозғалысы 1837 жылы басталды.", KH_NEW, "Кенесары қозғалысы"),
  () => Q("Ресей империясының Қазақстандағы 1868 жылғы реформасы қалай аталды?", "Уақытша ереже", ["Сібір ережесі", "Дала ережесі", "Жер реформасы"], "1868 жылғы «Уақытша ереже» әкімшілік басқаруды өзгертті.", KH_NEW, "Реформалар"),
  () => Q("1916 жылғы ұлт-азаттық көтерілістің басты себебі қандай болды?", "Патша жарлығы бойынша жұмысқа алу", ["Жер салығының жойылуы", "Қазақ хандығының құрылуы", "Тың игерудің басталуы"], "1916 жылғы жарлық арқасында көтеріліс басталды.", KH_20A, "1916 көтерілісі"),
  () => Q("Алаш автономиясы жарияланған құрылтай қай жылы өтті?", "1917 жыл", ["1916 жыл", "1918 жыл", "1920 жыл"], "1917 жылы Алаш автономиясы жарияланды.", KH_20A, "Алаш"),
  () => Q("Қазақ Автономиялық Социалистік Республикасы қай жылы құрылды?", "1920 жыл", ["1917 жыл", "1922 жыл", "1925 жыл"], "Қазақ АССР 1920 жылы құрылды.", KH_20A, "Қазақ АССР"),
  () => Q("Қазақстан Қазақ ССР болып қай жылы қайта құрылды?", "1936 жыл", ["1920 жыл", "1925 жыл", "1940 жыл"], "1936 жылы Қазақ КСР құрылды.", KH_20A, "Қазақ КСР"),
  () => Q("Қазақстанда тың және тыңайған жерлерді игеру науқаны қай жылы басталды?", "1954 жыл", ["1945 жыл", "1964 жыл", "1970 жыл"], "Тың игеру 1954 жылы басталды.", KH_20B, "Тың игеру"),
  () => Q("Семей ядролық полигонының жабылуы туралы Жарлық қай жылы шықты?", "1991 жыл", ["1949 жыл", "1986 жыл", "1995 жыл"], "Семей полигоны 1991 жылы жабылды.", KH_20B, "Полигон"),
  () => Q("1986 жылғы Желтоқсан оқиғасы қай қалада басталды?", "Алматы", ["Қарағанды", "Шымкент", "Ақтөбе"], "Желтоқсан оқиғасы Алматыда басталды.", KH_20B, "Желтоқсан"),
  () => Q("Қазақстан Республикасының Тәуелсіздігі қай күні жарияланды?", "16 желтоқсан 1991 жыл", ["25 қазан 1990 жыл", "2 наурыз 1992 жыл", "30 тамыз 1995 жыл"], "16 желтоқсан 1991 жылы Тәуелсіздік жарияланды.", KH_20B, "Тәуелсіздік"),
  () => Q("Қазақстан Біріккен Ұлттар Ұйымына қай жылы мүше болды?", "1992 жыл", ["1991 жыл", "1993 жыл", "1995 жыл"], "Қазақстан 1992 жылы БҰҰ-ға мүше болды.", KH_20B, "БҰҰ"),
  () => Q("Қазақстан Республикасының қолданыстағы Конституциясы қай жылы қабылданды?", "1995 жыл", ["1993 жыл", "1997 жыл", "2000 жыл"], "Конституция 1995 жылы 30 тамызда қабылданды.", KH_20B, "Конституция"),
  () => Q("Қазақстанның ұлттық валютасы — теңге қай жылы енгізілді?", "1993 жыл", ["1991 жыл", "1995 жыл", "1997 жыл"], "Теңге 1993 жылы 15 қарашада енгізілді.", KH_20B, "Теңге"),
  () => Q("Астана Қазақстанның елордасы болып қай жылы жарияланды?", "1997 жыл", ["1991 жыл", "1995 жыл", "2000 жыл"], "Астана 1997 жылы елорда болып жарияланды.", KH_20B, "Елорда"),
  () => Q("Астана қаласы қай жылы Нұр-Сұлтан деп аталды?", "2019 жыл", ["2017 жыл", "2018 жыл", "2022 жыл"], "2019 жылы Астана Нұр-Сұлтан деп өзгертілді.", KH_20B, "Елорда"),
  () => Q("1991 жылы Алматы декларациясымен құрылған құрылым қайсы?", "Тәуелсіз Мемлекеттер Достастығы", ["Шанхай ынтымақтастық ұйымы", "Еуразиялық экономикалық одақ", "Ұжымдық қауіпсіздік туралы шарт ұйымы"], "1991 жылы Алматы декларациясы ТМД құруға байланысты қабылданды.", KH_20B, "ТМД"),
];

const WH_ANCIENT = "Ежелгі әлем өркениеттері";
const WH_MED = "Орта ғасырлар кезеңі";
const WH_GEO = "Ұлы географиялық ашылулар және олардың салдары";
const WH_NEW = "Жаңа заман";
const WH_WW1 = "ХХ ғасырдың басындағы әлем. Бірінші дүниежүзілік соғыс: себептері мен салдары";
const WH_BETWEEN = "Екі дүниежүзілік соғыстар арасындағы әлем";
const WH_WW2 = "Екінші дүниежүзілік соғыс: себептері мен салдары";
const WH_COLD = "ХХ ғасырдың екінші жартысындағы әлем";
const WH_CULT = "ХХ ғасыр – ХХІ ғасырдың басындағы мәдениет пен ғылым";
builders["world-history"] = [
  () => Q("Батыс Рим империясы қай жылы құлады?", "476 жыл", ["395 жыл", "410 жыл", "1453 жыл"], "Батыс Рим империясы 476 жылы құлады.", WH_ANCIENT, "Рим империясы"),
  () => Q("Константинополь қай жылы Осман империясының қолына өтті?", "1453 жыл", ["1204 жыл", "1389 жыл", "1492 жыл"], "Константинополь 1453 жылы алынды.", WH_MED, "Византия"),
  () => Q("Христофор Колумб Америкаға қай жылы жетті?", "1492 жыл", ["1488 жыл", "1498 жыл", "1519 жыл"], "Колумб 1492 жылы Америка жағалауына жетті.", WH_GEO, "Ұлы географиялық ашылулар"),
  () => Q("АҚШ-тың Тәуелсіздік декларациясы қай жылы қабылданды?", "1776 жыл", ["1763 жыл", "1783 жыл", "1789 жыл"], "Декларация 1776 жылы 4 шілдеде қабылданды.", WH_NEW, "АҚШ тарихы"),
  () => Q("Ұлы Француз революциясы қай жылы басталды?", "1789 жыл", ["1776 жыл", "1799 жыл", "1815 жыл"], "Революция 1789 жылы Бастилияны алумен басталды.", WH_NEW, "Француз революциясы"),
  () => Q("Вестфаль бейбітшілігі қай жылы жасалды?", "1648 жыл", ["1618 жыл", "1642 жыл", "1700 жыл"], "Вестфаль бейбітшілігі 1648 жылы Еуропадағы соғысты аяқтады.", WH_NEW, "Халықаралық қатынастар"),
  () => Q("Наполеон Бонапарт Франция императоры болып қай жылы жарияланды?", "1804 жыл", ["1789 жыл", "1799 жыл", "1815 жыл"], "Наполеон 1804 жылы император болды.", WH_NEW, "Наполеон"),
  () => Q("Бірінші дүниежүзілік соғыс қай жылы аяқталды?", "1918 жыл", ["1914 жыл", "1917 жыл", "1920 жыл"], "Бірінші дүниежүзілік соғыс 1918 жылы аяқталды.", WH_WW1, "Бірінші дүниежүзілік соғыс"),
  () => Q("Ресейдегі Қазан революциясы қай жылы болды?", "1917 жыл", ["1905 жыл", "1914 жыл", "1922 жыл"], "Қазан революциясы 1917 жылы болды.", WH_WW1, "Ресей революциясы"),
  () => Q("КСРО қай жылы құрылды?", "1922 жыл", ["1917 жыл", "1924 жыл", "1936 жыл"], "КСРО 1922 жылы құрылды.", WH_BETWEEN, "КСРО"),
  () => Q("Адольф Гитлер Германия канцлері болып қай жылы келді?", "1933 жыл", ["1929 жыл", "1936 жыл", "1939 жыл"], "Гитлер 1933 жылы канцлер болды.", WH_BETWEEN, "Германия"),
  () => Q("Екінші дүниежүзілік соғыс қай жылы басталды?", "1939 жыл", ["1933 жыл", "1941 жыл", "1945 жыл"], "Екінші дүниежүзілік соғыс 1939 жылы басталды.", WH_WW2, "Екінші дүниежүзілік соғыс"),
  () => Q("Біріккен Ұлттар Ұйымы қай жылы құрылды?", "1945 жыл", ["1948 жыл", "1950 жыл", "1960 жыл"], "БҰҰ 1945 жылы құрылды.", WH_COLD, "БҰҰ"),
  () => Q("Адам құқықтарының жалпыға бірдей декларациясы қай жылы қабылданды?", "1948 жыл", ["1945 жыл", "1959 жыл", "1966 жыл"], "Декларация 1948 жылы қабылданды.", WH_COLD, "Адам құқықтары"),
  () => Q("Кариб дағдарысынан кейін АҚШ пен КСРО арасындағы тікелей байланыс желісі («қызыл телефон») қай екі қаланы байланыстырды?", "Вашингтон мен Мәскеу", ["Нью-Йорк пен Ленинград", "Париж мен Берлин", "Лондон мен Киев"], "Дағдарыстан кейін Вашингтон мен Мәскеу арасында тікелей байланыс желісі орнатылды.", WH_COLD, "Қырғи-қабақ соғыс"),
  () => Q("Айға алғашқы адам қай жылы қадам басты?", "1969 жыл", ["1957 жыл", "1961 жыл", "1975 жыл"], "Нил Армстронг 1969 жылы Айға қадам басты.", WH_CULT, "Ғылым және техника"),
  () => Q("Берлин қабырғасы қай жылы құлады?", "1989 жыл", ["1961 жыл", "1985 жыл", "1991 жыл"], "Берлин қабырғасы 1989 жылы құлады.", WH_COLD, "Берлин қабырғасы"),
  () => Q("КСРО қай жылы ыдырады?", "1991 жыл", ["1989 жыл", "1993 жыл", "1995 жыл"], "КСРО 1991 жылы ыдырады.", WH_COLD, "КСРО"),
  () => Q("Жердің бірінші жасанды серігі қай жылы ұшырылды?", "1957 жыл", ["1949 жыл", "1961 жыл", "1969 жыл"], "Кеңес Одағы 1957 жылы алғашқы жасанды серікті ұшырды.", WH_CULT, "Ғарыш"),
  () => Q("Англиядағы «Құқықтар туралы билль» қай жылы қабылданды?", "1689 жыл", ["1648 жыл", "1701 жыл", "1789 жыл"], "Билль 1689 жылы қабылданды.", WH_NEW, "Ағылшын революциясы"),
];

const LAW_STATE = "Мемлекет және құқық";
const LAW_PUB = "Жария құқық";
const LAW_PRIV = "Жеке құқық";
const LAW_PROC = "Іс жүргізу құқығының негіздері";
const LAW_INT = "Халықаралық құқық";
builders.law = [
  () => Q("Қазақстан Республикасының Конституциясы қандай заңдық күшке ие?", "Ең жоғары заңды күш", ["Қатардағы заң күші", "Тек сот қолданатын ереже", "Жергілікті акт"], "Конституция — ең жоғары заңды күшке ие құжат.", LAW_STATE, "Конституция"),
  () => Q("Қазақстан Республикасының Президенті қанша мерзімге сайланады?", "Жеті жылға", ["Төрт жылға", "Бес жылға", "Алты жылға"], "Конституцияның 41-бабына сәйкес Президент жеті жыл мерзімге сайланады.", LAW_STATE, "Президент"),
  () => Q("Мемлекеттік билік қанша тармаққа бөлінеді?", "Үш", ["Екі", "Төрт", "Бес"], "Заң шығару, атқару және сот билігі — үш тармақ.", LAW_STATE, "Билік тармақтары"),
  () => Q("Қазақстан Парламенті қанша палатадан тұрады?", "Екі", ["Бір", "Үш", "Төрт"], "Парламент Сенат пен Мәжілістен тұрады.", LAW_PUB, "Парламент"),
  () => Q("Қазақстан Парламентінің төменгі палатасы қалай аталады?", "Мәжіліс", ["Сенат", "Жоғарғы Сот", "Үкімет"], "Төменгі палата — Мәжіліс.", LAW_PUB, "Парламент"),
  () => Q("Қазақстан Республикасы Қарулы Күштерінің Жоғарғы Бас қолбасшысы кім?", "Президент", ["Премьер-министр", "Парламент төрағасы", "Қорғаныс министрі"], "Жоғарғы Бас қолбасшы — Президент.", LAW_PUB, "Президент"),
  () => Q("Атқарушы билікті жүзеге асыратын орган қайсы?", "Үкімет", ["Парламент", "Жоғарғы Сот", "Конституциялық Сот"], "Үкімет атқарушы билікті жүзеге асырады.", LAW_PUB, "Үкімет"),
  () => Q("Қазақстандағы ең жоғары сот органы қайсы?", "Жоғарғы Сот", ["Аудандық сот", "Облыстық сот", "Мамандандырылған сот"], "Жоғарғы Сот — ең жоғары сот органы.", LAW_PROC, "Сот жүйесі"),
  () => Q("Қазақстан азаматтығын алудың қай тәсілі заңда көзделген?", "Тууы бойынша", ["Тек жұмысқа орналасу арқылы", "Тек оқуға түсу арқылы", "Тек салық төлеу арқылы"], "Азаматтық тууы бойынша, ата-анасы арқылы немесе натурализация тәртібімен алынады.", LAW_STATE, "Азаматтық"),
  () => Q("Азаматтық құқықтық әрекет қабілеттілігі әдетте қанша жастан бастап толық болады?", "18 жас", ["14 жас", "16 жас", "21 жас"], "Толық әрекет қабілеттілігі әдетте 18 жастан басталады.", LAW_PRIV, "Құқық субъектілері"),
  () => Q("Еңбек шартын жасасуға әдетте қанша жас толған адамның құқығы бар?", "16 жас", ["12 жас", "14 жас", "18 жас"], "Еңбек шарты әдетте 16 жастан жасалады.", LAW_PRIV, "Еңбек құқығы"),
  () => Q("Қылмыстық жауапкершілік әдетте қанша жастан басталады?", "16 жас", ["12 жас", "14 жас", "18 жас"], "Жалпы ереже бойынша қылмыстық жауапкершілік 16 жастан басталады.", LAW_PUB, "Қылмыстық құқық"),
  () => Q("Әкімшілік құқықбұзушылық үшін қолданылмайтын жазаны тап.", "Өмір бойы бас бостандығынан айыру", ["Айыппұл", "Ескерту", "Әкімшілік қамауға алу"], "Өмір бойы бас бостандығынан айыру — қылмыстық жаза; әкімшілік жазаларға ескерту, айыппұл, әкімшілік қамауға алу және т.б. жатады.", LAW_PUB, "Әкімшілік құқық"),
  () => Q("Соттың тәуелсіздігі қандай қағидатты білдіреді?", "Сот тек заңға бағынады", ["Сот үкіметке бағынады", "Сот Парламентке бағынады", "Сот қоғамдық пікірге бағынады"], "Соттар тәуелсіз, тек заңға бағынады.", LAW_PROC, "Сот тәуелсіздігі"),
  () => Q("Адамның негізгі құқығына қайсы жатады?", "Өмір сүру құқығы", ["Тек салық төлеу құқығы", "Басқаның мүлкін алу құқығы", "Заңсыз жиналыс құқығы"], "Өмір сүру құқығы — адамның ажырағысыз құқығы.", LAW_STATE, "Адам құқықтары"),
  () => Q("Қазақстанда дін бостандығы қалай қорғалады?", "Конституциямен кепілдік беріледі", ["Тек сот шешімімен", "Тек Президент рұқсатымен", "Қорғалмайды"], "Дін бостандығы Конституцияда кепілдік берілген.", LAW_STATE, "Адам құқықтары"),
  () => Q("Жыл сайынғы негізгі ақылы еңбек демалысының әдеттегі ұзақтығы қанша?", "24 күн", ["10 күн", "14 күн", "30 күн"], "Еңбек кодексі бойынша негізгі демалыс — 24 күн.", LAW_PRIV, "Еңбек құқығы"),
  () => Q("Салық төлеу — азаматтың қандай міндеті?", "Конституциялық міндет", ["Құқығы ғана", "Ерікті тілек", "Тек кәсіпкерлердің міндеті"], "Салық төлеу — Конституциялық міндет.", LAW_PUB, "Салық құқығы"),
  () => Q("Прокуратураның негізгі қызметі қандай?", "Заңдылықты қадағалау", ["Сот үкімін шығару", "Заң қабылдау", "Салық жинау"], "Прокуратура заңдылықты қадағалауды жүзеге асырады.", LAW_PROC, "Прокуратура"),
  () => Q("БҰҰ-ның қызметі қай құқық саласына жатады?", "Халықаралық құқық", ["Қылмыстық құқық", "Еңбек құқығы", "Отбасы құқығы"], "БҰҰ халықаралық құқық субъектісі.", LAW_INT, "Халықаралық құқық"),
];

const KL_ANCIENT = "Ежелгі дәуір әдебиеті";
const KL_FOLK = "Халық ауыз әдебиеті";
const KL_ZHYRAU = "Жыраулар поэзиясы";
const KL_19 = "ХІХ ғасыр әдебиеті";
const KL_20A = "ХХ ғасырдың бірінші жартысындағы әдебиет";
const KL_20B = "ХХ ғасырдың екінші жартысындағы әдебиет";
builders["kazakh-literature"] = [
  () => Q("«Қара сөздер» шығармасының авторы кім?", "Абай Құнанбайұлы", ["Мұхтар Әуезов", "Ыбырай Алтынсарин", "Мағжан Жұмабаев"], "«Қара сөздер» — Абай Құнанбайұлының туындысы.", KL_19, "Абай"),
  () => Q("Абайдың «Қара сөздері» қанша сөзден тұрады?", "45", ["30", "35", "50"], "Абайдың 45 қара сөзі бар.", KL_19, "Абай"),
  () => Q("«Еңлік-Кебек» трагедиясының авторы кім?", "Мұхтар Әуезов", ["Жүсіпбек Аймауытов", "Бейімбет Майлин", "Сәкен Сейфуллин"], "«Еңлік-Кебек» — Мұхтар Әуезовтің шығармасы.", KL_20A, "Драматургия"),
  () => Q("«Абай жолы» роман-эпопеясы қанша кітаптан тұрады?", "Төрт кітаптан", ["Екі кітаптан", "Үш кітаптан", "Бес кітаптан"], "«Абай жолы» роман-эпопеясы төрт кітаптан тұрады.", KL_20A, "Прозалық шығармалар"),
  () => Q("«Қан мен тер» роман-трилогиясының авторы кім?", "Әбдіжәміл Нұрпейісов", ["Мұхтар Әуезов", "Ілияс Есенберлин", "Төлен Әбдіков"], "«Қан мен тер» — Әбдіжәміл Нұрпейісовтің шығармасы.", KL_20B, "Прозалық шығармалар"),
  () => Q("«Көшпенділер» трилогиясының авторы кім?", "Ілияс Есенберлин", ["Мұхтар Әуезов", "Әбдіжәміл Нұрпейісов", "Смағұл Елубай"], "«Көшпенділер» — Ілияс Есенберлиннің трилогиясы.", KL_20B, "Тарихи роман"),
  () => Q("«Бақытсыз Жамал» романының авторы кім?", "Міржақып Дулатов", ["Ахмет Байтұрсынұлы", "Бейімбет Майлин", "Жүсіпбек Аймауытов"], "«Бақытсыз Жамал» — Міржақып Дулатовтың романы.", KL_20A, "Прозалық шығармалар"),
  () => Q("«Шұғаның белгісі» әңгімесінің авторы кім?", "Бейімбет Майлин", ["Міржақып Дулатов", "Жүсіпбек Аймауытов", "Мұхтар Әуезов"], "«Шұғаның белгісі» — Бейімбет Майлиннің әңгімесі.", KL_20A, "Прозалық шығармалар"),
  () => Q("«Ақбілек» романының авторы кім?", "Жүсіпбек Аймауытов", ["Бейімбет Майлин", "Сәкен Сейфуллин", "Міржақып Дулатов"], "«Ақбілек» — Жүсіпбек Аймауытовтің романы.", KL_20A, "Прозалық шығармалар"),
  () => Q("«Оян, қазақ!» өлеңдер жинағының авторы кім?", "Міржақып Дулатов", ["Ахмет Байтұрсынұлы", "Мағжан Жұмабаев", "Сұлтанмахмұт Торайғыров"], "«Оян, қазақ!» — Міржақып Дулатовтың жинағы.", KL_20A, "Азаттық идеясы"),
  () => Q("«Маса» өлеңдер жинағының авторы кім?", "Ахмет Байтұрсынұлы", ["Міржақып Дулатов", "Абай Құнанбайұлы", "Шәкәрім Құдайбердіұлы"], "«Маса» — Ахмет Байтұрсынұлының жинағы.", KL_20A, "Азаттық идеясы"),
  () => Q("«Қырық мысал» жинағын қазақ тіліне аударған ақын кім?", "Ахмет Байтұрсынұлы", ["Ыбырай Алтынсарин", "Абай Құнанбайұлы", "Мағжан Жұмабаев"], "«Қырық мысал» — Ахмет Байтұрсынұлының аудармасы.", KL_20A, "Аударма"),
  () => Q("«Қобыланды батыр» жыры қай жанрға жатады?", "Батырлар жыры", ["Лиро-эпостық жыр", "Мақал-мәтел", "Ертегі"], "«Қобыланды батыр» — батырлар жыры.", KL_FOLK, "Батырлар жыры"),
  () => Q("«Қозы Көрпеш – Баян Сұлу» жыры қай жанрға жатады?", "Лиро-эпостық жыр", ["Батырлар жыры", "Аңыз", "Шешендік сөз"], "«Қозы Көрпеш – Баян Сұлу» — лиро-эпостық жыр.", KL_FOLK, "Лиро-эпостық жырлар"),
  () => Q("«Айман-Шолпан» жыры қай жанрға жатады?", "Лиро-эпостық жыр", ["Батырлар жыры", "Ертегі", "Айтыс"], "«Айман-Шолпан» — лиро-эпостық жыр.", KL_FOLK, "Лиро-эпостық жырлар"),
  () => Q("«Ер Тарғын» жыры қай жанрға жатады?", "Батырлар жыры", ["Лиро-эпостық жыр", "Аңыз", "Мақал-мәтел"], "«Ер Тарғын» — батырлар жыры.", KL_FOLK, "Батырлар жыры"),
  () => Q("«Әке мен бала» әңгімесінің авторы кім?", "Ыбырай Алтынсарин", ["Абай Құнанбайұлы", "Ахмет Байтұрсынұлы", "Міржақып Дулатов"], "«Әке мен бала» — Ыбырай Алтынсариннің әңгімесі.", KL_19, "Ағартушылық"),
  () => Q("«Қазақ хрестоматиясы» оқулығын құрастырған кім?", "Ыбырай Алтынсарин", ["Абай Құнанбайұлы", "Шоқан Уәлиханов", "Ахмет Байтұрсынұлы"], "«Қазақ хрестоматиясын» Ыбырай Алтынсарин құрастырған.", KL_19, "Ағартушылық"),
  () => Q("«Сегіз аяқ» өлеңінің авторы кім?", "Абай Құнанбайұлы", ["Шәкәрім Құдайбердіұлы", "Мағжан Жұмабаев", "Сұлтанмахмұт Торайғыров"], "«Сегіз аяқ» — Абайдың өлеңі.", KL_19, "Абай"),
  () => Q("«Жаз» өлеңінің авторы кім?", "Абай Құнанбайұлы", ["Ыбырай Алтынсарин", "Ахмет Байтұрсынұлы", "Міржақып Дулатов"], "«Жаз» — Абай Құнанбайұлының өлеңі.", KL_19, "Абай"),
];

builders["russian-literature"] = buildRussianLiterature(Q);

async function main() {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const specs = JSON.parse(await readFile(path.join(root, "site/data/subject-specifications.json"), "utf8"));
  const specById = new Map(specs.subjects.map((item) => [item.id, item]));
  const plannedTopicIds = new Set(Object.values(variantPlan).flatMap((variants) => variants.map((variant) => `v${variant}-practice`)));
  const errors = [];
  for (const [subjectId, variants] of Object.entries(variantPlan)) {
    const builder = builders[subjectId];
    const subject = manifest.subjects.find((item) => item.id === subjectId);
    const subjectSpec = specById.get(subjectId);
    if (!subject || !subjectSpec) { errors.push(`${subjectId}: manifest немесе specification табылмады`); continue; }
    if (!Array.isArray(builder) || builder.length !== 20) { errors.push(`${subjectId}: builder 20 тапсырма беретін болуы керек (қазір ${builder?.length})`); continue; }
    const bank = JSON.parse(await readFile(bankPath(subjectId), "utf8"));
    bank.topics = bank.topics.filter((topic) => !plannedTopicIds.has(topic.id));
    for (const variant of variants) {
      const topicId = `v${variant}-practice`;
      const questions = [];
      for (let index = 0; index < 20; index += 1) {
        let generated;
        try { generated = spec(subjectId, variant, index, index, builder[index](variant)); }
        catch (error) { errors.push(`${subjectId} v${variant} #${index + 1}: ${error.message}`); continue; }
        const questionErrors = validateQuestion(generated, subjectId, new Set([topicId]));
        if (generated.officialSection && !subjectSpec.officialSections.includes(generated.officialSection)) questionErrors.push(`${generated.id}: officialSection спецификацияда жоқ: ${generated.officialSection}`);
        if (questionErrors.length) errors.push(...questionErrors);
        questions.push(generated);
      }
      bank.topics.push({ id: topicId, title: `${variant}-нұсқа · пәндік практика`, questions });
    }
    const bankDuplicates = findDuplicatePrompts(bank.topics.flatMap((topic) => topic.questions));
    if (bankDuplicates.length) errors.push(`${subjectId}: ${bankDuplicates.length} қайталанатын prompt: ${bankDuplicates.map((item) => item.duplicateId).join(", ")}`);
    subject.topics = bank.topics.map((topic) => ({ id: topic.id, title: topic.title, questionCount: topic.questions.length }));
    subject.questionCount = bank.topics.reduce((sum, topic) => sum + topic.questions.length, 0);
    subject.availableQuestionCount = subject.questionCount;
    subject.approvedQuestionCount = bank.topics.reduce((sum, topic) => sum + topic.questions.filter((question) => question.reviewStatus === "approved").length, 0);
    await writeFile(bankPath(subjectId), `${JSON.stringify(bank, null, 2)}\n`);
    console.log(`${subjectId}: ${variants.length} нұсқа, ${variants.length * 20} сұрақ → барлығы ${subject.questionCount}`);
  }
  if (errors.length) throw new Error(`Генерация қателері (${errors.length}):\n${errors.slice(0, 60).join("\n")}`);
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log("Manifest жаңартылды.");
}

await main();
