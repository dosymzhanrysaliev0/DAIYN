import { comparableFullExamAttempts, progressSeries, attemptComparisonKey, buildAdaptivePlan, preparePersonalQuestions, prepareQuickPracticeQuestions, diagnosticLevel, prepareTestQuestions, prepareFullExamQuestions, preparePracticeQuestions, isValidPracticeSelection, scoreTest, findDuplicatePrompts, validateQuestion, resolvePracticeMode, isPrivateExamPreview, getMatchingOptions, getWeakTopics, scheduleSpacedReview, validateExamConfiguration, shuffle } from "./core.js?v=20";
import { isDateKey, isValidWeeklyMinutes, clearSavedProgress, emptyProgress, exportSavedProgress, importSavedProgress, loadSavedProgress, normalizeProgress, saveSavedProgress } from "./progress-store.js?v=17";

const app = document.querySelector("#app");
const questionCache = new Map();
const variantCache = new Map();
let manifest = null;
let examConfig = null;
let subjects = [];
let mandatorySubjectIds = [];
let comboPairs = [];
let subjectById = new Map();
let practiceVariantsBySubject = new Map();
let localDevelopment = false;
let modalTrigger = null;
let renderedView = "";
let libraryStatus = "idle";
let studyBookByTopic = new Map();
let resultReaderReturn = null;
let historyEvents = null;
let historyRequest = null;
let historyQuizQuestions = null;
const historyAnswerOptions = new Map();
const historyPageSize = 30;
const historyQuizSize = 10;
const PREVIEW_ACCOUNT_KEY = "daiyn-preview-account";
const previewAccountMethods = { google: "Google", email: "электрондық пошта" };
let previewAccountMethod = "";

function setPreviewAccount(method) {
  previewAccountMethod = method;
  state.authDeleteConfirm = false;
  try {
    if (method) sessionStorage.setItem(PREVIEW_ACCOUNT_KEY, method);
    else sessionStorage.removeItem(PREVIEW_ACCOUNT_KEY);
  } catch { /* The preview can still be used in tabs with storage disabled. */ }
}

const materials = [
  { id: "math", subject: "Математикалық сауаттылық", title: "Пайыз бен пропорция", tag: "Қысқа конспект", icon: "%", time: "5 мин", intro: "Пайызды табу, бөлікті есептеу және күнделікті есептерге қолдану.", sections: ["1% дегеніміз — санның жүзден бір бөлігі. Мысалы, 800-дің 1%-ы: 800 ÷ 100 = 8.", "Санның p%-ын табу: санды p-ға көбейтіп, 100-ге бөл. 800-дің 15%-ы: 800 × 15 ÷ 100 = 120.", "Жеңілдіктен кейінгі баға = бастапқы баға − жеңілдік сомасы. Баға 20% арзандаса, жаңа баға бастапқының 80%-ы болады."], check: "Өзіңді тексер: 2 000 ₸-нің 10%-ы қанша?" },
  { id: "history", subject: "Қазақстан тарихы", title: "Қазақстан тарихындағы негізгі кезеңдер", tag: "Уақыт сызығы", icon: "⌁", time: "7 мин", intro: "Оқиғаларды жеке жаттаудан гөрі кезеңмен байланыстырып есте сақта.", sections: ["Ежелгі кезең: сақ, үйсін, қаңлы және ғұн бірлестіктері.", "Орта ғасырлар: түркі мемлекеттері, Қарахан мемлекеті, Қыпшақ даласы, Алтын Орда және Қазақ хандығы.", "Жаңа және қазіргі кезең: Ресей империясы құрамындағы өзгерістер, Алаш қозғалысы, кеңестік дәуір, тәуелсіз Қазақстан."], check: "Өзіңді тексер: Қазақ хандығының негізін қалаған екі ханды ата." },
  { id: "biology", subject: "Биология", title: "Жасушаға шолу", tag: "Қысқа конспект", icon: "◉", time: "6 мин", intro: "Жасуша — тірі ағзаның құрылымдық және қызметтік бірлігі.", sections: ["Жасуша мембранасы заттардың кіруі мен шығуын реттейді.", "Ядро тұқым қуалайтын ақпаратты сақтайды және жасуша әрекетін басқарады.", "Митохондрия энергия түзуге, рибосома нәруыз синтезіне қатысады. Өсімдік жасушасындағы хлоропласт фотосинтез жүргізеді."], check: "Өзіңді тексер: нәруыз қай органоидта синтезделеді?" },
  { id: "chemistry", subject: "Химия", title: "Зат мөлшері және формула", tag: "Қысқа конспект", icon: "⚗", time: "6 мин", intro: "Есепті бастамас бұрын берілген шамаларды және олардың өлшем бірлігін жаз.", sections: ["Зат мөлшері n мольмен өлшенеді. Бөлшек саны N = n × Nₐ формуласымен табылады.", "Молярлық масса M — бір моль заттың массасы. Масса m = n × M.", "Реакция теңдеуін теңестіріп, коэффициенттер арқылы заттардың мольдік қатынасын тап."], check: "Өзіңді тексер: 2 моль судың молярлық массасын ескеріп, массасын қалай табасың?" },
  { id: "reading", subject: "Оқу сауаттылығы", title: "Мәтінді талдаудың үш қадамы", tag: "Оқу әдісі", icon: "¶", time: "4 мин", intro: "Алдымен сұрақты түсін, содан кейін мәтіннен дәлел ізде.", sections: ["Сұрақтағы тірек сөздерді белгіле: себеп, мақсат, қорытынды, автор пікірі.", "Мәтіннің тиісті бөлігін қайта оқып, жауапты дәлелдейтін сөйлемді тап.", "Өз біліміңмен толықтырып жібермей, тек мәтінде берілген ақпаратқа сүйен."], check: "Өзіңді тексер: автордың пікірін дәлелденген деректен қалай ажыратасың?" },
  { id: "physics", subject: "Физика", title: "Қозғалыс пен күш формулалары", tag: "Формула парағы", icon: "∑", time: "5 мин", intro: "Формула қолданарда шамалардың өлшем бірліктерін бір жүйеге келтір.", sections: ["Бірқалыпты қозғалыста v = s/t, сондықтан s = vt.", "Тұрақты үдеуде v = v₀ + at, ал орын ауыстыру Δx = v₀t + at²/2. Нәтижелік күш: F = ma.", "Ом заңы: U = IR. Кернеу вольтпен, ток ампермен, кедергі оммен өлшенеді."], check: "Өзіңді тексер: 12 В кернеу мен 3 Ом кедергі болса, ток күші неше ампер?" },
  { id: "english", subject: "Ағылшын тілі", title: "Present tenses және сөз тіркесі", tag: "Грамматика", icon: "A", time: "6 мин", intro: "Уақыт мәні мен іс-әрекет түрін ажыратып, сөйлемдегі форманы таңда.", sections: ["Present Simple — тұрақты әдет немесе факті: I study every day.", "Present Continuous — сөйлеп тұрған сәттегі әрекет: I am studying now.", "Present Perfect — өткен тәжірибе мен қазіргі нәтиже байланысы: I have studied this lesson.", "Present Perfect формасы: have/has + етістіктің үшінші формасы. Дұрыс етістікке әдетте -ed жалғанады."], check: "Өзіңді тексер: «Мен қазір оқып жатырмын» ағылшын тілінде қалай?" },
];

const topicFlashcards = [
  { topic: "Математика", prompt: "√(a²) неге тең?", answer: "√(a²) = |a|" },
  { topic: "Физика", prompt: "Ньютонның екінші заңы?", answer: "F = ma" },
  { topic: "Химия", prompt: "Мольдік зат мөлшері қай формуламен есептеледі?", answer: "n = m/M" },
  { topic: "Математика", prompt: "Тік төртбұрыш ауданы?", answer: "S = ab" },
  { topic: "Қазақстан тарихы", prompt: "Қазақ хандығы қай ғасырда құрылды?", answer: "XV ғасыр" },
  { topic: "Ағылшын тілі", prompt: "Present Perfect құрылысы?", answer: "have/has + үшінші форма" },
  { topic: "Биология", prompt: "Эукариот жасушасында аэробты тыныс алудың негізгі кезеңдері қай органоидта жүреді?", answer: "Митохондрия" },
  { topic: "Математика", prompt: "Квадрат теңдеудің дискриминанты қалай табылады?", answer: "D = b² − 4ac" },
  { topic: "География", prompt: "1:50 000 масштабында картадағы 2 см жерде неше километр болады?", answer: "1 км" },
  { topic: "Қазақ тілі", prompt: "«Кітап — білім көзі» сөйлемінде сызықша неге қойылған?", answer: "Бастауыш пен баяндауыш атау тұлғалы зат есімнен жасалған." },
  { topic: "Дүниежүзі тарихы", prompt: "Тимбукту мен Дженнені алған Сонгай билеушісі кім?", answer: "Сунни Әли" },
  { topic: "Информатика", prompt: "Әдепкі csv.reader алғашқы нөлі бар 07 өрісін қандай типте береді?", answer: "str. 07 мәтін күйінде сақталады." },
  { topic: "Математикалық сауаттылық", prompt: "Баға 20% төмендеді. Жаңа баға бастапқының неше пайызы?", answer: "80%" },
  { topic: "Оқу сауаттылығы", prompt: "Мәтіннің негізгі ойын іздегенде бірінші дереккөз қандай?", answer: "Мәтіннің өзіндегі қайталанатын ойлар мен оларды жинақтайтын сөйлемдер." },
  { topic: "Құқық негіздері", prompt: "Адам құқықтарының жалпыға бірдей декларациясында адамды мәжбүрлеп бірлестік мүшесі етуге бола ма?", answer: "Болмайды. 20-баптың 2-тармағы мәжбүрлеуге тыйым салады." },
  { topic: "Қазақ әдебиеті", prompt: "Лирикалық шығармадағы сезім иесін қалай атаймыз?", answer: "Лирикалық кейіпкер. Оны шығарманың авторымен автоматты түрде теңестірмейміз." },
  { topic: "Орыс тілі", prompt: "Где ставится запятая в предложении «Вероятно поезд задержится»?", answer: "После вводного слова: «Вероятно, поезд задержится»." },
  { topic: "Орыс әдебиеті", prompt: "Как называется резкое противопоставление образов или реплик?", answer: "Антитеза. Это приём художественного контраста." },
  { topic: "Математика", prompt: "Параллель түзулерді қиюшы қиғанда сәйкес бұрыштар неге тең?", answer: "Сәйкес бұрыштар тең." },
  { topic: "Математика", prompt: "Үшбұрыштың ішкі бұрыштарының қосындысы?", answer: "180°." },
  { topic: "Математикалық сауаттылық", prompt: "Орташа арифметикалық қалай табылады?", answer: "Барлық мәндер қосындысын мәндер санына бөлу." },
  { topic: "Математикалық сауаттылық", prompt: "Жеңілдікке дейінгі баға 1000 ₸, жеңілдік 20%. Жаңа баға?", answer: "800 ₸." },
  { topic: "Оқу сауаттылығы", prompt: "Негізгі ой мен тақырыптың айырмасы?", answer: "Тақырып — не туралы, негізгі ой — автор сол туралы не айтады." },
  { topic: "Оқу сауаттылығы", prompt: "Екі мәтінді салыстыруда бірінші қадам?", answer: "Салыстыру критериін — мақсат, аудитория, дерек немесе қорытынды — таңдау." },
  { topic: "Қазақстан тарихы", prompt: "Себеп пен салдар айырмашылығы?", answer: "Себеп оқиғаға алып келді, салдар — оқиғадан туындаған өзгеріс." },
  { topic: "Қазақстан тарихы", prompt: "Семей полигоны қашан жабылды?", answer: "1991 жылғы 29 тамызда." },
  { topic: "Физика", prompt: "Қарама-қарсы бағыттағы тең күштердің тең әсерлі күші?", answer: "Нөлге тең." },
  { topic: "Физика", prompt: "v-t графигінің астындағы аудан нені береді?", answer: "Орын ауыстыруды." },
  { topic: "Химия", prompt: "n = m/M формуласының мағынасы?", answer: "Зат мөлшерін масса мен молярлық масса арқылы табу." },
  { topic: "Химия", prompt: "Экзотермиялық реакцияға жылу қайда өтеді?", answer: "Жүйеден қоршаған ортаға." },
  { topic: "Биология", prompt: "Рибосоманың қызметі?", answer: "Нәруыз синтезі." },
  { topic: "Биология", prompt: "Хлоропласт қай процесске қатысады?", answer: "Фотосинтезге." },
  { topic: "Информатика", prompt: "range(1, 6) қандай сандарды береді?", answer: "1, 2, 3, 4, 5." },
  { topic: "Информатика", prompt: "CSV-де баған атауын қалай пайдалануға болады?", answer: "csv.DictReader арқылы." },
  { topic: "География", prompt: "1:50 000 картада 2 см жерде қанша?", answer: "1 км." },
  { topic: "География", prompt: "Изогипсалар деген не?", answer: "Биіктігі бірдей нүктелерді қосатын контур сызықтары." },
  { topic: "Дүниежүзі тарихы", prompt: "Индустрияландырудың басты энергия көзі?", answer: "Көмір және бу машинасы — Британ индустрияландыруының негізгі факторларының бірі." },
  { topic: "Дүниежүзі тарихы", prompt: "Тарихи деректегі автордың ниеті неге маңызды?", answer: "Дерек пен оның сенімділік деңгейін контекстпен бағалауға көмектеседі." },
  { topic: "Құқық негіздері", prompt: "Құқық пен міндет айырмасы?", answer: "Құқық рұқсат/мүмкіндік, міндет — орындауды талап ететін әрекет." },
  { topic: "Құқық негіздері", prompt: "Құқық нормасы жағдайға қолданбас бұрын не тексеріледі?", answer: "Норманың шарты орындалғаны және оған қолданылатын ерекшеліктер." },
  { topic: "Ағылшын тілі", prompt: "I study every day қай tense?", answer: "Present Simple." },
  { topic: "Ағылшын тілі", prompt: "I am studying now қай tense?", answer: "Present Continuous." },
  { topic: "Қазақ тілі", prompt: "Бастауыш пен баяндауыш атау тұлғалы зат есім болса, қандай белгі қойылады?", answer: "Сызықша." },
  { topic: "Қазақ тілі", prompt: "Баяндауыш міндетті түрде етістік болуы керек пе?", answer: "Жоқ, баяндауыш есім де бола алады." },
  { topic: "Қазақ әдебиеті", prompt: "Лирикалық кейіпкер деген кім?", answer: "Өлең ішіндегі сезім мен ойды баяндаушы тұлға." },
  { topic: "Қазақ әдебиеті", prompt: "Мотив пен сюжетті қалай ажыратамыз?", answer: "Мотив — қайталанатын мағыналық элемент, сюжет — оқиғалар тізбегі." },
  { topic: "Орыс тілі", prompt: "Как найти грамматическую основу?", answer: "Найти подлежащее и сказуемое." },
  { topic: "Орыс тілі", prompt: "Когда «кажется» может быть сказуемым?", answer: "Когда входит в состав сказуемого, например: «Решение кажется простым»." },
  { topic: "Орыс әдебиеті", prompt: "Мораль баснясы қайда болады?", answer: "Мораль может быть в начале, в конце или выводиться из сюжета." },
  { topic: "Орыс әдебиеті", prompt: "Внутренний конфликт — это?", answer: "Противоречие в выборе между ценностями, чувствами или обязанностями героя." },
];

const tables = {
  english: { title: "Ағылшын тілі · Present формалары", columns: ["Форма", "Қолдану", "Мысал"], rows: [
    ["Present Simple", "Тұрақты іс-әрекет/факт", "I study every day."],
    ["Present Continuous", "Сөйлеп тұрған сәт", "I am studying now."],
    ["Present Perfect", "Өткен тәжірибе мен қазіргі нәтиже", "I have studied this lesson."],
    ["Present Perfect Continuous", "Ұзаққа созылған әрекет", "I have been studying for one hour."],
  ] },
  history: { title: "Қазақстан тарихы · кезеңдер", columns: ["Кезең", "Негізгі ұғым", "Өзіңе сұрақ"], rows: [
    ["Ежелгі дәуір", "Сақ, үйсін, қаңлы, ғұн", "Әр бірлестіктің орналасқан аймағын есіңе түсір."],
    ["Ерте орта ғасыр", "Түрік қағанаттары", "Қағанаттардың құрылуы мен бөлінуін ретімен айт."],
    ["Дамыған орта ғасыр", "Қарахан, Қыпшақ, Алтын Орда", "Мемлекеттерді кезеңімен сәйкестендір."],
    ["XV ғасыр", "Қазақ хандығының құрылуы", "Керей мен Жәнібектің рөлін түсіндір."],
    ["XX ғасыр", "Алаш қозғалысы және кеңестік кезең", "Оқиғаны себеп-салдарымен байланыстыр."],
    ["Тәуелсіздік кезеңі", "Тәуелсіз Қазақстан", "Негізгі оқиғаларды уақыт сызығына орналастыр."],
  ] },
  physics: { title: "Физика · жиі қолданылатын формулалар", columns: ["Шама", "Формула", "Өлшем бірлігі"], rows: [
    ["Жылдамдық", "v = s / t", "м/с"], ["Үдеу", "a = Δv / t", "м/с²"], ["Күш", "F = m · a", "Н"], ["Қысым", "p = F / S", "Па"], ["Электр кернеуі", "U = I · R", "В"], ["Тұрақты күштің жұмысы", "A = F · s · cos α", "Дж"],
    ["Орын ауыстыру (тұрақты үдеуде)", "Δx = v₀t + at²/2", "м"],
  ] },
  mathematics: { title: "Математика · квадрат теңдеу", columns: ["Шарт", "Нәтиже", "Формула"], rows: [
    ["ax² + bx + c = 0, a ≠ 0", "Дискриминант", "D = b² − 4ac"],
    ["D > 0", "Екі нақты түбір", "x = (−b ± √D)/(2a)"],
    ["D = 0", "Бір қос түбір", "x = −b/(2a)"],
    ["D < 0", "Нақты түбір жоқ", "—"],
  ] },
  chemistry: { title: "Химия · есепке керек байланыстар", columns: ["Шама", "Формула", "Есте сақта"], rows: [
    ["Зат мөлшері", "n = m / M", "m — масса, M — молярлық масса"], ["Бөлшек саны", "N = n · Nₐ", "Nₐ ≈ 6,02 × 10²³ моль⁻¹"], ["Массалық үлес", "ω = m(элемент) / m(зат)", "Қажет болса 100%-ға көбейт"], ["Тығыздық", "ρ = m / V", "Өлшем бірліктерін сәйкестендір"],
  ] },
  biology: { title: "Биология · жасуша бөліктері", columns: ["Құрылым", "Негізгі қызмет", "Өзіңе сұрақ"], rows: [
    ["Мембрана", "Заттардың өтуін реттейді", "Қандай шекара қызметін атқарады?"], ["Ядро", "Генетикалық ақпаратты сақтайды", "Қай молекулада ақпарат жазылады?"], ["Митохондрия", "Энергия түзуге қатысады", "Жасуша энергияны қайдан алады?"], ["Рибосома", "Нәруыз синтездейді", "Нәруыз қайда түзіледі?"], ["Хлоропласт", "Фотосинтез жүреді", "Қай жасушаларда кездеседі?"],
  ] },
};

const store = emptyProgress();
const state = { view: "home", libraryQuery: "", librarySubject: "", testMode: "combo", personalSubject: "", comboIndex: 0, singleSubject: "math-literacy", practiceVariant: 1, quickSubject: "", quickCount: 10, libraryTab: "books", tableId: "history", scheduleWeekOffset: 0, readerId: null, activeTest: null, finishConfirm: false, timer: null, loadingTest: false, saveError: false, resumeAvailable: false, importInput: null, reportQuestionId: null, reportDraftText: "", progressMetric: "score", progressRange: "week", comparisonReference: "", comparisonMatch: "", selectedProgressDate: "", historyRegion: "kazakhstan", historyQuery: "", historyCentury: "all", historyIndex: 0, historyVisibleCount: historyPageSize, historyFlashRevealed: false, historyTestIndex: 0, historyTestScore: 0, historyTestAnswered: false, topicFlashIndex: 0, topicFlashSubject: "", topicFlashRevealed: false, authMode: "login", authNotice: "", authDeleteConfirm: false };
let saveQueue = Promise.resolve(true);

function saveStore() {
  const snapshot = structuredClone(store);
  saveQueue = saveQueue.catch(() => false).then(() => saveSavedProgress(snapshot)).then((ok) => {
    state.saveError = !ok;
    if (!ok) {
      notify("Браузер жадында орын жетпей, сақтау сәтсіз болды. Нәтижені осы беттен жүктеп ал.");
      render();
    } else document.querySelector(".storage-warning")?.remove();
    return ok;
  });
  return saveQueue;
}
function subjectName(id) { return subjectById.get(id)?.name || id; }
function subjectIcon(id) { return subjectById.get(id)?.icon || "•"; }
function comboNames(ids) { return ids.map(subjectName); }
function savedComboIndex() {
  const pair = store.studyProfile.profileSubjectIds;
  return comboPairs.findIndex(([first, second]) => pair[0] === first && pair[1] === second);
}
async function getSubjectData(id) {
  if (questionCache.has(id)) return questionCache.get(id);
  const subject = subjectById.get(id);
  if (!subject) throw new Error("Пән тізімнен табылмады.");
  const url = new URL(subject.file, new URL("./data/", location.href));
  if (subject.bankVersion) url.searchParams.set("v", subject.bankVersion);
  const request = fetch(url, { cache: "default" }).then(async (response) => {
    if (!response.ok) throw new Error(`${subject.name}: сұрақ файлы ашылмады (${response.status}).`);
    const data = await response.json();
    if (data.subjectId !== id || !Array.isArray(data.topics)) throw new Error(`${subject.name}: сұрақ файлының құрылымы дұрыс емес.`);
    const topicIds = new Set(data.topics.map((topic) => topic.id));
    const errors = data.topics.flatMap((topic) => topic.questions.flatMap((question) => validateQuestion(question, id, topicIds)));
    if (errors.length) throw new Error("Сұрақ файлында тексеруді қажет ететін қате бар.");
    return data;
  }).catch((error) => { questionCache.delete(id); throw error; });
  questionCache.set(id, request);
  return request;
}
async function getVariantData(subjectId, variant) {
  const entry = (practiceVariantsBySubject.get(subjectId) || []).find((item) => item.variant === variant && item.ready && item.file);
  if (!entry) throw new Error("Бұл нұсқаның сұрақ пулы табылмады.");
  const key = `${subjectId}:${variant}:${entry.bankVersion || ""}`;
  if (variantCache.has(key)) return variantCache.get(key);
  const subject = subjectById.get(subjectId);
  const url = new URL(entry.file, new URL("./data/", location.href));
  if (entry.bankVersion) url.searchParams.set("v", entry.bankVersion);
  const request = fetch(url, { cache: "default" }).then(async (response) => {
    if (!response.ok) throw new Error(`${subject.name}: нұсқа файлы ашылмады (${response.status}).`);
    const data = await response.json();
    if (data.subjectId !== subjectId || data.variant !== variant || !Array.isArray(data.topics)) throw new Error(`${subject.name}: нұсқа файлының құрылымы дұрыс емес.`);
    const topicIds = new Set(data.topics.map((topic) => topic.id));
    const errors = data.topics.flatMap((topic) => topic.questions.flatMap((question) => validateQuestion(question, subjectId, topicIds)));
    if (errors.length) throw new Error("Нұсқа файлында тексеруді қажет ететін қате бар.");
    return data;
  }).catch((error) => { variantCache.delete(key); throw error; });
  variantCache.set(key, request);
  return request;
}
function seenQuestionIdsForVariant(bank, variant) {
  const seen = new Set(store.practiceSeen?.[`${bank.subjectId}:${variant}`] || []);
  if (!seen.size) return new Set();
  return new Set(bank.topics.flatMap((topic) => topic.questions)
    .filter((question) => Number.isInteger(question.practiceSlot) && seen.has(question.practiceSlot))
    .map((question) => question.id));
}
function recordPracticeSeen(test) {
  if (test.mode !== "subject-practice") return;
  store.practiceSeen ||= {};
  for (const question of test.questions) {
    if (!Number.isInteger(question.practiceVariant) || !Number.isInteger(question.practiceSlot)) continue;
    const key = `${question.subjectId}:${question.practiceVariant}`;
    const seen = new Set(store.practiceSeen[key] || []);
    seen.add(question.practiceSlot);
    store.practiceSeen[key] = [...seen].sort((a, b) => a - b);
  }
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[char])); }
function todayKey(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
function formatDate(value, options = { day: "numeric", month: "long" }) { return new Intl.DateTimeFormat("kk-KZ", options).format(value instanceof Date ? value : new Date(`${value}T12:00:00`)); }
function notify(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message; toast.classList.add("show");
  clearTimeout(notify.timer); notify.timer = setTimeout(() => toast.classList.remove("show"), 2500);
}
function accuracy(attempt) { return Number.isFinite(attempt.percent) ? attempt.percent : attempt.maxPoints > 0 && Number.isFinite(attempt.points) ? Math.round(attempt.points / attempt.maxPoints * 100) : attempt.total ? Math.round(attempt.correct / attempt.total * 100) : 0; }
function subjectLabel(subject) { return subject.replace("Математикалық сауаттылық", "Мат. сауаттылық").replace("Оқу сауаттылығы", "Оқу сауаттылығы"); }

function pageHeading(eyebrow, title, description, action = "") {
  return `<section class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${description}</p></div>${action}</section>`;
}
function testNotice() {
  const questionCount = manifest.subjects.reduce((sum, subject) => sum + subject.questionCount, 0);
  const approvedCount = manifest.subjects.reduce((sum, subject) => sum + subject.approvedQuestionCount, 0);
  const readyVariants = [...practiceVariantsBySubject.values()].flat().filter((item) => item.ready).length;
  const localNote = localDevelopment ? `Жаттығуда дереккөзбен салыстырылған сұрақтар да қолжетімді.` : `Бір пәндік дайын нұсқалар сарапшы мақұлдаған сұрақтардан құралады.`;
  return `<div class="notice"><span aria-hidden="true">ⓘ</span><span><strong>Сұрақ мәртебесі ашық көрсетіледі.</strong> Қазір 16 пәнде ${questionCount} үлгі сұрақ бар; сарапшы мақұлдағаны — ${approvedCount}. Жеке 20 сұрақтық дайын нұсқа: ${readyVariants}. ${localNote} Толық 120 сұрақтық комбо режимі сақталған. Сайттағы нәтиже ҰТО-ның ресми нәтижесі емес.</span></div>`;
}

function shiftDateKey(dateKey, offset) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return todayKey(date);
}
function activityDates() {
  const dates = new Set();
  for (const [date, minutes] of Object.entries(store.minutesByDate)) if (minutes > 0) dates.add(date);
  for (const attempt of store.attempts) if (isDateKey(attempt.date)) dates.add(attempt.date);
  for (const task of store.tasks) if (task.done && isDateKey(task.date)) dates.add(task.date);
  return dates;
}
function studyStreak() {
  const active = activityDates();
  let cursor = todayKey();
  if (!active.has(cursor)) cursor = shiftDateKey(cursor, -1);
  let count = 0;
  while (active.has(cursor)) { count += 1; cursor = shiftDateKey(cursor, -1); }
  return count;
}
function weekActivity() {
  const today = todayKey();
  const active = activityDates();
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftDateKey(today, index - 6);
    return { date, active: active.has(date), minutes: store.minutesByDate[date] || 0, isToday: date === today };
  });
}
function subjectAvailable(subject) {
  return Boolean(subject) && (localDevelopment ? subject.availableQuestionCount > 0 : subject.approvedQuestionCount > 0);
}
function questionVisibleInCurrentBuild(question) {
  return localDevelopment || question?.reviewStatus === "approved";
}
function visibleFavoriteItems() {
  return store.favoriteQuestions.filter((item) => questionVisibleInCurrentBuild(item.question));
}
function visibleReviewItems() {
  return store.reviewItems.filter((item) => questionVisibleInCurrentBuild(item.question));
}
function subjectPerformance() {
  const rows = new Map();
  for (const attempt of store.attempts) {
    for (const part of attempt.bySubject || []) {
      if (!part.subjectId || !(part.maxPoints > 0)) continue;
      const current = rows.get(part.subjectId) || { subjectId: part.subjectId, subject: part.subject || subjectName(part.subjectId), points: 0, maxPoints: 0, total: 0, attempts: 0 };
      current.points += part.points || 0;
      current.maxPoints += part.maxPoints || 0;
      current.total += part.total || 0;
      current.attempts += 1;
      rows.set(part.subjectId, current);
    }
  }
  return [...rows.values()].map((row) => ({ ...row, percent: row.maxPoints ? Math.round(row.points / row.maxPoints * 100) : 0 }))
    .sort((left, right) => left.percent - right.percent);
}
function recommendedSubjectId(weakTopics = []) {
  const available = subjects.filter(subjectAvailable);
  for (const topic of weakTopics) {
    const subject = subjectById.get(topic.subjectId);
    if (subject && subjectAvailable(subject)) return subject.id;
  }
  const performance = subjectPerformance();
  const weakest = performance.find((row) => subjectAvailable(subjectById.get(row.subjectId)));
  if (weakest) return weakest.subjectId;
  if (subjectAvailable(subjectById.get(state.singleSubject))) return state.singleSubject;
  return available[0]?.id || subjects[0]?.id || "";
}
function daysUntil(dateKey) {
  if (!dateKey) return null;
  const today = new Date(`${todayKey()}T12:00:00`);
  const target = new Date(`${dateKey}T12:00:00`);
  return Math.round((target - today) / 86_400_000);
}
function weekActivityView() {
  return `<div class="home-week" aria-label="Соңғы жеті күндегі белсенділік">${weekActivity().map((day) => `<div class="home-week-day ${day.active ? "active" : ""} ${day.isToday ? "today" : ""}" title="${formatDate(day.date, { day: "numeric", month: "short" })} · ${day.minutes} мин"><span>${new Intl.DateTimeFormat("kk-KZ", { weekday: "short" }).format(new Date(`${day.date}T12:00:00`)).slice(0, 2)}</span><i aria-hidden="true"></i><small>${day.minutes ? day.minutes : "—"}</small></div>`).join("")}</div>`;
}
function quickPracticeButtons(subjectId, compact = false) {
  const subject = subjectById.get(subjectId);
  const ready = subjectAvailable(subject);
  return `${[5, 10, 20].map((count) => `<button class="button ${count === 10 ? "button-primary" : "button-quiet"} quick-count-button" type="button" data-action="start-quick" data-subject="${escapeHtml(subjectId)}" data-count="${count}" ${state.loadingTest || !ready ? "disabled" : ""}>${count} сұрақ</button>`).join("")}${compact ? "" : `<button class="button button-quiet quick-count-button" type="button" data-action="start-quick-random" ${state.loadingTest ? "disabled" : ""}>Кездейсоқ пән</button>`}`;
}

function homeView() {
  const active = state.activeTest && !state.activeTest.finished;
  return `<section class="home-launch" aria-labelledby="home-title">
      <div class="home-launch-logo"><svg class="home-launch-mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 23 13 9m2 14 8-14m2 14 4-7" /></svg><span>MEJE</span></div>
      <h1 id="home-title">Мақсатыңа бір қадам жақын</h1>
      <p class="home-launch-lead">ҰБТ-ға тегін дайындал</p>
      ${active ? `<button class="home-launch-resume" type="button" data-action="resume-test"><span class="home-launch-resume-dot" aria-hidden="true"></span><span class="home-launch-resume-copy"><strong>Тестті жалғастыру</strong><small>${escapeHtml(state.activeTest.title)}</small></span><span class="home-launch-arrow" aria-hidden="true">→</span></button>` : ""}
      <div class="home-launch-actions">
        <button class="home-launch-button primary" type="button" data-action="choose-combo"><span>Толық ҰБТ</span><span class="home-launch-arrow" aria-hidden="true">→</span></button>
        <button class="home-launch-button secondary" type="button" data-action="choose-single"><span>Пәндік тест</span><span class="home-launch-arrow" aria-hidden="true">→</span></button>
      </div>
      <nav class="home-launch-links" aria-label="Оқу бөлімдері">
        <button class="home-launch-link" type="button" data-view="library"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22zM4 5.5V22m4-15h8" /></svg><span>Кітапхана</span></button>
        <button class="home-launch-link" type="button" data-view="schedule"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18m-13 4h2m4 0h2m-8 3h2" /></svg><span>Оқу жоспары</span></button>
      </nav>
    </section>`;
}

function singlePracticeReadiness(subjectId) {
  const variants = practiceVariantsBySubject.get(subjectId) || [];
  return { ready: variants.some((item) => item.variant === state.practiceVariant && item.ready) };
}

function fullExamReadiness(profileSubjectIds) {
  const ids = [...examConfig.mandatorySubjectIds, ...profileSubjectIds];
  const reasons = ids.flatMap((id) => {
    const readiness = subjectById.get(id)?.fullExam;
    return readiness?.ready ? [] : [readiness?.reason || `${subjectName(id)} пәнінің сұрақ қоры әзірге қолжетімсіз.`];
  });
  return { ready: reasons.length === 0, reasons };
}

function personalPracticeForm() {
  const subject = subjectById.get(state.personalSubject) || subjectById.get(state.singleSubject) || subjects[0];
  if (!subject) return "";
  const ready = localDevelopment ? subject.availableQuestionCount > 0 : subject.approvedQuestionCount > 0;
  const options = subjects.map((item) => `<option value="${escapeHtml(item.id)}" ${subject.id === item.id ? "selected" : ""}>${escapeHtml(item.name)}</option>`).join("");
  const topics = subject.topics.filter((topic) => topic.questionCount > 0).map((topic) => `<option value="${escapeHtml(topic.id)}">${escapeHtml(topic.title)}</option>`).join("");
  return `<section class="card card-pad personal-practice">
    <h2>Жеке жаттығу</h2>
    <form id="personal-practice-form">
      <label class="field-label">Пән<select name="subject" data-action="personal-subject">${options}</select></label>
      <label class="field-label">Тақырып<select name="topic"><option value="">Барлық тақырып</option>${topics}</select></label>
      <label class="field-label">Күрделілік<select name="difficulty"><option value="">Кез келген деңгей</option><option value="easy">Жеңіл</option><option value="medium">Орташа</option><option value="hard">Күрделі</option></select></label>
      <div class="history-card-actions"><button class="button button-primary" type="submit" value="personal-practice" ${state.loadingTest || !ready ? "disabled" : ""}>Жаттығуды бастау</button>
        <button class="button button-quiet" type="submit" value="diagnostic" ${state.loadingTest || !ready ? "disabled" : ""}>Пәндік диагностика · 12 сұрақ</button></div>
    </form>
    ${ready ? "" : '<p class="source-note">Бұл пәнге жарамды сұрақтар әзірге жоқ.</p>'}
  </section>`;
}

function quickPracticePanel() {
  const weakTopics = getWeakTopics(store.attempts);
  const chosen = subjectById.get(state.quickSubject);
  const quickSubjectId = subjectAvailable(chosen) ? chosen.id : recommendedSubjectId(weakTopics);
  const quickSubject = subjectById.get(quickSubjectId);
  const options = subjects.map((subject) => `<option value="${escapeHtml(subject.id)}" ${subject.id === quickSubjectId ? "selected" : ""}>${escapeHtml(subject.name)}${subjectAvailable(subject) ? "" : " · әзірге дайын емес"}</option>`).join("");
  const favorites = visibleFavoriteItems();
  return `<section class="card card-pad quick-practice-panel" aria-labelledby="quick-practice-title">
    <div class="section-row"><div><div class="eyebrow">ЖЫЛДАМ ЖАТТЫҒУ</div><h2 id="quick-practice-title">5, 10 немесе 20 сұрақ</h2></div><span class="source-note">${localDevelopment ? "Дереккөзбен салыстырылған сұрақтар қолжетімді" : "Тек сарапшы мақұлдаған сұрақтар"}</span></div>
    <p class="muted">Пәнді таңдап, қысқа жаттығуды бірден баста. Қате жауаптар автоматты түрде қайталау кезегіне түседі.</p>
    <div class="quick-practice-form">
      <label class="field-label">Пән<select data-action="quick-subject">${options}</select></label>
      <div class="quick-practice-row">${quickPracticeButtons(quickSubjectId)}</div>
    </div>
    ${quickSubject ? `<p class="source-note">Таңдалған пән: <strong>${escapeHtml(quickSubject.name)}</strong>.</p>` : ""}
    ${favorites.length ? `<div class="quick-practice-meta"><span>★ ${favorites.length} таңдаулы сұрақ сақталған</span><button class="button button-quiet button-small" data-action="start-favorites-review" ${state.loadingTest ? "disabled" : ""}>Таңдаулыларды қайталау</button></div>` : ""}
  </section>`;
}

function testsView() {
  const combo = comboPairs[state.comboIndex] || comboPairs[0];
  const selectedSubject = subjects.find((subject) => subject.id === state.singleSubject) || subjects[0];
  const singleStatus = selectedSubject ? singlePracticeReadiness(selectedSubject.id) : { ready: false };
  const fullStatus = fullExamReadiness(combo);
  const fullEligibility = isPrivateExamPreview(manifest)
    ? "Жабық Private Preview дереккөзі салыстырылған сұрақтарды қолдануы мүмкін. Бұл мәртебе сарапшы мақұлдауы емес; нәтиже ресми ҰБТ нәтижесі саналмайды."
    : "Толық режимде сарапшы мақұлдаған сұрақтар қолданылады.";
  const comboReady = localDevelopment || [...mandatorySubjectIds, ...combo].every((id) => (subjectById.get(id)?.approvedQuestionCount || 0) >= 3);
  const resumeNotice = state.activeTest && !state.activeTest.finished
    ? `<section class="test-resume-banner"><div><strong>Тестің жалғасып жатыр</strong><small>${escapeHtml(state.activeTest.title)} · ${formatTime(Math.ceil((state.activeTest.endsAt - Date.now()) / 1000))} қалды</small></div><button class="button button-primary button-small" data-action="resume-test">Тестке оралу</button></section>`
    : "";
  const comboCard = `<section class="card selector-card"><div class="selector-section"><div class="selector-title"><strong>Бейіндік пән жұбын таңда</strong><small>Толық оқу мерзіміне арналған ҰТО тізімі.</small></div><div class="choice-grid">${comboPairs.map((pair,index)=>`<button class="subject-choice ${index === state.comboIndex ? "selected" : ""}" data-action="combo-choice" data-index="${index}" aria-pressed="${index === state.comboIndex}"><span class="subject-mark">${index + 1}</span>${escapeHtml(comboNames(pair).join(" + "))}</button>`).join("")}</div></div></section>
    <section class="card selector-card"><div class="section-row"><div><div class="eyebrow">ТОЛЫҚ ҰБТ ҮЛГІСІ</div><h2>${examConfig.totalQuestions} сұрақ · ${examConfig.maxPoints} ұпай · ${examConfig.durationSeconds / 60} минут</h2></div></div><p class="source-note" id="full-exam-eligibility">Үш міндетті пән және таңдалған екі бейіндік пән. ${fullEligibility}</p>${fullStatus.ready ? `<p class="notice"><span>✓</span><span>Қажетті сұрақ қоры дайын.</span></p>` : `<details class="notice"><summary>Қандай сұрақтар жетіспейді?</summary><ul>${fullStatus.reasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join("")}</ul></details>`}<div class="test-start-row"><p><strong>${escapeHtml(comboNames(combo).join(" + "))}</strong><br>ҰБТ форматына сай оқу симуляциясы.</p><button class="button button-primary" data-action="start-full-exam" ${state.loadingTest || !fullStatus.ready ? "disabled" : ""}>${state.loadingTest ? "Сұрақтар жүктелуде…" : "Толық симуляцияны бастау"}</button></div></section><details class="card selector-card short-test"><summary>Қысқа комбо · 15 сұрақ</summary><div class="test-start-row"><p><strong>${escapeHtml(comboNames(combo).join(" + "))}</strong><br>15 үлгі сұрақ · 20 минут · қысқа демо</p><button class="button button-primary" data-action="start-combo" ${state.loadingTest || !comboReady ? "disabled" : ""}>${state.loadingTest ? "Сұрақтар жүктелуде…" : comboReady ? "Қысқа демоны бастау" : "Сұрақтар дайындалуда"}</button></div>${comboReady ? "" : '<p class="source-note">Бұл жария build үшін мақұлданған сұрақ саны әлі жеткіліксіз. Дайын болғанда демо ашылады.</p>'}</details><div class="notice"><span aria-hidden="true">ⓘ</span><span>Сайт оқу ұпайын есептейді. <a href="https://testcenter.kz/?page_id=23360" target="_blank" rel="noopener noreferrer">ҰТО форматы мен пәндері</a>.</span></div>`;
  const singleCard = `<section class="card selector-card"><div class="practice-picker"><section aria-label="Пәндер"><div class="selector-title"><strong>Пәндер</strong></div><div class="subject-catalog">${subjects.map((subject)=>`<button class="subject-tile ${state.singleSubject === subject.id ? "selected" : ""}" data-action="single-choice" data-subject="${subject.id}" aria-pressed="${state.singleSubject === subject.id}"><strong>${escapeHtml(subject.name)}</strong><small>20 сұрақ</small></button>`).join("")}</div></section><section class="practice-options" aria-label="Тест нұсқалары" tabindex="-1"><div class="selector-title"><strong>${escapeHtml(selectedSubject?.name || "Пән")}</strong></div><div class="choice-grid practice-variant-grid">${Array.from({ length: 20 }, (_, index) => index + 1).map((variant)=>{const item=(practiceVariantsBySubject.get(selectedSubject?.id)||[]).find((entry)=>entry.variant===variant);const ready=Boolean(item?.ready);return `<button class="subject-choice ${state.practiceVariant===variant?"selected":""}" data-action="practice-variant" data-variant="${variant}" aria-pressed="${state.practiceVariant===variant}" ${ready?"":"disabled"}><span class="subject-mark">${variant}</span>${variant}-нұсқа${ready?"":" · дайындалуда"}</button>`;}).join("")}</div><div class="test-start-row"><p>20 сұрақ · 30 минут</p><button class="button button-primary" data-action="start-subject-practice" ${state.loadingTest || !singleStatus.ready ? "disabled" : ""}>${state.loadingTest ? "Жүктелуде…" : "20 сұрақты бастау"}</button></div>${!singleStatus.ready?`<p class="source-note">Бұл нұсқаның 20 сұрағы әлі дайын емес. Сұрақтар тексерілген соң іске қосылады.</p>`:""}</section></div></section>`;
  return `${'<header class="workspace-heading"><h1>Тест тапсыру</h1><p>Формат пен пәнді таңда.</p></header>'}${resumeNotice}${quickPracticePanel()}
    <div class="tabs" role="group" aria-label="Тест түрі"><button class="tab-button ${state.testMode === "combo" ? "active" : ""}" data-action="test-mode" data-mode="combo" aria-pressed="${state.testMode === "combo"}">Толық ҰБТ</button><button class="tab-button ${state.testMode === "subject-practice" || state.testMode === "single-demo" ? "active" : ""}" data-action="test-mode" data-mode="subject-practice" aria-pressed="${state.testMode === "subject-practice" || state.testMode === "single-demo"}">Бір пән · 20 сұрақ</button></div>
    ${state.testMode === "combo" ? comboCard : singleCard + personalPracticeForm()}`;
}

async function startConfiguredTest(mode, profileSubjectIds = []) {
  if (!canStartTest()) return;
  if (mode === "subject-practice" && !singlePracticeReadiness(state.singleSubject).ready) {
    notify("Бұл нұсқаға 20 жарамды сұрақ әлі толық жиналмаған.");
    return;
  }
  if (mode === "full-exam" && !fullExamReadiness(profileSubjectIds).ready) {
    notify("Бұл комбинацияға толық емтихан сұрақтары әлі жиналмаған.");
    return;
  }
  if (mode === "combo" && !localDevelopment && ![...mandatorySubjectIds, ...profileSubjectIds].every((id) => (subjectById.get(id)?.approvedQuestionCount || 0) >= 3)) {
    notify("Жария нұсқаға мақұлданған комбо сұрақтар әлі дайын емес.");
    return;
  }
  const { singleSubject, practiceVariant } = state;
  state.loadingTest = true;
  if (state.view === "tests") render();
  const subjectIds = mode === "full-exam" ? [...examConfig.mandatorySubjectIds, ...profileSubjectIds] : mode === "combo" ? [...mandatorySubjectIds, ...profileSubjectIds] : [singleSubject];
  const selectedSubjects = subjectIds.map((id) => subjectById.get(id)).filter(Boolean);
  try {
    const banksBySubject = {};
    let subjectData = [];
    if (mode !== "subject-practice") {
      subjectData = await Promise.all(subjectIds.map(getSubjectData));
      subjectIds.forEach((id, index) => { banksBySubject[id] = subjectData[index]; });
    }
    let questions;
    if (mode === "combo" || mode === "single-demo") {
      const demoData = subjectData.map((data) => ({ ...data, topics: data.topics.map((topic) => ({ ...topic, questions: topic.questions.filter((question) => question.reviewStatus !== "rejected") })) }));
      const available = demoData[0]?.topics.reduce((sum, topic) => sum + topic.questions.length, 0) || 0;
      const each = mode === "combo" ? 3 : Math.min(3, available);
      if (each < 1) throw new RangeError("Бұл пәнге әлі демо сұрақ қосылмаған.");
      questions = prepareTestQuestions(selectedSubjects, demoData, each);
    } else if (mode === "subject-practice") {
      const subject = subjectById.get(singleSubject);
      const pool = await getVariantData(singleSubject, practiceVariant);
      questions = preparePracticeQuestions(subject, pool, 20, Math.random, {
        includeDevelopmentContent: localDevelopment, variant: practiceVariant, seenQuestionIds: seenQuestionIdsForVariant(pool, practiceVariant),
      });
    } else if (mode === "full-exam") {
      questions = prepareFullExamQuestions(subjects, banksBySubject, examConfig, profileSubjectIds, Math.random, { includeSourceVerified: isPrivateExamPreview(manifest) });
    } else throw new RangeError("Тест режимі табылмады.");
    const profileNames = comboNames(profileSubjectIds);
    const title = mode === "combo" ? `Қысқа комбо демо · ${profileNames.join(" + ")}` : mode === "single-demo" ? `${selectedSubjects[0].name} · пәндік демо` : mode === "full-exam" ? `ҰБТ үлгісіндегі толық симуляция · ${profileNames.join(" + ")}` : `${selectedSubjects[0].name} · ${practiceVariant}-нұсқа · 20 сұрақ`;
    const seconds = mode === "full-exam" ? examConfig.durationSeconds : (mode === "combo" ? 20 : mode === "single-demo" ? 12 : 30) * 60;
    await openTestSession({ mode, title, questions, seconds, profileSubjectIds,
      practiceVariant: mode === "subject-practice" ? practiceVariant : null });
  } catch (error) {
    notify(error instanceof RangeError ? error.message : "Сұрақтарды жүктей алмадым. Интернетті тексеріп, қайта байқап көр.");
  } finally {
    state.loadingTest = false;
    if (state.view === "tests") render();
  }
}

async function openTestSession({ mode, title, questions, seconds, profileSubjectIds = [], practiceVariant = null }) {
  const subjectIds = [...new Set(questions.map((question) => question.subjectId))];
  const now = Date.now();
  state.activeTest = {
    mode, title, questions, subjectIds, subjects: subjectIds.map(subjectName), profileSubjectIds, practiceVariant, answers: {},
    lastBySubject: Object.fromEntries(subjectIds.map((id) => [id, questions.findIndex((question) => question.subjectId === id)])),
    index: 0, startedAt: now, endsAt: now + seconds * 1000,
  };
  store.activeTest = state.activeTest;
  // Claim the active session before persisting so a second click cannot replace it.
  await saveStore();
  state.finishConfirm = false;
  state.view = "taking";
  clearInterval(state.timer);
  state.timer = setInterval(updateTimer, 1000);
  render();
  app.focus({ preventScroll: true });
}

function canStartTest() {
  if (state.loadingTest) return false;
  if (state.activeTest && !state.activeTest.finished) {
    notify("Алдымен ашық тестті аяқта немесе жалғастыр.");
    return false;
  }
  return true;
}

async function startPersonalTest(mode, subjectId, topicId = "", difficulty = "") {
  if (!canStartTest()) return;
  const subject = subjectById.get(subjectId);
  if (!subject) return;
  if (!localDevelopment && !subject.approvedQuestionCount) {
    notify("Бұл пәнге сарапшы мақұлдаған сұрақтар әзірге жоқ.");
    return;
  }
  const diagnostic = mode === "diagnostic";
  state.loadingTest = true;
  try {
    const bank = await getSubjectData(subjectId);
    const questions = preparePersonalQuestions(subject, bank, {
      diagnostic, topicId, difficulty, includeDevelopmentContent: localDevelopment,
    });
    const topic = subject.topics.find((item) => item.id === topicId)?.title;
    const level = { easy: "жеңіл", medium: "орташа", hard: "күрделі" }[difficulty];
    const label = diagnostic ? "Диагностика" : ["Жаттығу", topic, level].filter(Boolean).join(" · ");
    await openTestSession({ mode, title: `${subject.name} · ${label}`.slice(0, 200), questions, seconds: questions.length * 120 });
  } catch (error) {
    notify(error instanceof RangeError ? error.message : "Сұрақтар жүктелмеді. Қайта байқап көр.");
  } finally {
    state.loadingTest = false;
  }
}

async function startQuickPractice(subjectId, count, { randomSubject = false } = {}) {
  if (!canStartTest()) return;
  if (![5, 10, 20].includes(count)) { notify("Жылдам жаттығу 5, 10 немесе 20 сұрақтан тұрады."); return; }
  let subject = subjectById.get(subjectId);
  if (randomSubject) {
    const available = subjects.filter(subjectAvailable);
    subject = available[Math.floor(Math.random() * available.length)];
  }
  if (!subject) { notify("Бұл пәнге жарамды сұрақтар әзірге жоқ."); return; }
  state.quickSubject = subject.id;
  state.quickCount = count;
  state.loadingTest = true;
  if (state.view === "home" || state.view === "tests") render();
  try {
    const bank = await getSubjectData(subject.id);
    const weakTopicIds = getWeakTopics(store.attempts).filter((topic) => topic.subjectId === subject.id).map((topic) => topic.topicId);
    const questions = prepareQuickPracticeQuestions(subject, bank, count, Math.random, { includeDevelopmentContent: localDevelopment, weakTopicIds });
    await openTestSession({ mode: "quick", title: `${subject.name} · Жылдам жаттығу · ${count} сұрақ`.slice(0, 200), questions, seconds: questions.length * 120 });
  } catch (error) {
    notify(error instanceof RangeError ? error.message : "Сұрақтарды жүктей алмадым. Интернетті тексеріп, қайта байқап көр.");
  } finally {
    state.loadingTest = false;
    if (state.view === "home" || state.view === "tests") render();
  }
}

function favoriteQuestion(id) {
  const candidates = [state.activeTest, store.latestResult];
  for (const test of candidates) {
    const question = test?.questions?.find((item) => item.id === id);
    if (question) return question;
  }
  return store.favoriteQuestions.find((item) => item.id === id)?.question || null;
}
function isFavoriteQuestion(id) { return store.favoriteQuestions.some((item) => item.id === id); }
function toggleFavoriteQuestion(question) {
  if (!question?.id) return;
  const existing = store.favoriteQuestions.findIndex((item) => item.id === question.id);
  if (existing >= 0) {
    store.favoriteQuestions.splice(existing, 1);
    notify("Сұрақ таңдаулылардан алынды.");
  } else {
    store.favoriteQuestions.unshift({ id: question.id, question: structuredClone(question), addedAt: todayKey() });
    store.favoriteQuestions = store.favoriteQuestions.slice(0, 200);
    notify("Сұрақ таңдаулыларға қосылды.");
  }
  void saveStore();
  render();
}
async function startFavoriteReview() {
  if (!canStartTest()) return;
  const questions = visibleFavoriteItems().map((item) => item.question);
  if (!questions.length) { notify(localDevelopment ? "Таңдаулы сұрақтар әзірге жоқ. Тест кезінде ☆ батырмасымен қос." : "Бұл жария режимде сарапшы мақұлдаған таңдаулы сұрақтар әзірге жоқ."); return; }
  await openTestSession({ mode: "favorites", title: "Таңдаулы сұрақтарды қайталау", questions: shuffle(questions), seconds: Math.max(10, questions.length * 2) * 60 });
}

function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  return `${String(Math.floor(safe / 60)).padStart(2,"0")}:${String(safe % 60).padStart(2,"0")}`;
}
function updateTimer() {
  if (!state.activeTest || state.activeTest.finished) return;
  const remaining = Math.ceil((state.activeTest.endsAt - Date.now()) / 1000);
  if (state.view === "taking") {
    const node = document.querySelector("#timer-value");
    if (node) node.textContent = formatTime(remaining);
    document.querySelector(".timer-pill")?.classList.toggle("urgent", remaining <= 60);
  }
  if (remaining <= 0) void finishTest();
}
function isAnswered(value) {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}
function persistActiveTest() { store.activeTest = state.activeTest; void saveStore(); }
function goToQuestion(index) {
  const test = state.activeTest;
  if (!test || index < 0 || index >= test.questions.length) return;
  const next = test.questions[index];
  test.index = index;
  test.lastBySubject[next.subjectId] = index;
  persistActiveTest();
  render();
  document.querySelector(".question-prompt")?.focus();
}
function responseLabel(question, response) {
  if (!isAnswered(response)) return "Жауап берілмеді";
  if (question.questionType === "single-choice" || question.questionType === "context-single-choice") return question.answers[response] || "Жауап берілмеді";
  if (question.questionType === "multiple-select") return response.map((index) => question.answers[index]).filter(Boolean).join(", ");
  if (question.questionType === "matching") return Object.entries(response).map(([leftId,rightId]) => {
    const pair = question.pairs.find((item) => item.leftId === leftId);
    const right = getMatchingOptions(question).find((item) => item.id === rightId);
    return pair && right ? `${pair.left} — ${right.text}` : "";
  }).filter(Boolean).join("; ") || "Жауап берілмеді";
  return "Жауап берілмеді";
}

const QUESTION_STATUS_LABELS = {
  "source-verified": "Дереккөзбен салыстырылған",
  approved: "Сарапшы мақұлдаған",
};

function questionStatusSummary(test) {
  if (!["subject-practice", "full-exam", "diagnostic", "personal-practice", "quick", "favorites"].includes(test.mode)) return "";
  const counts = Object.keys(QUESTION_STATUS_LABELS).map((status) => test.questions.filter((item) => item.reviewStatus === status).length);
  if (counts.every((count) => count === 0)) return "";
  return `${counts[0]} сұрақ дереккөзбен салыстырылған · ${counts[1]} сұрақты сарапшы мақұлдаған.`;
}

function contextBlock(test, question) {
  if (!question.context) return "";
  const related = test.mode === "full-exam" && question.contextId
    ? test.questions.filter((item) => item.subjectId === question.subjectId && item.contextId === question.contextId)
    : [];
  const step = related.length > 1 ? ` · ${related.indexOf(question) + 1}/${related.length}` : "";
  const text = escapeHtml(question.context).replace(/\r?\n/g, "<br>");
  return `<details open class="question-context"><summary>Ортақ мәнмәтін${step}</summary><div>${text}</div></details>`;
}

function takingView() {
  const test = state.activeTest;
  if (!test) { state.view = "tests"; return testsView(); }
  const question = test.questions[test.index];
  const chosen = test.answers[test.index];
  const answered = Object.values(test.answers).filter(isAnswered).length;
  const unanswered = test.questions.length - answered;
  const subjectNav = test.subjectIds.map((id) => {
    const firstIndex = test.questions.findIndex((item) => item.subjectId === id);
    const currentIndex = test.lastBySubject[id] ?? firstIndex;
    const answeredHere = test.questions.filter((item,index) => item.subjectId === id && isAnswered(test.answers[index])).length;
    return `<button class="subject-switch ${question.subjectId === id ? "active" : ""}" data-action="go-subject" data-subject="${id}" data-index="${currentIndex}" aria-pressed="${question.subjectId === id}"><strong>${escapeHtml(subjectName(id))}</strong><small>${answeredHere} / ${test.questions.filter((item)=>item.subjectId===id).length}</small></button>`;
  }).join("");
  const answerMarkup = question.questionType === "matching"
    ? `<div class="matching-list">${question.pairs.map((pair) => `<label class="matching-row"><span>${escapeHtml(pair.left)}</span><select data-action="match-answer" data-left="${escapeHtml(pair.leftId)}" aria-label="${escapeHtml(pair.left)} жауабын таңда"><option value="">Таңда…</option>${getMatchingOptions(question).map((option)=>`<option value="${escapeHtml(option.id)}" ${chosen?.[pair.leftId] === option.id ? "selected" : ""}>${escapeHtml(option.text)}</option>`).join("")}</select></label>`).join("")}</div>`
    : `<div class="answer-list">${question.answers.map((answer,index)=>{const selected=Array.isArray(chosen)?chosen.includes(index):chosen===index;return `<button class="answer-choice ${selected?"selected":""}" data-action="answer" data-index="${index}" aria-pressed="${selected}"><span class="answer-key">${question.questionType === "multiple-select" ? selected ? "✓" : "□" : String.fromCharCode(65 + index)}</span>${escapeHtml(answer)}</button>`;}).join("")}</div>`;
  const modeLabel = ({ combo: "ҚЫСҚА КОМБО ДЕМО · РЕСМИ ЕМЕС", "single-demo": "ҚЫСҚА ПӘНДІК ДЕМО · РЕСМИ ЕМЕС", "subject-practice": "ЖЕКЕ ПӘНДІК ПРАКТИКА · РЕСМИ ЕМЕС", "full-exam": "ҰБТ ҮЛГІСІНДЕГІ ОҚУ СИМУЛЯЦИЯСЫ · РЕСМИ ЕМЕС", review: "ҚАТЕ СҰРАҚТАРДЫ ҚАЙТАЛАУ", diagnostic: "ПӘНДІК ДИАГНОСТИКА", "personal-practice": "ЖЕКЕ ЖАТТЫҒУ", quick: "ЖЫЛДАМ ЖАТТЫҒУ · РЕСМИ ЕМЕС", favorites: "ТАҢДАУЛЫ СҰРАҚТАРДЫ ҚАЙТАЛАУ" })[test.mode] || "ОҚУ ТЕСТІ";
  const favorite = isFavoriteQuestion(question.id);
  const questionStatus = QUESTION_STATUS_LABELS[question.reviewStatus];
  const modeNotice = test.mode === "combo" || test.mode === "single-demo"
    ? "Бұл қысқа демода сарапшы бекітпеген үлгілер болуы мүмкін. Нәтиже ресми ҰБТ балы емес."
    : questionStatusSummary(test) || "Бұл тест оқу ұпайын есептейді.";
  return `${pageHeading(modeLabel, escapeHtml(test.title), "Жауаптарың сақталады. Алдыңғы/келесі батырмаларын немесе сұрақ нөмірлерін пайдалан.", `<button class="button button-quiet button-small" data-action="finish-now">Тестті аяқтау</button>`)}
    <div class="test-surface"><section class="card test-main-card"><div class="subject-switcher" data-subject-count="${test.subjectIds.length}">${subjectNav}</div><div class="test-topline"><span class="test-kind"><span>▤</span> ${escapeHtml(question.topicTitle)} · ${test.questions.length} сұрақ</span><span class="mobile-question-count">Сұрақ ${test.index + 1} / ${test.questions.length}</span><span class="timer-pill"><span aria-hidden="true">◷</span><span id="timer-value">${formatTime(Math.ceil((test.endsAt - Date.now()) / 1000))}</span></span></div>
      <progress class="exam-progress" aria-label="Жауап берілген сұрақтар" value="${answered}" max="${test.questions.length}"></progress><span class="question-subject">${escapeHtml(question.subject)} · ${question.difficulty === "easy" ? "жеңіл" : question.difficulty === "medium" ? "орташа" : "күрделі"}</span><div class="question-number"><span class="desktop-question-count">Сұрақ ${test.index + 1} / ${test.questions.length} · </span>${question.questionType === "multiple-select" ? "Бір немесе бірнеше дұрыс жауап" : question.questionType === "matching" ? "Сәйкестік" : "Бір дұрыс жауап"}${questionStatus ? ` · ${questionStatus}` : ""}</div>${contextBlock(test, question)}${question.media ? `<img class="question-media" src="${escapeHtml(question.media.src)}" alt="${escapeHtml(question.media.alt)}" loading="lazy">` : ""}<h2 class="question-prompt" tabindex="-1">${escapeHtml(question.prompt)}</h2>
      ${answerMarkup}<div class="question-tools"><button class="button button-quiet button-small favorite-toggle ${favorite ? "active" : ""}" type="button" data-action="toggle-favorite" data-id="${escapeHtml(question.id)}" aria-pressed="${favorite}">${favorite ? "★ Таңдаулыда" : "☆ Таңдаулыға қосу"}</button>${isAnswered(chosen) ? `<button class="button button-quiet button-small" data-action="clear-answer">Жауапты өшіру</button>` : ""}</div><div class="question-actions"><button class="button button-quiet" data-action="previous" ${test.index === 0 ? "disabled" : ""}>Алдыңғы сұрақ</button><button class="button button-quiet question-map-toggle" type="button" data-action="toggle-question-map" aria-label="Сұрақтар тізімі" aria-controls="test-question-panel" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></button><button class="button button-primary" data-action="next"><span class="desktop-next-label">Келесі сұрақ</span><span class="mobile-next-label">${test.index === test.questions.length - 1 ? "Аяқтау" : "Келесі сұрақ"}</span></button></div>
    </section><aside class="card test-side-card" id="test-question-panel" aria-label="Сұрақтар тізімі"><div class="question-map-title"><strong>Сұрақтар</strong><small>${answered}/${test.questions.length} жауап</small></div><div class="question-map">${test.questions.map((_,index)=>`<button class="map-button ${index === test.index ? "current" : ""} ${isAnswered(test.answers[index]) ? "answered" : ""}" data-action="go-question" data-index="${index}"  ${index === test.index ? 'aria-current="step" ' : ""}aria-label="${index + 1}-сұрақ${isAnswered(test.answers[index]) ? ", жауап берілді" : ", жауап жоқ"}">${index + 1}</button>`).join("")}</div><div class="legend"><span><i class="current"></i> Ағымдағы</span><span><i class="answered"></i> Жауап берілді</span><span><i></i> Жауап жоқ</span></div><div class="notice"><span>ⓘ</span><span>${modeNotice}</span></div><button class="button button-quiet button-small" data-action="finish-now">Тестті аяқтау</button></aside></div>
    ${state.finishConfirm ? `<div class="finish-overlay"><section class="finish-dialog" role="dialog" aria-modal="true" aria-labelledby="finish-title"><div class="eyebrow">ТЕСТТІ АЯҚТАУ</div><h2 id="finish-title">Нәтижені есептейік пе?</h2><p>${formatTime(Math.ceil((test.endsAt-Date.now())/1000))} уақыт қалды. Жауапсыз ${unanswered} сұрақ бар. Жауапсыз сұрақтар 0 балл болады.</p><div><button class="button button-quiet" data-action="keep-testing">Тестке қайту</button><button class="button button-danger" data-action="confirm-finish">Қорытындылау</button></div></section></div>` : ""}`;
}

async function finishTest() {
  const test = state.activeTest;
  if (!test || test.finished) return;
  clearInterval(state.timer); state.timer = null;
  test.finished = true;
  test.scoring = scoreTest(test.questions, test.answers);
  test.correct = test.scoring.correct;
  test.partial = test.scoring.partial;
  test.points = test.scoring.points;
  test.maxPoints = test.scoring.maxPoints;
  test.percent = test.scoring.percent;
  test.total = test.questions.length;
  test.date = todayKey();
  test.elapsedMinutes = Math.max(1, Math.round((Math.min(Date.now(), test.endsAt) - test.startedAt) / 60000));
  test.bySubject = test.scoring.bySubject;
  test.byTopic = test.scoring.byTopic;
  const attempt = { id: crypto.randomUUID(), mode: test.mode, title: test.title, date: test.date, correct: test.correct, partial: test.partial, points: test.points, maxPoints: test.maxPoints, percent: test.percent, total: test.total, elapsedMinutes: test.elapsedMinutes, bySubject: test.bySubject, byTopic: test.byTopic };
  store.attempts.unshift(attempt);
  store.minutesByDate[test.date] = (store.minutesByDate[test.date] || 0) + test.elapsedMinutes;
  updateReviewQueue(test);
  recordPracticeSeen(test);
  store.latestResult = test;
  store.activeTest = null;
  await saveStore();
  state.finishConfirm = false; state.view = "results"; render();
}

function updateReviewQueue(test) {
  const items = new Map(store.reviewItems.map((item) => [item.id, item]));
  test.questions.forEach((question, index) => {
    const outcome = test.scoring.answers[index]?.status === "correct";
    if (test.mode === "review" || test.mode === "favorites") {
      const current = items.get(question.id);
      if (current && isAnswered(test.answers[index])) items.set(question.id, scheduleSpacedReview(current, outcome, test.date));
      return;
    }
    if (outcome) return;
    const current = items.get(question.id) || {
      id: question.id,
      question,
      repetitions: 0,
      intervalDays: 1,
      dueAt: test.date,
      lastReviewedAt: test.date,
      lastOutcome: "incorrect",
    };
    items.set(question.id, scheduleSpacedReview({ ...current, question }, false, test.date));
  });
  store.reviewItems = [...items.values()].slice(-100);
}

function resultsView() {
  const test = state.activeTest;
  if (!test?.finished) { state.view = "home"; return homeView(); }
  const pct = test.percent ?? accuracy(test);
  const heading = test.mode === "diagnostic" ? diagnosticLevel(test.scoring, test.questions.length) : pct >= 80 ? "Мықты нәтиже!" : pct >= 55 ? "Жақсы қадам." : "Қайталап, тағы байқап көр.";
  const previous = store.attempts.slice(1).find((attempt) => attemptComparisonKey(attempt) === attemptComparisonKey(test));
  const weakest = [...(test.byTopic || [])].filter((topic) => topic.points < topic.maxPoints).sort((a,b) => a.points/a.maxPoints - b.points/b.maxPoints);
  const checkedQuestions = questionStatusSummary(test);
  return `${pageHeading("ОҚУ НӘТИЖЕСІ", "Тест аяқталды.", "Бұл — осы жаттығудағы оқу ұпайы. ҰТО-ның ресми нәтижесі немесе грантқа түсу болжамы емес.")}
    <section class="result-hero"><div class="score-ring"><div><strong>${pct}%</strong><small>оқу ұпайының үлесі</small></div></div><div class="result-copy"><div class="eyebrow">${escapeHtml(test.title)}</div><h2>${heading}</h2><p>${test.points}/${test.maxPoints} оқу ұпайы · ${test.correct} дұрыс · ${test.partial} жартылай · ${test.scoring.incorrect} қате · ${test.scoring.unanswered} жауапсыз · ${test.elapsedMinutes} минут.</p><div class="hero-actions"><button class="button button-primary" data-action="retry-test">Қайта тапсыру</button><button class="button button-white" data-action="share-result">Нәтижемен бөлісу</button><button class="button button-quiet button-small" data-action="retry-missed" ${!test.scoring.answers.some((item)=>item.status !== "correct") ? "disabled" : ""}>Қате сұрақтарды қайталау</button></div></div></section>
    ${checkedQuestions ? `<p class="notice">${checkedQuestions}</p>` : ""}
    ${previous ? `<div class="notice"><span>↕</span><span>Алдыңғы салыстырмалы нәтиже ${accuracy(previous)}%. Қазіргі нәтиже ${pct}%.</span></div>` : ""}
    <div class="section-row"><div><div class="eyebrow">ПӘН БОЙЫНША</div><h2>Қай жерді қайталау керек?</h2></div></div><div class="result-breakdown">${test.bySubject.map((part)=>`<div class="result-subject"><strong>${escapeHtml(part.subject)}</strong><span>${part.points}/${part.maxPoints} балл · ${part.correct} дұрыс · ${part.partial} жартылай</span><meter class="result-meter" aria-label="${escapeHtml(part.subject)} ұпайы" min="0" max="${part.maxPoints || 1}" value="${part.points}"></meter></div>`).join("")}</div>
    ${weakest.length ? `<div class="section-row"><div><div class="eyebrow">ӘЛСІЗ ТАҚЫРЫПТАР</div><h2>Қайталауды осы жерден баста</h2></div></div><div class="result-breakdown">${weakest.map((item)=>`<div class="result-subject"><strong>${escapeHtml(item.topic)}</strong><span>${item.points}/${item.maxPoints} балл · ${escapeHtml(item.subject)}</span><button class="section-link" data-action="report-topic" data-topic="${escapeHtml(item.topicId)}">Тақырыпты қате белгілеу</button></div>`).join("")}</div>` : ""}
    <div class="section-row"><div><div class="eyebrow">ЖАУАПТАРДЫ ТАЛДАУ</div><h2>Неге дұрыс, қай жері қате?</h2></div></div><div class="review-list">${test.questions.map((question, index) => questionFeedback(test, question, index)).join("")}</div>
    ${testNotice()}`;
}

function questionFeedback(test, question, index) {
  const result = test.scoring.answers[index];
  const correct = result.status === "correct";
  const outcome = { correct: "ДҰРЫС", partial: "ЖАРТЫЛАЙ", incorrect: "ҚАЙТА ҚАРА", unanswered: "ЖАУАПСЫЗ" }[result.status];
  const expected = question.questionType === "multiple-select" ? question.correctIndices
    : question.questionType === "matching" ? Object.fromEntries(question.pairs.map((pair) => [pair.leftId, pair.rightId]))
    : question.correctIndex;
  const book = studyBookByTopic.get(`${question.subjectId}:${question.topicId}`);
  const explanation = question.explanation ? escapeHtml(question.explanation).replace(/\r?\n/g, "<br>") : "Бұл сұраққа түсіндірме әзірленбеген.";
  return `<article class="review-item ${correct ? "correct" : "incorrect"}">
    <div class="eyebrow">${escapeHtml(question.subject)} · ${escapeHtml(question.topicTitle)} · ${result.points}/${result.maxPoints} балл · ${outcome}</div>
    <h3>${index + 1}. ${escapeHtml(question.prompt)}</h3>
    ${question.context ? `<details class="question-context"><summary>Ортақ мәнмәтін</summary><p>${escapeHtml(question.context).replace(/\r?\n/g, "<br>")}</p></details>` : ""}
    <p>Сенің жауабың: <strong>${escapeHtml(responseLabel(question, test.answers[index]))}</strong></p>
    <p>Дұрыс жауап: <strong>${escapeHtml(responseLabel(question, expected))}</strong></p>
    <p><strong>Түсіндірме</strong><br>${explanation}</p>
    <div class="history-card-actions">
      ${book ? `<button type="button" class="button button-quiet button-small" data-action="read-related-material" data-id="${escapeHtml(question.id)}">${escapeHtml(book.title)}</button>` : ""}
      <button type="button" class="button button-quiet button-small ${isFavoriteQuestion(question.id) ? "active" : ""}" data-action="toggle-favorite" data-id="${escapeHtml(question.id)}" aria-pressed="${isFavoriteQuestion(question.id)}">${isFavoriteQuestion(question.id) ? "★ Таңдаулыда" : "☆ Таңдаулыға қосу"}</button>
      <button type="button" class="button button-quiet button-small" data-action="report-question" data-id="${escapeHtml(question.id)}">Қате туралы белгі беру</button>
    </div></article>`;
}

function reportDialogView() {
  if (!state.reportQuestionId) return "";
  const question = state.activeTest?.questions.find((item) => item.id === state.reportQuestionId)
    || store.latestResult?.questions.find((item) => item.id === state.reportQuestionId);
  if (!question) return "";
  const reportBody = state.reportDraftText
    ? `<div class="notice"><span>ⓘ</span><span>Өтініш дайын. Мәтінді көшіріп немесе файлды жүктеп, жоба иесіне өзің жібере аласың.</span></div><label class="field-label" for="question-report-text">Жіберуге дайын мәтін</label><textarea id="question-report-text" class="report-text" readonly rows="9">${escapeHtml(state.reportDraftText)}</textarea><div class="report-actions"><button class="button button-quiet" data-action="close-report">Жабу</button><button class="button button-quiet" data-action="download-report">Файлды жүктеу</button><button class="button button-primary" data-action="copy-report">Мәтінді көшіру</button></div>`
    : `<p class="report-question-meta">${escapeHtml(question.subject)} · ${escapeHtml(question.topicTitle || question.topicId)} · ID ${escapeHtml(question.id)} · v${escapeHtml(question.version || 1)}</p><form id="question-report-form" class="report-form"><label class="field-label">Қате түрі<select name="errorType" required><option value="answer-key">Жауап кілті күмәнді</option><option value="question-wording">Сұрақ түсініксіз</option><option value="answer-options">Жауап нұсқаларында қате бар</option><option value="explanation">Түсіндірмеде қате бар</option><option value="other">Басқа мәселе</option></select></label><label class="field-label" for="report-description">Қысқаша түсіндірме</label><textarea id="report-description" name="description" maxlength="500" rows="4" required placeholder="Қай жерін тексеру керек екенін қысқа жаз."></textarea><small>Аты-жөніңді немесе байланыс дерегіңді жазба. Өтініш бұл құрылғыдан автоматты түрде жіберілмейді.</small><div class="report-actions"><button class="button button-quiet" type="button" data-action="close-report">Болдырмау</button><button class="button button-primary" type="submit">Өтініш мәтінін дайындау</button></div></form>`;
  return `<div class="report-overlay"><section class="report-dialog" role="dialog" aria-modal="true" aria-labelledby="report-title"><div class="eyebrow">СҰРАҚТЫ ТЕКСЕРУ</div><h2 id="report-title">Мәселені хабарла</h2>${reportBody}</section></div>`;
}

function libraryBookList() {
  const terms = state.libraryQuery.trim().toLocaleLowerCase("kk").split(/\s+/).filter(Boolean);
  const matches = materials.filter((book) => (!state.librarySubject || book.subject === state.librarySubject)
    && terms.every((term) => [book.title, book.subject, book.tag, book.intro, ...book.sections].some((value) => value.toLocaleLowerCase("kk").includes(term))));
  return matches.length ? matches.map((book) => `<article class="book-card">
    <p class="eyebrow">${escapeHtml(book.subject)} · ${escapeHtml(book.tag)}</p>
    <h3>${escapeHtml(book.title)}</h3>
    <p>${escapeHtml(book.intro)}</p>
    <button class="button button-quiet button-small" data-action="read-material" data-id="${escapeHtml(book.id)}">${store.readMaterials.includes(book.id) ? "Қайталап оқу" : "Оқу"}</button>
  </article>`).join("") : '<p class="muted" role="status">Материал табылмады.</p>';
}

async function loadLibraryBooks() {
  if (libraryStatus !== "idle") return;
  libraryStatus = "loading";
  try {
    const library = await import("./library-content.js?v=4");
    materials.push(...library.additionalStudyMaterials);
    studyBookByTopic = library.studyBookByTopic;
    libraryStatus = "ready";
  } catch {
    libraryStatus = "unavailable";
  } finally {
    if (shouldLoadLibrary()) render();
  }
}

function shouldLoadLibrary() {
  return state.view === "results" || (state.view === "library" && state.libraryTab === "books" && !state.readerId);
}

function libraryBooksView() {
  const filters = [...new Set(materials.map((book) => book.subject))].sort((a, b) => a.localeCompare(b, "kk"));
  return `<div class="library-filters">
    <label class="field-label">Материал іздеу<input type="search" data-action="library-search" value="${escapeHtml(state.libraryQuery)}" autocomplete="off"></label>
    <label class="field-label">Пән<select data-action="library-subject"><option value="">Барлық пән</option>${filters.map((subject) => `<option value="${escapeHtml(subject)}" ${state.librarySubject === subject ? "selected" : ""}>${escapeHtml(subject)}</option>`).join("")}</select></label>
  </div>${libraryStatus === "ready" ? "" : libraryStatus === "unavailable"
    ? '<a class="button button-quiet" href="?view=library">Кітапхананы қайта жүктеу</a>'
    : '<p class="muted" role="status">Конспектілер жүктелуде…</p>'}
    <div class="library-grid" id="library-books">${libraryBookList()}</div>`;
}

function expectedResponse(question) {
  if (question.questionType === "multiple-select") return question.correctIndices || [];
  if (question.questionType === "matching") return Object.fromEntries((question.pairs || []).map((pair) => [pair.leftId, pair.rightId]));
  return question.correctIndex;
}

function favoritesLibraryView() {
  const items = visibleFavoriteItems();
  if (!items.length) return `<section class="card card-pad favorite-empty"><div class="eyebrow">ТАҢДАУЛЫ СҰРАҚТАР</div><h2>Әзірге бос</h2><p class="muted">Тест кезінде немесе нәтижені талдағанда «☆ Таңдаулыға қосу» батырмасын бас. Сұрақ осы жерде сақталып, кейін жеке қайталауға дайын болады.</p><button class="button button-primary" data-view="tests">Тест таңдау</button></section>`;
  return `<div class="section-row"><div><div class="eyebrow">ТАҢДАУЛЫ СҰРАҚТАР</div><h2>${items.length} сұрақ жиналды</h2><p class="muted">Осы жинақты бір тест ретінде қайталауға болады.</p></div><button class="button button-primary" data-action="start-favorites-review" ${state.loadingTest ? "disabled" : ""}>Барлығын қайталау</button></div>
    <div class="favorite-list">${items.map((item) => {
      const question = item.question;
      return `<article class="card card-pad favorite-card"><div class="eyebrow">${escapeHtml(question.subject || subjectName(question.subjectId))} · ${escapeHtml(question.topicTitle || question.topicId || "Тақырып")}</div><h3>${escapeHtml(question.prompt)}</h3>
        <details><summary>Дұрыс жауап пен түсіндірме</summary><p><strong>Жауап:</strong> ${escapeHtml(responseLabel(question, expectedResponse(question)))}</p><p>${escapeHtml(question.explanation || "Түсіндірме әзірленбеген.").replace(/\r?\n/g, "<br>")}</p></details>
        <div class="history-card-actions"><button class="button button-quiet button-small" data-action="toggle-favorite" data-id="${escapeHtml(question.id)}" aria-pressed="true">★ Таңдаулыдан алу</button><small class="muted">${item.addedAt ? formatDate(item.addedAt, { day: "numeric", month: "short" }) : ""}</small></div></article>`;
    }).join("")}</div>`;
}

function libraryView() {
  if (state.readerId) return readerView();
  const favoriteCount = visibleFavoriteItems().length;
  return `${pageHeading("ТЕГІН КІТАПХАНА", "Қайталауға керек материал бір жерде.", "Қысқа авторлық конспектілер мен есте сақтауды тексеретін кестелер. Материалдарды өзіңе ыңғайлы ретпен аш.")}
    <div class="tabs" role="group" aria-label="Кітапхана бөлімі"><button class="tab-button ${state.libraryTab === "books" ? "active" : ""}" data-action="library-tab" data-tab="books" aria-pressed="${state.libraryTab === "books"}">Оқу кітапшалары</button><button class="tab-button ${state.libraryTab === "tables" ? "active" : ""}" data-action="library-tab" data-tab="tables" aria-pressed="${state.libraryTab === "tables"}">Кестелер</button><button class="tab-button ${state.libraryTab === "flashcards" ? "active" : ""}" data-action="library-tab" data-tab="flashcards" aria-pressed="${state.libraryTab === "flashcards"}">Флеш-карталар</button><button class="tab-button ${state.libraryTab === "history" ? "active" : ""}" data-action="library-tab" data-tab="history" aria-pressed="${state.libraryTab === "history"}">Тарих оқиғалары</button><button class="tab-button ${state.libraryTab === "favorites" ? "active" : ""}" data-action="library-tab" data-tab="favorites" aria-pressed="${state.libraryTab === "favorites"}">★ Таңдаулылар${favoriteCount ? ` · ${favoriteCount}` : ""}</button><button class="tab-button ${state.libraryTab === "links" ? "active" : ""}" data-action="library-tab" data-tab="links" aria-pressed="${state.libraryTab === "links"}">Ресми дереккөздер</button></div>
    ${state.libraryTab === "books" ? libraryBooksView() : state.libraryTab === "tables" ? tablesView() : state.libraryTab === "flashcards" ? topicFlashcardsView() : state.libraryTab === "history" ? historyLibraryView() : state.libraryTab === "favorites" ? favoritesLibraryView() : officialLinksView()}`;
}

function filteredTopicFlashcards() {
  return topicFlashcards.filter((card) => !state.topicFlashSubject || card.topic === state.topicFlashSubject);
}

function topicFlashcardsView() {
  const filtered = filteredTopicFlashcards();
  const card = filtered[state.topicFlashIndex];
  const options = [...new Set(topicFlashcards.map(({ topic }) => topic))].sort((a, b) => a.localeCompare(b, "kk"));
  return `<section class="topic-flashcard-grid">
    <label class="field-label">Пән<select data-action="topic-flash-subject"><option value="">Барлық пән</option>${options.map((topic) => `<option value="${escapeHtml(topic)}" ${topic === state.topicFlashSubject ? "selected" : ""}>${escapeHtml(topic)}</option>`).join("")}</select></label><article class="history-flashcard ${state.topicFlashRevealed ? "revealed" : ""}">
    <span class="eyebrow">${escapeHtml(card.topic)} · ${state.topicFlashIndex + 1}/${filtered.length}</span>
    <h3>${escapeHtml(card.prompt)}</h3>
    ${state.topicFlashRevealed ? `<p><strong>Жауап:</strong> ${escapeHtml(card.answer)}</p>` : '<p class="muted">Жауабын өзің ойлап, содан кейін аш.</p>'}
    <div class="history-card-actions"><button class="button button-primary button-small" data-action="topic-flash-reveal">${state.topicFlashRevealed ? "Жауап ашылды" : "Жауабын ашу"}</button><button class="button button-quiet button-small" data-action="topic-flash-next">Келесі карточка</button></div>
  </article></section>`;
}

function filterHistoryEvents(events) {
  const query = state.historyQuery.trim().toLowerCase();
  const century = Number(state.historyCentury);
  return events.filter((event) => event.region === state.historyRegion
    && (state.historyCentury === "all"
      || (state.historyCentury === "ancient" && event.year < 0)
      || (century > 0 && event.year <= century * 100 && event.endYear > (century - 1) * 100))
    && (!query || `${event.title} ${event.date}`.toLowerCase().includes(query)));
}

function resetHistoryQuiz() {
  historyQuizQuestions = null;
  state.historyTestIndex = 0;
  state.historyTestScore = 0;
  state.historyTestAnswered = false;
  historyAnswerOptions.clear();
}

function resetHistorySelection() {
  state.historyIndex = 0;
  state.historyVisibleCount = historyPageSize;
  state.historyFlashRevealed = false;
  resetHistoryQuiz();
}

function historyOptions(event) {
  if (!historyAnswerOptions.has(event.id)) {
    const related = historyEvents.filter((other) => other.dateKind === event.dateKind && other.date !== event.date);
    related.sort((a, b) => Math.abs(a.year - event.year) - Math.abs(b.year - event.year));
    const closest = [...new Set(related.map((other) => other.date))].slice(0, 8);
    const distractors = shuffle(closest).slice(0, 3);
    historyAnswerOptions.set(event.id, shuffle([event.date, ...distractors]));
  }
  return historyAnswerOptions.get(event.id);
}

function historySource(event) {
  return `<a class="source-link" href="${escapeHtml(event.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(event.source)}</a>`;
}

function historyLibraryView() {
  if (historyEvents === null) {
    return historyRequest
      ? '<p class="notice" role="status">Тарихи оқиғалар жүктеліп жатыр…</p>'
      : '<section class="card card-pad"><p role="status">Тарихи оқиғалар ашылмады.</p><button class="button button-quiet button-small" data-action="history-retry">Қайта жүктеу</button></section>';
  }
  const regionEvents = historyEvents.filter((event) => event.region === state.historyRegion);
  const centuries = Array.from({ length: 21 }, (_, index) => index + 1)
    .filter((century) => regionEvents.some((event) => event.year <= century * 100 && event.endYear > (century - 1) * 100));
  const filtered = filterHistoryEvents(regionEvents);
  const current = filtered[state.historyIndex % Math.max(1, filtered.length)];
  const testEvents = historyQuizQuestions ??= shuffle(filtered).slice(0, historyQuizSize);
  const testEvent = testEvents[state.historyTestIndex];
  const options = testEvent ? historyOptions(testEvent) : [];
  const flashCard = current ? `<article class="history-flashcard ${state.historyFlashRevealed ? "revealed" : ""}">
      <span class="eyebrow">Тарихи карточка · ${state.historyIndex % filtered.length + 1}/${filtered.length}</span>
      <h3>${escapeHtml(current.title)}</h3>
      ${state.historyFlashRevealed ? `<p><strong>${escapeHtml(current.date)}</strong></p>${historySource(current)}` : '<p class="muted">Датаны есіңе түсіріп, жауабын аш.</p>'}
      <div class="history-card-actions">${state.historyFlashRevealed ? "" : '<button class="button button-primary button-small" data-action="history-flash-reveal">Жауабын ашу</button>'}<button class="button button-quiet button-small" data-action="history-flash-next">Келесі карта</button></div>
    </article>` : '<section class="card card-pad"><p class="muted">Іздеу шарттарына сай тарихи оқиға табылмады.</p></section>';
  const test = testEvent ? `<section class="card card-pad history-test">
      <div class="eyebrow">ЖАТТАУ ТЕСТІ · ${state.historyTestIndex + 1}/${testEvents.length}</div>
      <h3>${escapeHtml(testEvent.title)}</h3>
      <div class="answer-list">${options.map((date, index) => `<button class="answer-choice" type="button" data-action="history-test-answer" data-index="${index}" ${state.historyTestAnswered ? "disabled" : ""}><span class="answer-key" aria-hidden="true">${"ABCD"[index]}</span>${escapeHtml(date)}</button>`).join("")}</div>
      ${state.historyTestAnswered ? `<p class="history-test-result" aria-live="polite">Дұрыс жауап: <strong>${escapeHtml(testEvent.date)}</strong>. Ұпай: ${state.historyTestScore}/${testEvents.length}</p>${historySource(testEvent)} <button class="button button-quiet button-small" data-action="history-test-next">${state.historyTestIndex + 1 === testEvents.length ? "Қорытындыны көру" : "Келесі сұрақ"}</button>` : ""}
    </section>` : testEvents.length
    ? `<section class="card card-pad history-test"><h3>Тест қорытындысы</h3><p class="history-test-result" role="status">Дұрыс жауап: <strong>${state.historyTestScore}/${testEvents.length}</strong></p><button class="button button-quiet button-small" data-action="history-test-reset">Қайта бастау</button></section>`
    : '<section class="card card-pad"><p class="muted">Тестке арналған оқиға табылмады.</p></section>';
  const cards = filtered.slice(0, state.historyVisibleCount).map((event) => `<article class="history-event-card"><div><span class="eyebrow">${escapeHtml(event.date)}</span><h3>${escapeHtml(event.title)}</h3></div>${historySource(event)}</article>`).join("");
  return `<section class="history-library">
    <div class="history-toolbar">
      <div class="choice-grid">${["kazakhstan","world"].map((region) => `<button class="subject-choice ${state.historyRegion === region ? "selected" : ""}" data-action="history-region" data-region="${region}" aria-pressed="${state.historyRegion === region}">${region === "kazakhstan" ? "Қазақстан тарихы" : "Дүниежүзі тарихы"}</button>`).join("")}</div>
      <label class="field-label">Іздеу<input type="search" data-action="history-search" value="${escapeHtml(state.historyQuery)}" placeholder="Оқиға, жыл немесе түсінік"></label>
      <label class="field-label">Кезең<select data-action="history-century"><option value="all">Барлығы</option><option value="ancient" ${state.historyCentury === "ancient" ? "selected" : ""}>Біздің заманымызға дейін</option>${centuries.map((century) => `<option value="${century}" ${state.historyCentury === String(century) ? "selected" : ""}>${century}-ғасыр</option>`).join("")}</select></label>
    </div>
    <div class="notice"><span>ⓘ</span><span>${filtered.length} оқиға. Даталар ҰТО-ның дайындық кестесінен алынды. Жаттау тесті осы кестеге сүйенеді.</span></div>
    <div class="history-learning-grid">${flashCard}${test}</div>
    <div class="section-row"><div><div class="eyebrow">ТАРИХИ ОҚИҒАЛАР</div><h2>${state.historyRegion === "kazakhstan" ? "Қазақстан" : "Дүниежүзі"} · күндер мен деректер</h2></div></div>
    <div class="history-event-list">${cards || '<p class="muted">Оқиға табылмады.</p>'}</div>
    ${filtered.length > state.historyVisibleCount ? '<button class="button button-quiet button-small" data-action="history-more">Тағы оқиға көрсету</button>' : ""}
  </section>`;
}

function materialTestSubjectId(book) {
  if (book.subjectId) return book.subjectId;
  return {
    "Математикалық сауаттылық": "math-literacy",
    "Қазақстан тарихы": "kazakhstan-history",
    "Биология": "biology",
    "Химия": "chemistry",
    "Оқу сауаттылығы": "reading-literacy",
    "Физика": "physics",
    "Ағылшын тілі": "english",
  }[book.subject] || "";
}

function readerView() {
  const book = materials.find((item)=>item.id === state.readerId);
  if (!book) { state.readerId = null; return libraryView(); }
  const source = book.source ? `<p><a class="source-link" href="${escapeHtml(book.source[1])}" target="_blank" rel="noopener noreferrer">${escapeHtml(book.source[0])}</a></p>` : "";
  const testSubjectId = materialTestSubjectId(book);
  const testButton = testSubjectId
    ? `<button class="button button-primary" data-action="material-topic-test" data-subject="${escapeHtml(testSubjectId)}">Тиісті тақырыптық тестке өту</button>`
    : "";
  return `<button class="button button-quiet button-small" data-action="close-reader">${resultReaderReturn ? "Нәтижеге қайту" : "Кітапханаға қайту"}</button><div class="section-row"><div><div class="eyebrow">${escapeHtml(book.tag)} · ${escapeHtml(book.subject)}</div><h2>${escapeHtml(book.title)}</h2></div></div><article class="card reader-card"><h2>${escapeHtml(book.title)}</h2><p>${escapeHtml(book.intro)}</p>${book.sections.map((paragraph)=>`<p>${escapeHtml(paragraph)}</p>`).join("")}<div class="reader-callout"><strong>${escapeHtml(book.check)}</strong></div>${source}<div class="reader-actions"><button class="button button-primary" data-action="mark-read" data-id="${escapeHtml(book.id)}">${store.readMaterials.includes(book.id) ? "Қайталағаның белгіленді" : "Қайталадым деп белгілеу"}</button>${testButton}</div></article>`;
}

function tablesView() {
  const table = tables[state.tableId] || tables.history;
  return `<section class="card card-pad"><div class="selector-title"><strong>Өзіңді тексеретін кесте</strong><small>Меңгергеніңді белгілесең, келесіде жалғастырасың.</small></div><div class="choice-grid" style="margin-bottom:14px">${Object.entries(tables).map(([id,item])=>`<button class="subject-choice ${state.tableId === id ? "selected" : ""}" data-action="table-choice" data-id="${id}" aria-pressed="${state.tableId === id}">${item.title.split(" · ")[0]}</button>`).join("")}</div><h2>${table.title}</h2><div class="table-wrap"><table class="study-table"><thead><tr>${table.columns.map((column)=>`<th>${column}</th>`).join("")}<th class="table-check">БЕЛГІЛЕУ</th></tr></thead><tbody>${table.rows.map((row,index)=>`<tr>${row.map((cell)=>`<td>${escapeHtml(cell)}</td>`).join("")}<td class="table-check"><button class="check-button ${store.checks[`${state.tableId}-${index}`] ? "done" : ""}" data-action="check-row" data-id="${state.tableId}-${index}">${store.checks[`${state.tableId}-${index}`] ? "Білемін" : "Тексер"}</button></td></tr>`).join("")}</tbody></table></div></section><div class="notice"><span>✦</span><span>Кестедегі ақпарат — қысқа қайталау құралы. Ережені толық түсіну үшін тиісті оқулықты да қара.</span></div>`;
}

function officialLinksView() {
  const links = [
    ["Ұлттық тестілеу орталығы", "ҰБТ форматы, пәндер мен ресми хабарламалар", "https://testcenter.kz/?page_id=23360"],
    ["ҰТО · Бейіндік пәндер", "Білім бағдарламасына сай пән жұбын тексер", "https://testcenter.kz/?custom_news_section=%D0%B1%D0%B5%D0%B9%D1%96%D0%BD%D0%B4%D1%96%D0%BA-%D0%BF%D3%99%D0%BD%D0%B4%D0%B5%D1%80&lang=kk"],
    ["ҰТО · Байқау тестілеуі", "Ресми байқау тесті туралы ақпарат", "https://testcenter.kz/?page_id=23360"],
  ];
  return `<div class="library-grid">${links.map(([title,description,url])=>`<article class="book-card"><span class="book-cover">ҰТО</span><div class="eyebrow">РЕСМИ САЙТ</div><h3>${title}</h3><p>${description}</p><a class="button button-quiet button-small" href="${url}" target="_blank" rel="noopener noreferrer">Ресми бетке өту</a></article>`).join("")}</div><div class="notice"><span>ⓘ</span><span>Ресми емтихан ақпараты өзгеруі мүмкін. Маңызды мерзімдер мен ережені ҰТО бетінен қайта тексер.</span></div>`;
}

function dayDate(offset) {
  const now = new Date(); const day = now.getDay() || 7; const monday = new Date(now); monday.setDate(now.getDate() - day + 1 + state.scheduleWeekOffset * 7 + offset); monday.setHours(12,0,0,0); return monday;
}
function dateFromKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
function weekOffsetForDate(date) {
  const weekday = date.getDay() || 7;
  const monday = new Date(date);
  monday.setDate(date.getDate() - weekday + 1);
  const currentMonday = dayDate(0);
  const dayNumber = (value) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / 86_400_000;
  return Math.round((dayNumber(monday) - dayNumber(currentMonday)) / 7);
}
function maxScheduleDate() {
  const date = new Date();
  date.setDate(date.getDate() + 90);
  date.setHours(12, 0, 0, 0);
  return date;
}
function maxScheduleKey() { return todayKey(maxScheduleDate()); }
function scheduleDateIsSelectable(dateKey) {
  return dateKey >= todayKey() && dateKey <= maxScheduleKey();
}
const scheduleDayNames = ["Дүйсенбі", "Сейсенбі", "Сәрсенбі", "Бейсенбі", "Жұма", "Сенбі", "Жексенбі"];

function adaptivePlanView() {
  const profile = store.studyProfile;
  const plannedSubjects = [...new Set([...mandatorySubjectIds, ...profile.profileSubjectIds])].filter((id) => subjectById.has(id));
  const today = todayKey();
  const plan = buildAdaptivePlan(store, today, plannedSubjects);
  const dateText = plan.daysLeft === null ? "Емтихан күнін кабинетте белгіле." : plan.daysLeft < 0
    ? "Белгіленген емтихан күні өтті." : plan.daysLeft === 0 ? "Емтихан бүгін." : `Емтиханға ${plan.daysLeft} күн қалды.`;
  const targetText = profile.targetScore === null ? "Мақсатты баллды кабинетте белгіле."
    : plan.baseline === null ? `Мақсат ${profile.targetScore}/140. Айырманы есептеу үшін таңдаған пән жұбыңмен толық тест тапсыр.`
    : `Соңғы толық тест ${plan.baseline}/140. Мақсат ${profile.targetScore}/140 · айырма ${plan.scoreGap} балл.`;
  const availability = scheduleDayNames.map((day, index) => `<label class="field-label">${day}<input
    type="number" name="day-${index}" min="0" max="240" step="5" inputmode="numeric"
    value="${profile.weeklyMinutes?.[index] ?? ""}" placeholder="${store.dailyGoalMinutes}"></label>`).join("");
  const rows = plan.days.map((item) => {
    const label = item.action === "review" ? "Кезегі келген сұрақтар"
      : item.action === "practice" ? `${subjectName(item.subjectId)} · ${item.topic}` : `${subjectName(item.subjectId)} · диагностика`;
    const action = item.action === "review" ? 'data-action="review-due"'
      : `data-action="start-planned-practice" data-subject="${escapeHtml(item.subjectId)}" data-topic="${escapeHtml(item.topicId || "")}"`;
    return `<li class="adaptive-day"><div><strong>${escapeHtml(label)}</strong><small>${formatDate(item.date)} · ${item.minutes} минут</small></div>
      ${item.date === today ? `<button class="button button-quiet button-small" ${action}>Бастау</button>` : ""}</li>`;
  }).join("");
  return `<section class="card card-pad adaptive-plan" id="adaptive-study-plan"><h2>Бейімделетін оқу жоспары</h2>
    <p>${dateText} ${targetText}</p>
    ${rows ? `<ul class="adaptive-days">${rows}</ul>` : `<p class="muted">${plan.daysLeft !== null && plan.daysLeft <= 0 ? "Жаңа күнді кабинетте белгілеуге болады." : "Алдағы күндерге қосымша оқу уақыты қажет емес."}</p>`}
    <details class="short-test"><summary>Апталық бос уақыт</summary>
      <form id="study-availability-form"><p>Минутпен енгіз. 0 — демалыс күні. Бос жолға күндік мақсат қолданылады.</p>
        <div class="choice-grid">${availability}</div><button class="button button-quiet button-small" type="submit">Уақытты сақтау</button>
      </form></details>
    <button class="section-link" data-view="profile">Мақсат пен күнді баптау</button></section>`;
}

function scheduleView() {
  const today = todayKey();
  const dayCards = scheduleDayNames.map((name,index)=>{
    const date = dayDate(index), dateKey = todayKey(date), tasks = store.tasks.filter((task)=>task.date === dateKey);
    const canAdd = scheduleDateIsSelectable(dateKey);
    return `<article class="day-card ${dateKey === today ? "today" : ""}"><div class="day-name">${name.toUpperCase()}</div><div class="day-date">${date.getDate()} ${new Intl.DateTimeFormat("kk-KZ",{month:"short"}).format(date)}</div>${tasks.length ? tasks.map((task)=>`<div class="day-task ${task.done?"done":""}"><strong>${escapeHtml(task.subject)}</strong><span>${task.minutes} мин</span><button data-action="toggle-task" data-id="${escapeHtml(task.id)}" aria-pressed="${task.done}">${task.done ? "Қайта ашу" : "Орындадым"}</button></div>`).join("") : `<div class="day-empty">${canAdd ? `Әзірге жоспар жоқ.<button class="day-add" data-action="schedule-add-day" data-date="${dateKey}" aria-label="Жоспар қосу · ${name}, ${formatDate(date)}"><span aria-hidden="true">+ </span>Жоспар қосу</button>` : "Бос күн"}</div>`}</article>`;
  }).join("");
  const validSubjects = subjects.map((subject)=>`<option value="${escapeHtml(subject.name)}">${escapeHtml(subject.name)}</option>`).join("");
  const weekTasks = store.tasks.filter((task)=>task.date >= todayKey(dayDate(0)) && task.date <= todayKey(dayDate(6)));
  const completedTasks = weekTasks.filter((task)=>task.done);
  const plannedMinutes = weekTasks.reduce((sum, task)=>sum + task.minutes, 0);
  const completedMinutes = completedTasks.reduce((sum, task)=>sum + task.minutes, 0);
  const weekStart = dayDate(0), weekEnd = dayDate(6), canMoveForward = dayDate(7) <= maxScheduleDate();
  const defaultDate = state.scheduleWeekOffset > 0 ? todayKey(weekStart) : today;
  const minutesToday = store.minutesByDate[today] || 0;
  const goal = store.dailyGoalMinutes || 30;
  return `${pageHeading("ӨЗ КЕСТЕҢ", "Дайындықты өз уақытыңа сыйғыз.", "Апталық жоспарыңды құр, орындалған тақырыпты белгіле. Кесте осы құрылғыда сақталады.")}
    ${adaptivePlanView()}
    <section class="card daily-goal-card"><div><div class="eyebrow">БҮГІНГІ ОҚУ МАҚСАТЫ</div><strong>${minutesToday} / ${goal} минут</strong><p>${minutesToday >= goal ? "Мақсат орындалды. Керемет!" : `Тағы ${goal - minutesToday} минут оқуға уақыт бөл.`}</p></div><form class="goal-inline-form" data-daily-goal-form><label class="field-label" for="schedule-daily-goal">Күндік мақсат</label><select id="schedule-daily-goal" name="dailyGoalMinutes">${[15,20,30,45,60,90,120].map((minutes)=>`<option value="${minutes}" ${goal===minutes?"selected":""}>${minutes} минут</option>`).join("")}</select><button class="button button-quiet button-small">Сақтау</button></form></section>
    <div class="schedule-toolbar"><div><div class="eyebrow">${state.scheduleWeekOffset === 0 ? "ОСЫ АПТА" : state.scheduleWeekOffset > 0 ? "КЕЛЕСІ АПТАЛАР" : "ӨТКЕН АПТАЛАР"}</div><strong>${formatDate(weekStart,{day:"numeric",month:"long"})} – ${formatDate(weekEnd,{day:"numeric",month:"long"})}</strong><div class="week-summary">${weekTasks.length} жоспар · ${completedTasks.length} орындалды · ${completedMinutes}/${plannedMinutes} минут</div></div><div class="week-controls"><button class="button button-quiet button-small" data-action="schedule-week" data-step="-1" aria-label="Алдыңғы апта">←</button><button class="button button-quiet button-small" data-action="schedule-current" ${state.scheduleWeekOffset === 0 ? "disabled" : ""}>Осы апта</button><button class="button button-quiet button-small" data-action="schedule-week" data-step="1" aria-label="Келесі апта" ${canMoveForward ? "" : "disabled"}>Келесі <span aria-hidden="true">→</span></button></div></div><div class="week-grid">${dayCards}</div>
    <form class="card add-task-card" id="add-task-form"><label class="field-label">Күні<input name="date" type="date" min="${today}" max="${maxScheduleKey()}" value="${defaultDate}" required></label><label class="field-label">Пән<select name="subject">${validSubjects}</select></label><label class="field-label">Уақыты<select name="minutes"><option value="15">15 минут</option><option value="20" selected>20 минут</option><option value="30">30 минут</option><option value="45">45 минут</option></select></label><button class="button button-primary">Кестеге қосу</button></form>
    <div class="notice"><span>✦</span><span>Ұзақ оқуға міндетті емессің: 15–20 минут зейін қойып оқу да пайдалы.</span></div>`;
}

function progressChart() {
  const monthly = state.progressRange === "month";
  const buckets = progressSeries(store.attempts, store.minutesByDate, todayKey(), state.progressRange);
  const selected = buckets.find((bucket) => bucket.start === state.selectedProgressDate) || buckets.at(-1);
  const showMinutes = state.progressMetric === "minutes";
  const max = showMinutes ? Math.max(1, ...buckets.map((bucket) => bucket.minutes)) : 100;
  const labelFor = (bucket) => {
    const format = { day: "numeric", month: "numeric" };
    const start = formatDate(bucket.start, format);
    return bucket.start === bucket.end ? start : `${start}–${formatDate(bucket.end, format)}`;
  };
  const chart = buckets.map((bucket) => {
    const value = showMinutes ? bucket.minutes : bucket.percent;
    const label = labelFor(bucket);
    const score = value === null ? "—" : `${value}${showMinutes ? " мин" : "%"}`;
    return `<button class="trend-column ${bucket === selected ? "selected" : ""}" type="button" data-action="select-progress-date" data-date="${bucket.start}" aria-pressed="${bucket === selected}" aria-label="${label} · ${score}"><span>${score}</span><i style="height:${value === null ? 0 : Math.round(value / max * 100)}%"${value === null ? ' hidden' : ''}></i><small>${label}</small></button>`;
  }).join("");
  const detail = showMinutes ? `${selected.minutes} минут` : selected.attempts
    ? `${selected.attempts} тест · орташа ${selected.percent}%` : "Сақталған тест нәтижесі жоқ";
  return `<section class="card card-pad progress-chart-card"><h2>Оқу барысы</h2>
    <div class="chart-heading"><div class="chart-controls" role="group" aria-label="График кезеңі">
      <button class="tab-button" type="button" data-action="progress-range" data-range="week" aria-pressed="${!monthly}">7 күн</button>
      <button class="tab-button" type="button" data-action="progress-range" data-range="month" aria-pressed="${monthly}">30 күн</button>
    </div><div class="chart-controls" role="group" aria-label="График өлшемі">
      <button class="tab-button" type="button" data-action="progress-metric" data-metric="score" aria-pressed="${!showMinutes}">Ұпай үлесі</button>
      <button class="tab-button" type="button" data-action="progress-metric" data-metric="minutes" aria-pressed="${showMinutes}">Оқу минуты</button>
    </div></div>
    <div class="trend-chart ${monthly ? "monthly-trend" : ""}" role="group" aria-label="Кезеңді таңдау">${chart}</div>
    <p class="chart-detail" aria-live="polite"><strong>${labelFor(selected)}</strong> · ${detail}</p>
  </section>`;
}

function historyComparisonView(attempts) {
  if (attempts.length < 2) return "";
  const reference = attempts.find((attempt) => attempt.id === state.comparisonReference) || attempts[0];
  const comparable = attempts.filter((attempt) => attempt.id !== reference.id && attemptComparisonKey(attempt) === attemptComparisonKey(reference));
  const match = comparable.find((attempt) => attempt.id === state.comparisonMatch) || comparable[0];
  const option = (attempt, selected) => `<option value="${escapeHtml(attempt.id)}" ${attempt === selected ? "selected" : ""}>${formatDate(attempt.date)} · ${escapeHtml(attempt.title)} · ${accuracy(attempt)}%</option>`;
  const difference = match ? accuracy(reference) - accuracy(match) : null;
  return `<div class="history-comparison" id="history-comparison"><h3>Екі нәтижені салыстыру</h3>
    <div class="history-comparison-fields">
      <label class="field-label">Негізгі тест<select data-action="compare-reference">${attempts.map((attempt) => option(attempt, reference)).join("")}</select></label>
      <label class="field-label">Салыстырылатын тест<select data-action="compare-match" ${match ? "" : "disabled"}>${match ? comparable.map((attempt) => option(attempt, match)).join("") : "<option>Тең тест жоқ</option>"}</select></label>
    </div>
    <p aria-live="polite">${match ? `${accuracy(reference)}% және ${accuracy(match)}% · айырма ${difference > 0 ? "+" : ""}${difference} пайыздық тармақ` : "Бір формат, пән құрамы және ұпай шкаласы бар тесттерді таңда."}</p>
  </div>`;
}

function reviewQueueView() {
  const reviewItems = visibleReviewItems().sort((left,right)=>left.dueAt.localeCompare(right.dueAt));
  const dueItems = reviewItems.filter((item)=>item.dueAt<=todayKey());
  const content = reviewItems.length ? `<div class="review-queue-list">${reviewItems.slice(0,12).map((item)=>`<article class="review-queue-item"><strong>${escapeHtml(item.question.subject)} · ${escapeHtml(item.question.topicTitle)}</strong><p>${escapeHtml(item.question.prompt)}</p><small>${item.dueAt<=todayKey()?"Қайталау уақыты келді":`Келесі қайталау: ${formatDate(item.dueAt,{day:"numeric",month:"short"})}`} · аралығы ${item.intervalDays} күн</small></article>`).join("")}</div>${reviewItems.length>12?`<p class="source-note">Тағы ${reviewItems.length-12} сұрақ жергілікті жинақта сақтаулы.</p>`:""}` : `<div class="recent-empty"><span class="empty-icon">✓</span><strong>Қате сұрақ әлі жоқ</strong><p>Тест нәтижесіндегі қате немесе жауапсыз сұрақтар осында жергілікті сақталады.</p></div>`;
  const queueLimitNotice = reviewItems.length >= 100 ? `<p class="source-note review-limit-note">Жергілікті жинақ ең көбі 100 сұрақ сақтайды. Жаңа қате сұрақ қосылғанда ең ерте қосылған жазба алмасады.</p>` : "";
  return `<section class="card card-pad review-queue-card"><div class="queue-heading"><div><div class="eyebrow">ЖЕКЕ ҚАТЕ СҰРАҚТАР ЖИНАҒЫ</div><h2>Аралықпен қайталау</h2><p>${reviewItems.length} сұрақ сақталған · ${dueItems.length} сұрақты бүгін қайталауға болады</p></div><div class="queue-actions"><button class="button button-primary button-small" type="button" data-action="review-due" ${dueItems.length?"":"disabled"}>Кезектегіні қайталау (${dueItems.length})</button>${reviewItems.length?`<button class="button button-quiet button-small" type="button" data-action="review-all">Барлығын қайталау</button>`:""}</div></div>${queueLimitNotice}${content}</section>`;
}

function recommendationsView(weakTopics, dueCount, minutesToday, goal) {
  const recommendations = [];
  if (dueCount) recommendations.push(`<article class="recommendation-card"><span class="recommendation-icon">↻</span><div><strong>${dueCount} қате сұрақты қайталау уақыты келді</strong><p>Алдымен сақталған сұрақтарыңды қайта орында.</p></div><button class="button button-quiet button-small" data-action="review-due">Қайталау</button></article>`);
  for (const topic of weakTopics.slice(0,3)) recommendations.push(`<article class="recommendation-card"><span class="recommendation-icon">◎</span><div><strong>${escapeHtml(topic.subject)} · ${escapeHtml(topic.topic)}</strong><p>${topic.percent}% оқу ұпайы · ${topic.questions} сұрақ нақты нәтижелерден есептелді.</p></div><button class="button button-quiet button-small" data-action="plan-topic" data-subject="${escapeHtml(topic.subjectId)}" data-topic="${escapeHtml(topic.topicId)}">15 мин жоспарлау</button><button class="button button-primary button-small" data-action="start-weak-topic" data-subject="${escapeHtml(topic.subjectId)}" data-topic="${escapeHtml(topic.topicId)}">Жеке тест</button></article>`);
  if (minutesToday < goal) recommendations.push(`<article class="recommendation-card"><span class="recommendation-icon">◷</span><div><strong>Бүгін ${goal-minutesToday} минут қалды</strong><p>Қысқа оқу қадамын жоспарлап, бүгінгі мақсатыңды жалғастыр.</p></div><button class="button button-quiet button-small" data-view="schedule">Кесте ашу</button></article>`);
  if (!store.attempts.length && !visibleReviewItems().length) return `<section class="card card-pad"><div class="eyebrow">ЖЕКЕ ҰСЫНЫС</div><h2>Алғашқы оқу дерегін жина</h2><p class="muted">Тест аяқталғаннан кейін қате сұрақтарың, әлсіз тақырыптарың және ұсыныстар осы жерде нақты нәтижең бойынша шығады.</p><button class="button button-quiet button-small" data-action="choose-single">Диагностика таңдау</button></section>`;
  return `<section class="card card-pad recommendations"><div class="eyebrow">ЖЕКЕ ДАЙЫНДЫҚ ҰСЫНЫСЫ</div><h2>Келесі пайдалы қадам</h2>${recommendations.length?recommendations.join(""):`<p class="muted">Қазір жиналған деректерде шұғыл қайталау немесе мақсаттан қалған уақыт жоқ. Жоспарды жалғастыра бер.</p>`}</section>`;
}

function subjectAnalyticsView() {
  const rows = subjectPerformance();
  if (!rows.length) return `<section class="card card-pad" id="subject-analytics"><div class="eyebrow">ПӘН БОЙЫНША ТАЛДАУ</div><h2>Пәндер салыстыруы</h2><p class="muted">Кемінде бір тест тапсырғаннан кейін пәндер бойынша нақты үлесің осы жерде салыстырылады.</p></section>`;
  const strongest = rows[rows.length - 1];
  const weakest = rows[0];
  return `<section class="card card-pad" id="subject-analytics"><div class="section-row"><div><div class="eyebrow">ПӘН БОЙЫНША ТАЛДАУ</div><h2>Қай пән мықты, қайсысы қолдау керек?</h2></div><span class="source-note">Барлық тест нәтижелері бойынша</span></div>
    <div class="analytics-highlight-row"><div><small>Мықты жағы</small><strong>${escapeHtml(strongest.subject)}</strong><span>${strongest.percent}%</span></div><div><small>Қолдау керек</small><strong>${escapeHtml(weakest.subject)}</strong><span>${weakest.percent}%</span></div></div>
    <div class="subject-analytics-list">${rows.map((row) => `<article class="subject-analytics-row"><div><strong>${escapeHtml(row.subject)}</strong><small>${row.points}/${row.maxPoints} ұпай · ${row.total} сұрақ · ${row.attempts} тест</small></div><div class="subject-analytics-bar"><i style="width:${row.percent}%"></i></div><strong class="history-score">${row.percent}%</strong></article>`).join("")}</div></section>`;
}

function examForecastView(targetScore) {
  const attempts = store.attempts.filter((attempt) => attempt.mode === "full-exam").sort((left, right) => right.date.localeCompare(left.date));
  if (!attempts.length) return `<section class="card card-pad forecast-card" id="exam-forecast"><div class="eyebrow">ДАЙЫНДЫҚ БОЛЖАМЫ</div><h2>Толық симуляциядан кейін көрінеді</h2><p class="muted">Болжам тек сенің нақты толық тест нәтижелеріңнен есептеледі. Ресми ҰБТ балы емес.</p><button class="button button-primary button-small" data-view="tests">Толық симуляцияға өту</button></section>`;
  const recent = attempts.slice(0, 3);
  const averagePoints = Math.round(recent.reduce((sum, attempt) => sum + attempt.points, 0) / recent.length);
  const latest = attempts[0];
  const previous = attempts[1];
  const trend = previous ? latest.points - previous.points : null;
  const gap = targetScore ? targetScore - averagePoints : null;
  return `<section class="card card-pad forecast-card" id="exam-forecast"><div class="section-row"><div><div class="eyebrow">ДАЙЫНДЫҚ БОЛЖАМЫ</div><h2>Соңғы ${recent.length} толық тест бойынша</h2></div><span class="source-note">Оқу болжамы · ресми емес</span></div>
    <div class="forecast-grid"><div class="forecast-stat"><small>Орташа болжам</small><strong>${averagePoints}<span> / ${examConfig.maxPoints}</span></strong><p>${recent.length} толық тесттің орташа оқу ұпайы</p></div><div class="forecast-stat"><small>Соңғы нәтиже</small><strong>${latest.points}<span> / ${latest.maxPoints}</span></strong><p>${formatDate(latest.date, { day: "numeric", month: "long" })}${trend === null ? "" : ` · ${trend >= 0 ? "+" : ""}${trend} балл`}</p></div><div class="forecast-stat"><small>${targetScore ? "Мақсатпен айырма" : "Мақсат"}</small><strong>${targetScore ? `${gap > 0 ? "+" : ""}${gap}<span> балл</span>` : "—"}</strong><p>${targetScore ? (gap > 0 ? `Мақсатқа жетуге ${gap} балл қалды` : "Орташа болжам мақсаттан жоғары") : "Кабинетте мақсатты балл белгіле"}</p></div></div>
    <p class="source-note">Бұл тек сақталған оқу нәтижелеріңнің орташасы; ҰТО-ның ресми бағалауы немесе кепілдік емес.</p></section>`;
}

function progressView() {
  const history = [...store.attempts].sort((a, b) => b.date.localeCompare(a.date));
  const total = store.attempts.length;
  const best = total ? Math.max(...store.attempts.map(accuracy)) : 0;
  const average = total ? Math.round(store.attempts.reduce((sum,attempt)=>sum+accuracy(attempt),0)/total) : 0;
  const correctAnswers = store.attempts.reduce((sum,attempt)=>sum+(attempt.correct||0),0);
  const studyMinutes = Object.values(store.minutesByDate).reduce((sum,minutes)=>sum+minutes,0);
  const checksDone = Object.values(store.checks).filter(Boolean).length;
  const booksRead = store.readMaterials.length;
  const tasksDone = store.tasks.filter((task)=>task.done).length;
  const weakTopics = getWeakTopics(store.attempts);
  const reviewItems = visibleReviewItems();
  const dueItems = reviewItems.filter((item)=>item.dueAt<=todayKey());
  const minutesToday = store.minutesByDate[todayKey()] || 0;
  const goal = store.dailyGoalMinutes || 30;
  const goalProgress = Math.min(100,Math.round(minutesToday/goal*100));
  return `${pageHeading("СЕНІҢ БАРЫСЫҢ", "Әр қадамың есепте.", "Нәтижелер мен оқу белгілері тек осы браузерде сақталады. Аккаунт та, төлем де керек емес.")}
    <div class="progress-grid"><section class="card progress-card"><small>Аяқтаған тест</small><strong>${total}</strong><p>Барлық оқу режимі</p></section><section class="card progress-card"><small>Орташа ұпай үлесі</small><strong>${total ? `${average}%` : "—"}</strong><p>${total?`Ең жоғары нәтиже ${best}%`:"Нақты нәтижеден есептеледі"}</p></section><section class="card progress-card"><small>Дұрыс жауап</small><strong>${correctAnswers}</strong><p>Аяқталған тесттер бойынша</p></section><section class="card progress-card"><small>Оқу уақыты</small><strong>${studyMinutes}</strong><p>Жоспар және тест уақытынан, минут</p></section><section class="card progress-card"><small>Қайталау кезегі</small><strong>${reviewItems.length}</strong><p>${dueItems.length} сұрақ бүгін кезекте</p></section><section class="card progress-card"><small>Кестедегі орындалған</small><strong>${tasksDone}</strong><p>Жоспарланған тапсырмалар</p></section><section class="card progress-card"><small>Қайталаған кесте жолы</small><strong>${checksDone}</strong><p>Өзіңді тексеру</p></section><section class="card progress-card"><small>Қайталаған кітапша</small><strong>${booksRead}</strong><p>Кітапхана</p></section></div>
    <section class="card daily-goal-card"><div><div class="eyebrow">БҮГІНГІ ОҚУ МАҚСАТЫ</div><strong>${minutesToday} / ${goal} минут · ${goalProgress}%</strong><p>${minutesToday>=goal?"Бүгінгі мақсатың орындалды.":`Мақсатқа ${goal-minutesToday} минут қалды.`}</p><div class="goal-progress" role="progressbar" aria-label="Бүгінгі оқу мақсаты" aria-valuenow="${Math.min(minutesToday,goal)}" aria-valuemin="0" aria-valuemax="${goal}"><i style="width:${goalProgress}%"></i></div></div><form class="goal-inline-form" data-daily-goal-form><label class="field-label" for="progress-daily-goal">Күндік минут мақсаты</label><select id="progress-daily-goal" name="dailyGoalMinutes">${[15,20,30,45,60,90,120].map((minutes)=>`<option value="${minutes}" ${goal===minutes?"selected":""}>${minutes} минут</option>`).join("")}</select><button class="button button-primary button-small">Мақсатты сақтау</button></form></section>
    ${examForecastView(store.studyProfile.targetScore)}
    <div class="section-row"><div><div class="eyebrow">ЖЕКЕ СТАТИСТИКА</div><h2>Оқу барысының графигі</h2></div></div>${progressChart()}
    ${subjectAnalyticsView()}
    <div class="section-row"><div><div class="eyebrow">ТӘУЕКЕЛГЕ НЕГІЗДЕЛГЕН ТАЛДАУ</div><h2>Әлсіз тақырыптар</h2></div></div>${weakTopics.length?`<section class="card card-pad weak-topic-list">${weakTopics.slice(0,8).map((topic)=>`<article class="weak-topic-row"><div><strong>${escapeHtml(topic.subject)} · ${escapeHtml(topic.topic)}</strong><small>${topic.percent}% оқу ұпайы · ${topic.questions} сұрақ · ${topic.attempts} тесттен</small></div><div class="weak-topic-value">${topic.percent}%</div></article>`).join("")}</section>`:`<section class="card card-pad"><p class="muted">${total?"Әлсіз тақырып деп белгілеуге кемінде үш сұрақтық дерек әлі жиналмады.":"Бірнеше тест тапсырғаннан кейін нақты нәтижелерден әлсіз тақырыптар анықталады."}</p></section>`}
    <div class="section-row"><div><div class="eyebrow">КЕЛЕСІ ҚАДАМ</div><h2>Жеке дайындық ұсыныстары</h2></div></div>${recommendationsView(weakTopics,dueItems.length,minutesToday,goal)}
    <div class="section-row"><div><div class="eyebrow">ҚАТЕ СҰРАҚТАР</div><h2>Жеке қайталау жинағы</h2></div></div>${reviewQueueView()}
    <div class="section-row"><div><div class="eyebrow">ТЕСТ ТАРИХЫ</div><h2>Соңғы тапсырғандарың</h2></div><button class="section-link" data-view="tests">Жаңа тест таңдау</button></div><section class="card card-pad">${historyComparisonView(history)}${total ? history.slice(0,12).map((attempt)=>`<div class="history-row"><strong>${escapeHtml(attempt.title)}</strong><small>${formatDate(attempt.date,{day:"numeric",month:"short",year:"numeric"})} · ${attempt.correct}/${attempt.total} дұрыс</small><span class="history-score">${accuracy(attempt)}%</span></div>`).join("") : `<div class="recent-empty"><span class="empty-icon">▤</span><strong>Нәтиже әзірге жоқ</strong><p>Алғашқы демо-тесті аяқтағанда, талдауың осы жерде шығады.</p><button class="button button-primary button-small" data-view="tests">Демо-тест таңдау</button></div>`}</section>
    <div class="section-row"><div><div class="eyebrow">ЕРКІН ҚОЛЖЕТІМДІЛІК</div><h2>Оқу деректеріңді басқару</h2></div></div><section class="card card-pad"><div class="notice" style="margin:0 0 16px"><span>✓</span><span>Демо-тесттер, қысқа конспектілер, кестелер және оқу жоспары тегін. Нәтижелер браузер жадында сақталады, қолданба серверіне жіберілмейді. Браузер дерегін өшірсең, сақталғандарың жоғалуы мүмкін.</span></div><div class="privacy-actions"><button class="button button-quiet button-small" data-action="export-progress">Деректерді көшіріп алу</button><button class="button button-quiet button-small" data-action="import-progress">Көшірмені біріктіру</button><button class="button button-danger button-small" data-action="clear-progress">Осы құрылғыдан өшіру</button><input id="progress-import" type="file" accept="application/json,.json" hidden></div><p class="source-note">Көшірме құрылғыңда өңделеді. Басқа адамға жібермес бұрын ішінде жеке мәлімет бар-жоғын тексер.</p></section>`;
}

function downloadLocalFile(content, type, name) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadProgress() {
  try {
    const snapshot = state.saveError
      ? { format: "daiyn-ubt-progress", schemaVersion: 3, exportedAt: new Date().toISOString(), data: normalizeProgress(store) }
      : await exportSavedProgress();
    downloadLocalFile(JSON.stringify(snapshot, null, 2), "application/json", `daiyn-ubt-progress-${todayKey()}.json`);
    notify("Көшірме файл жүктелді.");
  } catch { notify("Көшірмені дайындау мүмкін болмады."); }
}
async function clearProgress() {
  if (!await clearSavedProgress()) { notify("Құрылғы жадын тазалай алмадым."); return; }
  Object.assign(store, emptyProgress());
  state.activeTest = null; clearInterval(state.timer); state.timer = null; state.view = "progress"; render(); notify("Осы браузердегі оқу деректері өшірілді.");
}
function shareResult() {
  const test = state.activeTest;
  if (!test) return;
  const text = `${test.title}: ${test.points}/${test.maxPoints} оқу ұпайы (${test.percent}%). Бұл ресми ҰБТ нәтижесі емес.`;
  if (navigator.share) navigator.share({ title: "MEJE · оқу нәтижесі", text }).catch(() => {});
  else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => notify("Жеке дерексіз нәтиже көшірілді."), () => notify(text));
  else notify(text);
}
async function copyReportText() {
  const field = document.querySelector("#question-report-text");
  if (!field) return;
  field.focus(); field.select();
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(state.reportDraftText);
    notify("Дайын мәтін көшірілді. Оны жоба иесіне өзің жібере аласың.");
  } catch { notify("Мәтін белгіленді. Көшіріп, жоба иесіне өзің жібер."); }
}
async function startMissedReview(scope = "all") {
  if (!canStartTest()) return;
  const items = visibleReviewItems()
    .filter((item) => scope !== "due" || item.dueAt <= todayKey())
    .sort((left,right)=>left.dueAt.localeCompare(right.dueAt));
  const questions = items.map((item)=>item.question);
  if (!questions.length) { notify(!localDevelopment ? "Жария режимде сарапшы мақұлдаған қайталау сұрақтары әзірге жоқ." : scope==="due"?"Бүгін қайталауға кезек келген сұрақ жоқ.":"Қайталау жинағында сұрақ жоқ."); return; }
  await openTestSession({ mode: "review", title: scope === "due" ? "Бүгінгі сұрақтарды қайталау" : "Қате сұрақтарды қайталау",
    questions, seconds: Math.max(10, questions.length * 2) * 60 });
}

async function retryTest() {
  const test = state.activeTest;
  if (test.mode === "review") { await startMissedReview(); return; }
  if (test.mode === "favorites") { await startFavoriteReview(); return; }
  if (test.mode === "quick") {
    await startQuickPractice(test.subjectIds[0], test.questions.length);
    return;
  }
  if (["diagnostic", "personal-practice"].includes(test.mode)) {
    if (!canStartTest()) return;
    if (!localDevelopment && test.questions.some((question) => question.reviewStatus !== "approved")) {
      notify("Бұл жинақ жабық Preview-де ғана ашылады.");
      return;
    }
    await openTestSession({ mode: test.mode, title: test.title, questions: shuffle(test.questions), seconds: test.questions.length * 120 });
    return;
  }
  if (test.mode === "subject-practice") {
    try {
      const variant = test.practiceVariant ?? await restorePracticeVariant(test);
      if (!variant) { notify("Бұл нұсқа қазір қолжетімсіз."); return; }
      state.practiceVariant = variant;
    } catch {
      notify("Сұрақтарды жүктей алмадым. Қайта байқап көр.");
      return;
    }
  }
  if (test.mode === "single-demo" || test.mode === "subject-practice") state.singleSubject = test.subjectIds[0];
  await startConfiguredTest(test.mode, test.profileSubjectIds || []);
}

async function restorePracticeVariant(test) {
  const subject = test.subjectIds.length === 1 && subjectById.get(test.subjectIds[0]);
  if (!subject) return null;
  const variants = (practiceVariantsBySubject.get(subject.id) || []).filter((entry) => entry.ready
    && (test.practiceVariant == null || entry.variant === test.practiceVariant));
  for (const entry of variants) {
    try {
      const bank = await getVariantData(subject.id, entry.variant);
      if (isValidPracticeSelection(subject, bank, test.questions, { includeDevelopmentContent: localDevelopment, variant: entry.variant })) return entry.variant;
    } catch { /* try another ready variant when an old session has no recorded variant */ }
  }
  return null;
}

async function bootstrap() {
  try {
    const [manifestResponse, configResponse] = await Promise.all([fetch("./data/manifest.json"), fetch("./data/exam-config.json")]);
    if (!manifestResponse.ok || !configResponse.ok) throw new Error("Сайт дерегін жүктеу мүмкін болмады.");
    [manifest, examConfig] = await Promise.all([manifestResponse.json(), configResponse.json()]);
    subjects = manifest.subjects;
    subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
    const configuredMandatoryIds = Array.isArray(examConfig.mandatorySubjectIds)
      ? examConfig.mandatorySubjectIds
      : Array.isArray(examConfig.mandatory)
        ? examConfig.mandatory.map((item) => item.subjectId)
        : mandatorySubjectIds;
    examConfig = { ...examConfig, mandatorySubjectIds: configuredMandatoryIds.filter((id) => subjectById.has(id)) };
    if (!examConfig.mandatorySubjectIds.length) examConfig.mandatorySubjectIds = [...manifest.mandatorySubjectIds];
    const configErrors = validateExamConfiguration(examConfig, subjects);
    if (configErrors.length) throw new Error(`ҰБТ жоспары жарамсыз: ${configErrors.join(" ")}`);
    if (JSON.stringify(manifest.combos) !== JSON.stringify(examConfig.profileCombos)) {
      throw new Error("Пәндер тізіміндегі бейіндік комбинациялар ҰТО жоспарымен сәйкес емес.");
    }
    mandatorySubjectIds = examConfig.mandatorySubjectIds;
    comboPairs = examConfig.profileCombos;
    localDevelopment = resolvePracticeMode(manifest) === "development";
    if (localDevelopment) {
      try {
        const savedMethod = sessionStorage.getItem(PREVIEW_ACCOUNT_KEY);
        if (Object.hasOwn(previewAccountMethods, savedMethod)) previewAccountMethod = savedMethod;
      } catch { /* The preview can still be used in tabs with storage disabled. */ }
    }
    const readiness = localDevelopment ? "checked" : "approved";
    practiceVariantsBySubject = new Map(subjects.map((subject) => [subject.id, subject.practice?.[readiness] || []]));
    if (!subjects.some((subject) => subject.id === state.singleSubject)) state.singleSubject = subjects[0]?.id || "";
    const requestedView = new URLSearchParams(location.search).get("view");
    if (["home", "tests", "library", "schedule", "progress", "profile"].includes(requestedView)
      || (localDevelopment && requestedView === "auth")) state.view = requestedView;
    Object.assign(store, await loadSavedProgress());
    state.comboIndex = Math.max(0, savedComboIndex());
    if (!localDevelopment && store.activeTest?.questions?.some((question) => question.reviewStatus !== "approved")) {
      store.activeTest = null;
      await saveStore();
      notify("Жария режимде тек сарапшы мақұлдаған сұрақтарға рұқсат етіледі. Аяқталмаған тест жабылды.");
    }
    if (store.activeTest && ["single", "single-demo", "subject-practice"].includes(store.activeTest.mode)) {
      const savedTest = store.activeTest;
      const variant = savedTest.mode === "subject-practice" ? await restorePracticeVariant(savedTest) : null;
      if (variant) savedTest.practiceVariant = variant;
      else {
        state.activeTest = null;
        store.activeTest = null;
        await saveStore();
        notify("Бұл аяқталмаған пән тестін жалғастыру мүмкін емес.");
      }
    }
    if (store.activeTest && Array.isArray(store.activeTest.questions) && store.activeTest.questions.length) {
      state.activeTest = store.activeTest;
      state.activeTest.lastBySubject ||= {};
      state.view = "taking";
      if (state.activeTest.endsAt <= Date.now()) finishTest();
      else { render(); state.timer = setInterval(updateTimer, 1000); }
    } else render();
    if (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1") {
      navigator.serviceWorker?.register("./sw.js").catch(() => {});
    }
  } catch (error) {
    app.innerHTML = `<section class="card card-pad"><h1>Деректерді ашу мүмкін болмады</h1><p>${escapeHtml(error.message)}</p><a class="button button-primary" href="./">Қайта жүктеу</a></section>`;
  }
}

function loadHistory() {
  if (historyEvents !== null || historyRequest) return;
  historyRequest = fetch("./data/history-events.json").then(async (response) => {
    if (!response.ok) throw new Error("Тарихи оқиғалар ашылмады.");
    const events = await response.json();
    if (!Array.isArray(events)) throw new Error("Тарихи оқиғалардың пішімі дұрыс емес.");
    historyEvents = events;
  }).catch(() => {}).finally(() => {
    historyRequest = null;
    if (state.view === "library" && state.libraryTab === "history") render();
  });
}

function achievementsView() {
  const totalTests = store.attempts.length;
  const correctAnswers = store.attempts.reduce((sum, attempt) => sum + (attempt.correct || 0), 0);
  const fullAttempts = store.attempts.filter((attempt) => attempt.mode === "full-exam");
  const targetScore = store.studyProfile.targetScore;
  const streak = studyStreak();
  const achievements = [
    { id: "first-test", icon: "1", title: "Алғашқы қадам", description: "Бір тестті аяқтау", earned: totalTests >= 1 },
    { id: "five-tests", icon: "5", title: "Тұрақты жаттығу", description: "Бес тестті аяқтау", earned: totalTests >= 5 },
    { id: "streak-3", icon: "3", title: "Үш күндік серия", description: "3 күн қатарынан оқу", earned: streak >= 3 },
    { id: "streak-7", icon: "7", title: "Апталық серпін", description: "7 күн қатарынан оқу", earned: streak >= 7 },
    { id: "fifty-correct", icon: "50", title: "Елу дұрыс жауап", description: "Барлық тесттерде 50 дұрыс жауап", earned: correctAnswers >= 50 },
    { id: "library-five", icon: "L", title: "Кітапхана зерттеушісі", description: "Бес материалды оқу", earned: store.readMaterials.length >= 5 },
    { id: "favorites-five", icon: "★", title: "Таңдаулы қор", description: "Бес сұрақты таңдаулыға қосу", earned: visibleFavoriteItems().length >= 5 },
    { id: "full-exam", icon: "Σ", title: "Толық симуляция", description: "120 сұрақтық тестті аяқтау", earned: fullAttempts.length >= 1 },
    { id: "goal-reached", icon: "✓", title: "Мақсатқа жету", description: "Толық тестте мақсатты баллға жету", earned: Boolean(targetScore && fullAttempts.some((attempt) => attempt.points >= targetScore)) },
  ];
  const earnedCount = achievements.filter((item) => item.earned).length;
  return `<section class="card card-pad" id="profile-achievements"><div class="section-row"><div><div class="eyebrow">ЖЕРГІЛІКТІ ЖЕТІСТІКТЕР</div><h2>${earnedCount}/${achievements.length} жетістік ашылды</h2></div><span class="source-note">Тек осы құрылғыдағы әрекеттерден</span></div>
    <div class="achievement-grid">${achievements.map((item) => `<article class="achievement ${item.earned ? "earned" : "locked"}"><span class="achievement-icon" aria-hidden="true">${item.icon}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.description)}</small></div><span class="achievement-state">${item.earned ? "Ашылды" : "Жабық"}</span></article>`).join("")}</div></section>`;
}

function goalProgressView(pair) {
  const { targetScore } = store.studyProfile;
  const scope = [...mandatorySubjectIds, ...pair];
  const maxPoints = examConfig.maxPoints;
  const attempts = comparableFullExamAttempts(store.attempts, scope, maxPoints).slice(0, 6);
  const latest = attempts[0];
  const change = attempts.length > 1 ? latest.points - attempts[1].points : null;
  const goal = targetScore === null ? "Мақсатты баллды жоғарыдағы баптаудан белгіле."
    : latest ? latest.points >= targetScore ? `Мақсат ${targetScore}/${maxPoints} · соңғы тестте орындалды`
      : `Мақсат ${targetScore}/${maxPoints} · ${targetScore - latest.points} балл қалды`
      : `Мақсат ${targetScore}/${maxPoints}`;
  const rows = [...attempts].reverse().map((item) => `<li class="goal-result">
    <span>${formatDate(item.date, {day: "numeric", month: "short", year: "numeric"})}</span>
    <meter min="0" max="${maxPoints}" value="${item.points}" aria-label="Оқу ұпайы">${item.points}/${maxPoints}</meter>
    <strong>${item.points}/${maxPoints}</strong>
  </li>`).join("");
  return `<section class="card card-pad" id="profile-goal-progress"><h2>Мақсатқа жету барысы</h2>
    <p>${goal}</p>
    ${change === null ? "" : `<p>Алдыңғы толық тесттен өзгеріс · ${change > 0 ? "+" : ""}${change} балл</p>`}
    ${rows ? `<ol class="goal-results">${rows}</ol>` : `<p class="muted">${pair.length ? "Таңдалған пән жұбымен толық тест тапсырғанда нәтиже осы жерде шығады." : "Салыстыру үшін бейіндік пән жұбын таңда."}</p>`}
  </section>`;
}

function profileView() {
  const comboIndex = savedComboIndex();
  const { targetScore, examDate } = store.studyProfile;
  const totalTests = store.attempts.length;
  const averageAccuracy = totalTests
    ? Math.round(store.attempts.reduce((sum, attempt) => sum + accuracy(attempt), 0) / totalTests)
    : null;
  const studyMinutes = Object.values(store.minutesByDate).reduce((sum, minutes) => sum + minutes, 0);
  const todayMinutes = store.minutesByDate[todayKey()] || 0;
  const dailyGoal = store.dailyGoalMinutes || 30;
  const streak = studyStreak();
  const examDaysLeft = daysUntil(examDate);
  const examCountdown = examDaysLeft === null ? "—" : examDaysLeft > 0 ? `${examDaysLeft} күн` : examDaysLeft === 0 ? "Бүгін" : "Өтті";
  const nextTasks = store.tasks
    .filter((task) => !task.done && task.date >= todayKey())
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(0, 3);
  const recentAttempts = store.attempts.slice(0, 5);
  const bestScore = store.attempts.reduce((best, attempt) => (
    attempt.total === 120 && attempt.maxPoints === 140 && (!attempt.mode || attempt.mode === "full-exam")
      && Number.isInteger(attempt.points) && attempt.points >= 0 && attempt.points <= 140
      ? Math.max(best ?? 0, attempt.points) : best
  ), null);
  const summary = bestScore === null
    ? "Толық симуляция тапсырғаннан кейін ең жоғары оқу ұпайың осында шығады."
    : `Барлық пән жұбы бойынша ең жоғары оқу ұпайың — ${bestScore}/140.`;
  const navigation = `<section class="card card-pad" id="profile-settings"><div class="eyebrow">ПРОФИЛЬ ЖӘНЕ БАПТАУЛАР</div><h2>Оқу мақсатың</h2>
    <p id="profile-best-score">${summary} Мақсатың мен пән жұбы осы браузерде сақталады.</p>
    <p id="profile-pair-label"><strong>Бейіндік пәндер:</strong> ${comboIndex >= 0 ? escapeHtml(comboNames(comboPairs[comboIndex]).join(" + ")) : "Әлі таңдалмаған"}.</p>
    <form id="study-profile-form" class="study-profile-form">
      <label class="field-label">ҰБТ күні<input name="examDate" type="date" value="${examDate ?? ""}"></label>
      <label class="field-label">Мақсатты ҰБТ баллы<input id="profile-target-score" name="targetScore" type="number" min="1" max="140" placeholder="1–140" value="${targetScore ?? ""}"></label>
      <label class="field-label">Бейіндік пән жұбы<select name="profileCombo"><option value="">Әлі таңдамадым</option>
        ${comboPairs.map((pair, index) => `<option value="${index}" ${index === comboIndex ? "selected" : ""}>${escapeHtml(comboNames(pair).join(" + "))}</option>`).join("")}</select></label>
      <button class="button button-primary" type="submit">Профильді сақтау</button>
    </form><div class="card daily-goal-card"><div><div class="eyebrow">КҮНДІК ОҚУ МАҚСАТЫ</div><strong>${todayMinutes} / ${dailyGoal} минут</strong></div>
      <form class="goal-inline-form" data-daily-goal-form><label class="field-label" for="profile-daily-goal">Күндік минут мақсаты</label>
        <select id="profile-daily-goal" name="dailyGoalMinutes">${[15,20,30,45,60,90,120].map((minutes) => `<option value="${minutes}" ${dailyGoal === minutes ? "selected" : ""}>${minutes} минут</option>`).join("")}</select>
        <button class="button button-quiet button-small" type="submit">Сақтау</button></form></div>
    <p class="source-note">Нәтиже, пән жұбы және оқу мақсаты тек осы браузерде сақталады. Түс режимін жоғарғы мәзірден өзгертуге болады.</p>
    <div class="history-card-actions"><button class="button button-primary" data-view="progress">Нәтижелерімді ашу</button>
    <button class="button button-quiet" data-view="schedule">Оқу кестесі</button>
    ${comboIndex >= 0 ? '<button class="button button-quiet" data-action="profile-start-combo">Пән жұбыммен тест таңдау</button>' : ""}</div></section>`;
  const dashboard = `<div class="progress-grid profile-summary-grid" id="profile-summary-grid">
      <section class="card progress-card"><small>Аяқтаған тест</small><strong>${totalTests}</strong><p>Осы құрылғыдағы тарих</p></section>
      <section class="card progress-card"><small>Орташа ұпай үлесі</small><strong>${averageAccuracy === null ? "—" : `${averageAccuracy}%`}</strong><p>${totalTests ? "Барлық сақталған тест" : "Алғашқы тесттен кейін есептеледі"}</p></section>
      <section class="card progress-card"><small>Оқу уақыты</small><strong>${studyMinutes}</strong><p>Жоспар мен тест, минут</p></section>
      <section class="card progress-card"><small>Оқу сериясы</small><strong>${streak}</strong><p>${streak ? "Соңғы үздіксіз оқу күні" : "Бүгін басталады"}</p></section>
      <section class="card progress-card"><small>Бүгінгі оқу</small><strong id="today-progress-label">${todayMinutes} / ${dailyGoal} мин</strong><p>Күндік мақсат</p></section>
      <section class="card progress-card"><small>ҰБТ-ға дейін</small><strong>${examCountdown}</strong><p>${examDate ? formatDate(examDate, { day: "numeric", month: "long" }) : "Күнді төменде белгіле"}</p></section></div>
    <section class="card card-pad profile-activity" id="profile-activity"><div class="section-row"><div><div class="eyebrow">ОҚУ БЕЛСЕНДІЛІГІ</div><h2>Соңғы 7 күн</h2></div><span class="muted">Оқу минуттары</span></div>${weekActivityView()}</section>
    <div class="two-column profile-dashboard-grid">${navigation}
      <section class="card card-pad" id="profile-plan"><div class="section-row"><div><div class="eyebrow">КЕЛЕСІ ҚАДАМ</div><h2>Оқу жоспары</h2></div><button class="section-link" data-view="schedule">Толық жоспар</button></div>
        ${nextTasks.length
          ? nextTasks.map((task) => `<article class="day-task profile-task"><strong>${escapeHtml(task.subject)}</strong><span>${formatDate(task.date, { day: "numeric", month: "short" })} · ${task.minutes} мин</span><button type="button" data-action="toggle-task" data-id="${escapeHtml(task.id)}" aria-pressed="false">Орындадым</button></article>`).join("")
          : `<p class="muted">Алдағы жоспар жоқ. Күн мен пәнді таңдап, өз жоспарыңды құр.</p>`}
        <button class="button button-quiet button-small" data-view="schedule">Кестені ашу</button></section></div>
    ${goalProgressView(comboIndex >= 0 ? comboPairs[comboIndex] : [])}
    ${achievementsView()}
    <section class="card card-pad profile-history" id="profile-history"><div class="section-row"><div><div class="eyebrow">СОҢҒЫ НӘТИЖЕЛЕР</div><h2>Тест тарихы</h2></div><button class="section-link" data-view="progress">Толық статистика</button></div>
      ${recentAttempts.length
        ? recentAttempts.map((attempt) => `<div class="history-row"><strong>${escapeHtml(attempt.title)}</strong><small>${formatDate(attempt.date, { day: "numeric", month: "short", year: "numeric" })} · ${attempt.correct}/${attempt.total} дұрыс</small><span class="history-score">${accuracy(attempt)}%</span></div>`).join("")
        : `<p class="muted">Тест аяқталған соң нақты нәтижең осы жерде көрінеді.</p><button class="button button-primary button-small" data-view="tests">Тесттерді көру</button>`}</section>`;
  const account = localDevelopment
    ? previewAccountMethod
    ? `<p><strong>Белсенді демо күйі:</strong> ${previewAccountMethods[previewAccountMethod]}.</p>
      ${state.authDeleteConfirm
        ? `<p>Бұл тек осы қойындыдағы прототип күйін өшіреді. Оқу деректері өзгермейді.</p>
          <div class="history-card-actions"><button class="button button-danger" data-action="preview-account-delete">Демо күйін өшіру</button>
          <button class="button button-quiet" data-action="preview-account-cancel">Бас тарту</button></div>`
        : `<div class="history-card-actions"><button class="button button-quiet" data-action="preview-account-sign-out">Қонақ режиміне шығу</button>
          <button class="button button-quiet" data-action="preview-account-delete-confirm">Демо күйін өшіру</button></div>`}`
    : `<p>Қазір қонақ режиміндесің. Тіркелмей-ақ тест, кітапхана және оқу жоспарын қолдана аласың.</p>
      <div class="history-card-actions"><button class="button button-primary" data-view="auth">Кіру немесе тіркелу прототипі</button>
      <button class="button button-quiet" data-action="auth-guest">Қонақ ретінде жалғастыру</button></div>`
    : `<p>Қонақ ретінде жалғастыр. Оқу деректері осы браузерде сақталады.</p>
    <div class="history-card-actions"><button class="button button-primary" data-view="home">Оқуды жалғастыру</button></div>`;
  return pageHeading("МЕНІҢ ОҚУЫМ", "Менің кабинетім", "Оқу баптаулары мен сақталған деректер осы құрылғыда қалады.")
    + `<section class="card card-pad" id="${localDevelopment ? "preview-account" : "guest-account"}"><div class="eyebrow">${localDevelopment ? "ЖЕРГІЛІКТІ ПРОТОТИП" : "ҚОНАҚ РЕЖИМІ"}</div>
    <h2 tabindex="-1">${localDevelopment ? "Кіру күйі" : "Жеке кабинет"}</h2>${account}</section>${dashboard}`;
}

function authView() {
  if (!localDevelopment) return profileView();
  const isReset = state.authMode === "reset";
  const title = isReset ? "Құпиясөзді қалпына келтіру" : state.authMode === "register" ? "Тіркелу прототипі" : "Кіру прототипі";
  const notice = state.authNotice ? `<p class="notice" role="status" aria-live="polite">${state.authNotice}</p>` : "";
  const tabs = `<div class="history-card-actions" role="group" aria-label="Аккаунт әрекеті">
    <button class="tab-button ${state.authMode === "login" ? "active" : ""}" type="button" aria-pressed="${state.authMode === "login"}" data-action="auth-mode" data-mode="login">Кіру</button>
    <button class="tab-button ${state.authMode === "register" ? "active" : ""}" type="button" aria-pressed="${state.authMode === "register"}" data-action="auth-mode" data-mode="register">Тіркелу</button></div>`;
  const emailForm = `<form id="auth-form" class="study-profile-form">
    <label class="field-label" for="auth-email">Электрондық пошта<input id="auth-email" name="email" type="email" autocomplete="off" required></label>
    <button class="button button-primary" type="submit">${isReset ? "Қалпына келтіруді көру" : state.authMode === "register" ? "Тіркелу прототипін жалғастыру" : "Email арқылы кіруді көру"}</button>
  </form>`;
  return pageHeading("ЖЕРГІЛІКТІ ПРОТОТИП", "Кіру немесе тіркелу", "Нақты авторизация провайдері қосылмаған. Қонақ ретінде жалғастыруға болады.")
    + `<div class="two-column"><section class="card card-pad" id="auth-page"><h2>${title}</h2>
    ${isReset
      ? `<button class="button button-quiet button-small" type="button" data-action="auth-mode" data-mode="login">← Кіру бетіне оралу</button>${emailForm}`
      : `${tabs}<button class="button button-quiet" type="button" data-action="auth-google">Google арқылы кіруді көру</button>
        <p class="source-note" style="color:var(--muted)">Google қызметіне сұрау жіберілмейді.</p>${emailForm}
        <button class="section-link" type="button" data-action="auth-mode" data-mode="reset">Құпиясөзді ұмыттың ба?</button>`}
    ${notice}</section>
    <section class="card card-pad"><div class="eyebrow">ҚАУІПСІЗДІК ЖӘНЕ ҚҰПИЯЛЫҚ</div><h2>Бұл — интерфейс прототипі</h2>
      <p>Құпиясөз сұралмайды немесе сақталмайды. Email өрісі тек осы беттегі үлгі үшін; жіберілмейді және есте сақталмайды. Қалпына келтіру хаты да жіберілмейді.</p>
      <button class="button button-primary" type="button" data-action="auth-guest">Тіркелмей жалғастыру</button></section></div>`;
}

function render() {
  const views = { home: homeView, tests: testsView, taking: takingView, results: resultsView, library: libraryView, schedule: scheduleView, progress: progressView, profile: profileView, auth: authView };
  const storageWarning = state.saveError ? `<div class="notice storage-warning" role="alert"><span aria-hidden="true">ⓘ</span><span>Прогресс браузерге сақталмады. Бұл бет жабылса, соңғы өзгерістер жоғалуы мүмкін. Қазір құрылғыңа көшірме жүктеп ал.</span><button class="button button-quiet button-small" data-action="export-progress">Көшірме жүктеу</button></div>` : "";
  const active = document.activeElement;
  const keepFocus = state.view === renderedView && app.contains(active) && active.matches("[data-action]");
  app.innerHTML = `${storageWarning}${(views[state.view] || homeView)()}${reportDialogView()}`;
  document.body.dataset.screen = state.view;
  renderedView = state.view;
  if (libraryStatus === "idle" && shouldLoadLibrary()) {
    queueMicrotask(() => { if (shouldLoadLibrary()) void loadLibraryBooks(); });
  }
  const minutesToday = store.minutesByDate[todayKey()] || 0;
  const dailyGoal = store.dailyGoalMinutes || 30;
  const progressLabel = document.querySelector("#today-progress-label");
  if (progressLabel) progressLabel.textContent = `${minutesToday} / ${dailyGoal} мин`;
  document.querySelectorAll("[data-view]").forEach((button)=>button.classList.toggle("active",button.dataset.view===state.view || (state.view==="taking"&&button.dataset.view==="tests") || (state.view==="results"&&button.dataset.view==="progress")));
  if (state.view === "taking") updateTimer();
  const modal = document.querySelector(".finish-dialog,.report-dialog");
  if (modal) requestAnimationFrame(() => modal.querySelector("button:not([disabled]), input, textarea, select")?.focus({ preventScroll: true }));
  else if (keepFocus) {
    const previousData = Object.entries(active.dataset);
    Array.from(app.querySelectorAll("[data-action]:not([disabled])")).find((control) => control.localName === active.localName
      && previousData.every(([key, value]) => control.dataset[key] === value))?.focus({ preventScroll: true });
  }
}

function focusMobilePracticeOptions() {
  if (!window.matchMedia("(max-width: 820px)").matches) return;
  const options = document.querySelector(".practice-options");
  options?.focus({ preventScroll: true });
  options?.scrollIntoView({ block: "start", behavior: "instant" });
}

function setQuestionMap(open, restoreFocus = false) {
  const toggle = document.querySelector(".question-map-toggle");
  const panel = document.querySelector("#test-question-panel");
  if (!toggle || !panel) return;
  panel.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", String(open));
  if (open) {
    const current = panel.querySelector(".map-button.current");
    current?.focus({ preventScroll: true });
    current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  } else if (restoreFocus) toggle.focus({ preventScroll: true });
}

function rememberModalTrigger(button) {
  const candidates = [...document.querySelectorAll(`[data-action="${button.dataset.action}"]`)];
  modalTrigger = { action: button.dataset.action, id: button.dataset.id, index: candidates.indexOf(button) };
}

function restoreModalFocus() {
  if (!modalTrigger) return;
  const candidates = [...document.querySelectorAll(`[data-action="${modalTrigger.action}"]`)];
  const trigger = modalTrigger.id
    ? candidates.find((candidate) => candidate.dataset.id === modalTrigger.id)
    : candidates[modalTrigger.index] || candidates[0];
  trigger?.focus({ preventScroll: true });
  modalTrigger = null;
}

function goTo(view) {
  const personal = ["diagnostic", "personal-practice"].includes(state.activeTest?.mode);
  if (state.view === "taking" && view !== "taking" && view !== "tests" && !personal) { notify("Тест жүріп жатыр. Оған қайта оралып, аяқтаған соң басқа бөлімге өт."); return; }
  if (view !== "taking") state.finishConfirm = false;
  resultReaderReturn = null; state.readerId = null; state.view = view; render(); window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", (event) => {
  if (!event.target.closest("#test-question-panel, .question-map-toggle") && document.querySelector("#test-question-panel.open")) {
    setQuestionMap(false);
  }
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) { goTo(viewButton.dataset.view); return; }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "auth-mode") {
    if (!localDevelopment || !["login", "register", "reset"].includes(button.dataset.mode)) return;
    state.authMode = button.dataset.mode;
    state.authNotice = "";
    render();
    return;
  }
  if (action === "auth-google") {
    if (!localDevelopment) return;
    setPreviewAccount("google");
    goTo("profile");
    notify("Google кіруінің жергілікті прототипі көрсетілді.");
    return;
  }
  if (action === "auth-guest") {
    if (localDevelopment) setPreviewAccount("");
    state.authMode = "login";
    state.authNotice = "";
    goTo("home");
    notify("Қонақ ретінде жалғастыра аласың.");
    return;
  }
  if (action === "profile-start-combo") {
    const comboIndex = savedComboIndex();
    if (comboIndex < 0) return;
    state.comboIndex = comboIndex;
    state.testMode = "combo";
    goTo("tests");
    return;
  }
  if (action?.startsWith("preview-account-")) {
    if (!localDevelopment) return;
    if (action === "preview-account-delete-confirm" && previewAccountMethod) state.authDeleteConfirm = true;
    if (action === "preview-account-cancel") state.authDeleteConfirm = false;
    if (action === "preview-account-sign-out") { setPreviewAccount(""); notify("Қонақ режиміне оралдың."); }
    if (action === "preview-account-delete" && state.authDeleteConfirm) { setPreviewAccount(""); notify("Демо күйі өшірілді. Оқу тарихың сақталды."); }
    render();
    document.querySelector("#preview-account h2")?.focus({ preventScroll: true });
    return;
  }
  if (action === "choose-combo") { state.testMode = "combo"; goTo("tests"); return; }
  if (action === "choose-single") { state.testMode = "subject-practice"; goTo("tests"); return; }
  if (action === "start-quick") { void startQuickPractice(button.dataset.subject || state.singleSubject, Number(button.dataset.count) || 10); return; }
  if (action === "start-quick-random") { void startQuickPractice("", 10, { randomSubject: true }); return; }
  if (action === "start-favorites-review") { void startFavoriteReview(); return; }
  if (action === "toggle-favorite") {
    const question = favoriteQuestion(button.dataset.id);
    if (question) toggleFavoriteQuestion(question);
    return;
  }
  if (action === "home-subject") {
    if (!subjects.some((subject) => subject.id === button.dataset.subject)) return;
    state.singleSubject = button.dataset.subject;
    const available = (practiceVariantsBySubject.get(state.singleSubject) || []).find((item) => item.ready);
    state.practiceVariant = available?.variant || 1;
    state.testMode = "subject-practice";
    goTo("tests");
    focusMobilePracticeOptions();
    return;
  }
  if (action === "test-mode") { state.testMode = button.dataset.mode; render(); return; }
  if (action === "resume-test") { if (state.activeTest && !state.activeTest.finished) { state.view = "taking"; render(); window.scrollTo({ top: 0, behavior: "smooth" }); } return; }
  if (action === "combo-choice") { state.comboIndex = Number(button.dataset.index); render(); return; }
  if (action === "single-choice") {
    if (subjects.some((subject) => subject.id === button.dataset.subject)) {
      state.singleSubject = button.dataset.subject;
      const available = practiceVariantsBySubject.get(state.singleSubject)?.find((item) => item.ready);
      state.practiceVariant = available?.variant || 1;
    }
    render();
    focusMobilePracticeOptions();
    return;
  }
  if (action === "practice-variant") { const variant = Number(button.dataset.variant); const available = (practiceVariantsBySubject.get(state.singleSubject)||[]).find((item)=>item.variant===variant); if (available?.ready) state.practiceVariant = variant; render(); return; }
  if (action === "start-combo") { startConfiguredTest("combo", comboPairs[state.comboIndex]); return; }
  if (action === "start-single-demo") { startConfiguredTest("single-demo"); return; }
  if (action === "start-subject-practice") { startConfiguredTest("subject-practice"); return; }
  if (action === "start-full-exam") { startConfiguredTest("full-exam", comboPairs[state.comboIndex]); return; }
  if (action === "answer") {
    const test = state.activeTest; if (!test) return;
    const index = Number(button.dataset.index);
    if (test.questions[test.index].questionType === "multiple-select") {
      const selected = new Set(Array.isArray(test.answers[test.index]) ? test.answers[test.index] : []);
      if (selected.has(index)) selected.delete(index); else selected.add(index);
      test.answers[test.index] = [...selected].sort((a,b) => a-b);
    } else test.answers[test.index] = index;
    persistActiveTest(); render(); return;
  }
  if (action === "previous") { goToQuestion(Math.max(0, state.activeTest.index - 1)); return; }
  if (action === "next") { if (state.activeTest.index === state.activeTest.questions.length - 1) { rememberModalTrigger(button); state.finishConfirm = true; render(); } else goToQuestion(state.activeTest.index + 1); return; }
  if (action === "toggle-question-map") {
    setQuestionMap(button.getAttribute("aria-expanded") !== "true", true);
    return;
  }
  if (action === "go-question") { goToQuestion(Number(button.dataset.index)); return; }
  if (action === "go-subject") { goToQuestion(Number(button.dataset.index)); return; }
  if (action === "clear-answer") { delete state.activeTest.answers[state.activeTest.index]; persistActiveTest(); render(); return; }
  if (action === "finish-now") { rememberModalTrigger(button); state.finishConfirm = true; render(); return; }
  if (action === "keep-testing") { state.finishConfirm = false; render(); restoreModalFocus(); return; }
  if (action === "confirm-finish") { void finishTest(); return; }
  if (action === "retry-test") { void retryTest(); return; }
  if (action === "retry-missed") { startMissedReview(); return; }
  if (action === "review-due") { startMissedReview("due"); return; }
  if (action === "review-all") { startMissedReview("all"); return; }
  if (action === "progress-range") {
    if (["week", "month"].includes(button.dataset.range)) state.progressRange = button.dataset.range;
    state.selectedProgressDate = "";
    render(); return;
  }
  if (action === "progress-metric") {
    if (["score","minutes"].includes(button.dataset.metric)) state.progressMetric = button.dataset.metric;
    render(); return;
  }
  if (action === "select-progress-date") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(button.dataset.date)) state.selectedProgressDate = button.dataset.date;
    render(); return;
  }
  if (action === "start-planned-practice") {
    const topicId = button.dataset.topic;
    void startPersonalTest(topicId ? "personal-practice" : "diagnostic", button.dataset.subject, topicId);
    return;
  }
  if (action === "start-weak-topic") {
    const topic = getWeakTopics(store.attempts).find((item) => item.subjectId === button.dataset.subject && item.topicId === button.dataset.topic);
    if (topic) void startPersonalTest("personal-practice", topic.subjectId, topic.topicId);
    return;
  }
  if (action === "plan-topic") {
    const topic = getWeakTopics(store.attempts).find((item)=>item.subjectId===button.dataset.subject&&item.topicId===button.dataset.topic);
    if (!topic) { notify("Тақырып ұсынысы ескірген. Статистиканы қайта аш."); return; }
    if (store.tasks.length>=200||store.tasks.filter((task)=>task.date===todayKey()).reduce((sum,task)=>sum+task.minutes,0)+15>360) { notify("Бүгінгі кестеге тапсырма қосу мүмкін болмады. Күндік жоспар шегін тексер."); return; }
    store.tasks.push({id:`${Date.now()}-${Math.random().toString(16).slice(2,6)}`,date:todayKey(),subject:`${topic.subject} · ${topic.topic}`,minutes:15,done:false});
    state.scheduleWeekOffset=0; state.view="schedule"; void saveStore(); render(); notify("Әлсіз тақырыпқа 15 минуттық жоспар қосылды."); return;
  }
  if (action === "share-result") { shareResult(); return; }
  if (action === "report-question") {
    rememberModalTrigger(button);
    state.reportQuestionId = button.dataset.id; state.reportDraftText = ""; render();
    document.querySelector("#report-description")?.focus({ preventScroll: true });
    return;
  }
  if (action === "close-report") { state.reportQuestionId = null; state.reportDraftText = ""; render(); restoreModalFocus(); return; }
  if (action === "copy-report") { void copyReportText(); return; }
  if (action === "download-report") {
    if (state.reportDraftText) downloadLocalFile(state.reportDraftText, "text/plain;charset=utf-8", "meje-question-report.txt");
    return;
  }
  if (action === "report-topic") { store.reports.push({ id: crypto.randomUUID(), topicId: button.dataset.topic, reportedAt: new Date().toISOString(), type: "topic-review" }); saveStore(); notify("Тақырып белгісі сақталды."); return; }
  if (action === "show-latest-result") { if (store.latestResult) { state.activeTest = store.latestResult; state.view = "results"; render(); window.scrollTo({top:0,behavior:"smooth"}); } return; }
  if (action === "export-progress") { void downloadProgress(); return; }
  if (action === "import-progress") { document.querySelector("#progress-import")?.click(); return; }
  if (action === "clear-progress") { if (window.confirm("Осы құрылғыдағы тест нәтижелері, жоспар және жауаптар өшірілсін бе? Экспорт жасамаған болсаң, оларды кейін қайтару мүмкін емес.")) void clearProgress(); return; }
  if (action === "library-tab") { state.libraryTab = button.dataset.tab; state.readerId = null; if (state.libraryTab === "history") loadHistory(); render(); return; }
  if (action === "history-retry") { loadHistory(); render(); return; }
  if (action === "history-region") { state.historyRegion = button.dataset.region; state.historyCentury = "all"; resetHistorySelection(); render(); return; }
  if (action === "history-flash-reveal") { state.historyFlashRevealed = true; render(); document.querySelector('[data-action="history-flash-next"]')?.focus({ preventScroll: true }); return; }
  if (action === "history-flash-next") { state.historyIndex += 1; state.historyFlashRevealed = false; render(); return; }
  if (action === "history-more") {
    state.historyVisibleCount += historyPageSize;
    render();
    const nextCard = document.querySelectorAll(".history-event-card")[state.historyVisibleCount - historyPageSize];
    nextCard?.setAttribute("tabindex", "-1");
    nextCard?.focus();
    return;
  }
  if (action === "history-test-answer") {
    const event = historyQuizQuestions?.[state.historyTestIndex];
    if (event && !state.historyTestAnswered) {
      if (historyAnswerOptions.get(event.id)?.[Number(button.dataset.index)] === event.date) state.historyTestScore += 1;
      state.historyTestAnswered = true;
      render();
      document.querySelector('[data-action="history-test-next"]')?.focus({ preventScroll: true });
    }
    return;
  }
  if (action === "history-test-next") { state.historyTestIndex += 1; state.historyTestAnswered = false; render(); return; }
  if (action === "history-test-reset") { resetHistoryQuiz(); render(); return; }
  if (action === "topic-flash-reveal") { state.topicFlashRevealed = true; render(); return; }
  if (action === "topic-flash-next") { state.topicFlashIndex = (state.topicFlashIndex + 1) % filteredTopicFlashcards().length; state.topicFlashRevealed = false; render(); return; }
  if (action === "read-material") { state.readerId = button.dataset.id; render(); window.scrollTo({top:0,behavior:"smooth"}); return; }
  if (action === "material-topic-test") {
    if (!subjects.some((subject) => subject.id === button.dataset.subject)) return;
    state.singleSubject = button.dataset.subject;
    const available = (practiceVariantsBySubject.get(state.singleSubject) || []).find((item) => item.ready);
    state.practiceVariant = available?.variant || 1;
    state.testMode = "subject-practice";
    goTo("tests");
    return;
  }
  if (action === "read-related-material") {
    const question = state.activeTest?.finished && state.activeTest.questions.find(({ id }) => id === button.dataset.id);
    const book = question && studyBookByTopic.get(`${question.subjectId}:${question.topicId}`);
    if (!book) return;
    resultReaderReturn = { questionId: question.id, scroll: window.scrollY };
    state.readerId = book.id;
    state.view = "library";
    render();
    window.scrollTo({ top: 0, behavior: "instant" });
    document.querySelector('[data-action="close-reader"]')?.focus({ preventScroll: true });
    return;
  }
  if (action === "close-reader") {
    state.readerId = null;
    const result = resultReaderReturn;
    resultReaderReturn = null;
    if (result) {
      state.view = "results";
      render();
      window.scrollTo({ top: result.scroll, behavior: "instant" });
      Array.from(app.querySelectorAll('[data-action="read-related-material"]'))
        .find((control) => control.dataset.id === result.questionId)?.focus({ preventScroll: true });
    } else {
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    return;
  }
  if (action === "mark-read") { const book=materials.find((item)=>item.id===button.dataset.id);if(book&&!store.readMaterials.includes(book.id)){store.readMaterials.push(book.id);saveStore();render();notify("Қайталағаның белгіленді. Жақсы жұмыс!");}return; }
  if (action === "table-choice") { state.tableId = button.dataset.id; render(); return; }
  if (action === "check-row") { store.checks[button.dataset.id] = !store.checks[button.dataset.id]; saveStore(); render(); return; }
  if (action === "schedule-week") { state.scheduleWeekOffset += Number(button.dataset.step) || 0; render(); return; }
  if (action === "schedule-current") { state.scheduleWeekOffset = 0; render(); return; }
  if (action === "schedule-add-day") {
    const form = document.querySelector("#add-task-form");
    if (!form || !scheduleDateIsSelectable(button.dataset.date)) return;
    form.elements.date.value = button.dataset.date;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
    requestAnimationFrame(() => form.elements.subject.focus({ preventScroll: true }));
    notify(`${formatDate(button.dataset.date)} күні таңдалды. Пән мен уақытты қой.`);
    return;
  }
  if (action === "toggle-task") { const task=store.tasks.find((item)=>item.id===button.dataset.id);if(task){task.done=!task.done;store.minutesByDate[task.date]=Math.max(0,(store.minutesByDate[task.date]||0)+(task.done?task.minutes:-task.minutes));saveStore();render();}return; }
});

document.addEventListener("keydown", (event) => {
  const dialog = document.querySelector(".finish-dialog,.report-dialog");
  if (!dialog) {
    if (event.key === "Escape" && document.querySelector("#test-question-panel.open")) {
      event.preventDefault();
      setQuestionMap(false, true);
    }
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    if (state.finishConfirm) {
      state.finishConfirm = false;
      render();
    } else if (state.reportQuestionId) {
      state.reportQuestionId = null;
      state.reportDraftText = "";
      render();
    }
    restoreModalFocus();
    return;
  }
  if (event.key !== "Tab") return;
  const focusable = [...dialog.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex='-1'])")]
    .filter((element) => !element.hidden && element.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});

document.addEventListener("submit", async (event) => {
  if (event.target.id === "auth-form") {
    event.preventDefault();
    if (!localDevelopment) return;
    if (state.authMode === "reset") {
      state.authNotice = "Бұл — қалпына келтіру прототипі. Хат жіберілмейді, email сақталмайды.";
      render();
      document.querySelector("#auth-email")?.focus({ preventScroll: true });
      return;
    }
    const mode = state.authMode;
    setPreviewAccount("email");
    state.authMode = "login";
    state.authNotice = "";
    goTo("profile");
    notify(mode === "register" ? "Тіркелу прототипі көрсетілді; дерек сақталмады." : "Email кіру прототипі көрсетілді; дерек сақталмады.");
    return;
  }
  if (event.target.id === "personal-practice-form") {
    event.preventDefault();
    const data = new FormData(event.target);
    const diagnostic = event.submitter?.value === "diagnostic";
    void startPersonalTest(diagnostic ? "diagnostic" : "personal-practice", data.get("subject"),
      diagnostic ? "" : data.get("topic"), diagnostic ? "" : data.get("difficulty"));
    return;
  }
  if (event.target.id === "study-profile-form") {
    event.preventDefault();
    const data = new FormData(event.target);
    const rawScore = data.get("targetScore");
    const rawCombo = data.get("profileCombo");
    const examDate = data.get("examDate") || null;
    const targetScore = rawScore === "" ? null : Number(rawScore);
    const profileSubjectIds = rawCombo === "" ? [] : comboPairs[Number(rawCombo)];
    if ((targetScore !== null && (!Number.isInteger(targetScore) || targetScore < 1 || targetScore > 140)) || !profileSubjectIds || (examDate !== null && !isDateKey(examDate))) {
      notify("Мақсатты баллды, емтихан күнін және пән жұбын қайта тексер.");
      return;
    }
    Object.assign(store.studyProfile, { targetScore, examDate, profileSubjectIds: [...profileSubjectIds] });
    state.comboIndex = Math.max(0, savedComboIndex());
    const saved = await saveStore();
    render();
    document.querySelector("#study-profile-form button")?.focus({ preventScroll: true });
    if (saved) notify("Оқу профилі сақталды.");
    return;
  }
  if (event.target.id === "question-report-form") {
    event.preventDefault();
    const questionId = state.reportQuestionId;
    const question = state.activeTest?.questions.find((item) => item.id === questionId) || store.latestResult?.questions.find((item) => item.id === questionId);
    if (!question) { state.reportQuestionId = null; render(); return; }
    const data = new FormData(event.target);
    const errorType = String(data.get("errorType") || "other");
    const description = String(data.get("description") || "").trim().slice(0, 500);
    if (!description) { notify("Қысқа түсіндірме жаз."); return; }
    const reportedAt = new Date().toISOString();
    store.reports.push({ id: crypto.randomUUID(), questionId, version: question.version || 1, topicId: question.topicId, type: "question-content", errorType, description, reportedAt });
    store.reports = store.reports.slice(-500);
    const typeLabels = { "answer-key": "Жауап кілті күмәнді", "question-wording": "Сұрақ түсініксіз", "answer-options": "Жауап нұсқаларында қате бар", explanation: "Түсіндірмеде қате бар", other: "Басқа мәселе" };
    state.reportDraftText = `MEJE · сұрақты тексеру өтініші\nID: ${questionId}\nНұсқа: ${question.version || 1}\nПән: ${question.subject}\nТақырып: ${question.topicTitle || question.topicId}\nҚате түрі: ${typeLabels[errorType] || typeLabels.other}\nТүсіндірме: ${description}`;
    await saveStore();
    render();
    return;
  }
  if (event.target.id === "study-availability-form") {
    event.preventDefault();
    const data = new FormData(event.target);
    const minutes = scheduleDayNames.map((_, index) => {
      const field = data.get(`day-${index}`);
      return field === "" ? null : field === null ? NaN : Number(field);
    });
    if (!isValidWeeklyMinutes(minutes)) { notify("Әр күнге 0–240 минутты 5 минуттық қадаммен енгіз."); return; }
    store.studyProfile.weeklyMinutes = minutes;
    const saved = await saveStore();
    render();
    document.querySelector(".adaptive-plan summary")?.focus({ preventScroll: true });
    if (saved) notify("Апталық бос уақыт сақталды.");
    return;
  }
  if (event.target.matches("[data-daily-goal-form]")) {
    event.preventDefault();
    const minutes = Number(new FormData(event.target).get("dailyGoalMinutes"));
    if (![15,20,30,45,60,90,120].includes(minutes)) { notify("Күндік оқу мақсатын тізімнен таңда."); return; }
    store.dailyGoalMinutes = minutes;
    const saved = await saveStore();
    render();
    if (saved) notify(`Күндік мақсат ${minutes} минут болып сақталды.`);
    return;
  }
  if (event.target.id !== "add-task-form") return;
  event.preventDefault();
  const data = new FormData(event.target);
  const dateKey = String(data.get("date") || ""), subject = String(data.get("subject") || ""), minutes = Number(data.get("minutes"));
  const date = dateFromKey(dateKey), allowedSubjects = new Set(subjects.map((item)=>item.name));
  if (!date || !scheduleDateIsSelectable(dateKey)) { notify("Күнді бүгіннен бастап алдағы 90 күн ішінен таңда."); return; }
  if (!allowedSubjects.has(subject) || ![15,20,30,45].includes(minutes)) { notify("Пән мен оқу уақытын қайта таңда."); return; }
  if (store.tasks.length >= 200) { notify("Кестеде 200 тапсырма бар. Алдымен кейбірін аяқта."); return; }
  const dailyMinutes = store.tasks.filter((task)=>task.date === dateKey).reduce((sum, task)=>sum + task.minutes, 0);
  if (dailyMinutes + minutes > 360) { notify("Бір күнге 6 сағаттан артық жоспарлама. Басқа күнді таңда."); return; }
  store.tasks.push({ id: `${Date.now()}-${Math.random().toString(16).slice(2,6)}`, date: dateKey, subject, minutes, done: false });
  state.scheduleWeekOffset = weekOffsetForDate(date);
  const saved = await saveStore();
  render();
  if (saved) notify("Оқу тапсырмасы кестеге сақталды.");
});

document.addEventListener("input", (event) => {
  if (event.target.matches('[data-action="library-search"]')) {
    state.libraryQuery = event.target.value;
    document.querySelector("#library-books").innerHTML = libraryBookList();
    return;
  }
  if (event.target.matches('[data-action="history-search"]')) {
    state.historyQuery = event.target.value;
    resetHistorySelection();
    render();
    requestAnimationFrame(() => {
      const search = document.querySelector('[data-action="history-search"]');
      if (search) { search.focus({ preventScroll: true }); search.setSelectionRange(search.value.length, search.value.length); }
    });
  }
});

document.addEventListener("change", async (event) => {
  if (event.target.matches('[data-action="topic-flash-subject"]')) {
    const value = event.target.value;
    state.topicFlashSubject = topicFlashcards.some((card) => card.topic === value) ? value : "";
    state.topicFlashIndex = 0;
    state.topicFlashRevealed = false;
    render();
    return;
  }
  if (event.target.matches('[data-action="compare-reference"]')) {
    state.comparisonReference = event.target.value;
    state.comparisonMatch = "";
    render();
    return;
  }
  if (event.target.matches('[data-action="compare-match"]')) {
    state.comparisonMatch = event.target.value;
    render();
    return;
  }
  if (event.target.matches('[data-action="personal-subject"]')) {
    state.personalSubject = event.target.value;
    render();
    return;
  }
  if (event.target.matches('[data-action="quick-subject"]')) {
    const value = event.target.value;
    if (subjectById.has(value)) {
      state.quickSubject = value;
      state.singleSubject = value;
      const available = (practiceVariantsBySubject.get(value) || []).find((item) => item.ready);
      state.practiceVariant = available?.variant || 1;
    }
    render();
    return;
  }
  if (event.target.matches('[data-action="library-subject"]')) {
    state.librarySubject = event.target.value;
    document.querySelector("#library-books").innerHTML = libraryBookList();
    return;
  }
  if (event.target.matches('[data-action="history-century"]')) {
    state.historyCentury = event.target.value;
    resetHistorySelection();
    render();
    return;
  }
  if (event.target.matches('[data-action="match-answer"]')) {
    const test = state.activeTest;
    if (!test) return;
    const response = { ...(test.answers[test.index] || {}) };
    if (event.target.value) response[event.target.dataset.left] = event.target.value;
    else delete response[event.target.dataset.left];
    if (isAnswered(response)) test.answers[test.index] = response;
    else delete test.answers[test.index];
    persistActiveTest(); render();
    return;
  }
  if (event.target.id === "progress-import" && event.target.files?.[0]) {
    try {
      const file = event.target.files[0];
      if (file.size > 5_000_000) throw new RangeError("Файл 5 МБ-тан үлкен.");
      const imported = await importSavedProgress(await file.text());
      Object.assign(store, imported); state.activeTest = store.activeTest;
      state.comboIndex = Math.max(0, savedComboIndex());
      state.view = state.activeTest ? "taking" : "progress";
      render();
      if (state.activeTest && state.activeTest.endsAt > Date.now()) { clearInterval(state.timer); state.timer = setInterval(updateTimer, 1000); }
      notify("Көшірме осы құрылғыдағы деректермен біріктірілді.");
    } catch (error) { notify(error.message || "Файлды аша алмадым."); }
    event.target.value = "";
  }
});

bootstrap();
