const RU_LIT_1 = "01 · Климат и природа; Семья; Ценности: дружба и любовь; Кем я хочу стать?; Жизнь и творчество; Культура одежды; Мир фантазии; Мы выбираем спорт; Каникулы и отдых";
const RU_LIT_2 = "02 · В человеке всё должно быть прекрасно; Живой мир вокруг нас; Климат: погода и времена года; Чудеса света; Древние и современные цивилизации; Язык и общение; Герои и антигерои: реальность и выдуманные истории; Планеты и спутники; Человек и мир техники";

export function buildEnglish(Q) {
  return [
    (v) => {
      const rows = [
        ["My brother ___ to school by bus every day.", "goes", ["go", "going", "gone"]],
        ["She ___ English every evening.", "studies", ["study", "studying", "studied"]],
        ["They ___ football on Fridays.", "play", ["plays", "playing", "played"]],
        ["He ___ his homework after dinner.", "does", ["do", "doing", "did"]],
        ["The bus ___ at eight o'clock.", "leaves", ["leave", "leaving", "left"]],
        ["My sister ___ the piano well.", "plays", ["play", "playing", "played"]],
        ["Tom ___ up early on weekdays.", "gets", ["get", "getting", "got"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct Present Simple form: "${sentence}"`, answer, wrongs, `Present Simple with a third-person singular subject takes "${answer}".`, "Syntax", "Present Simple");
    },
    (v) => {
      const rows = [
        ["Yesterday I ___ a new book.", "bought", ["buy", "buys", "buying"]],
        ["She ___ to school late.", "came", ["come", "comes", "coming"]],
        ["We ___ a film last night.", "watched", ["watch", "watches", "watching"]],
        ["He ___ his keys yesterday.", "lost", ["lose", "loses", "losing"]],
        ["They ___ a lot of photos.", "took", ["take", "takes", "taking"]],
        ["I ___ my grandmother last week.", "visited", ["visit", "visits", "visiting"]],
        ["She ___ a letter to her friend.", "wrote", ["write", "writes", "writing"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct Past Simple form: "${sentence}"`, answer, wrongs, `The sentence refers to the past; "${answer}" is the Past Simple form.`, "Syntax", "Past Simple");
    },
    (v) => {
      const rows = [
        ["I ___ this film already.", "have seen", ["saw", "see", "have saw"]],
        ["She ___ her homework yet.", "hasn't finished", ["didn't finish", "hasn't finish", "haven't finished"]],
        ["They ___ to London twice.", "have been", ["went", "have gone", "were"]],
        ["He ___ just arrived.", "has", ["have", "had", "is"]],
        ["We ___ each other for years.", "have known", ["knew", "know", "have knew"]],
        ["She ___ in this city since 2020.", "has lived", ["lives", "lived", "is living"]],
        ["I ___ never eaten sushi.", "have", ["has", "had", "am"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct Present Perfect form: "${sentence}"`, answer, wrongs, `The sentence connects the past with the present; "${answer}" is the correct Present Perfect form.`, "Syntax", "Present Perfect");
    },
    (v) => {
      const rows = [
        ["This book is ___ than that one.", "more interesting", ["interesting", "most interesting", "as interesting"]],
        ["Today is ___ day of the week.", "the hottest", ["hotter", "hottest", "the hotter"]],
        ["My bag is ___ than yours.", "heavier", ["heavy", "more heavy", "heaviest"]],
        ["She is ___ student in the class.", "the best", ["better", "best", "the better"]],
        ["This is ___ exercise in the book.", "the easiest", ["easier", "easiest", "more easy"]],
        ["The red car is ___ than the blue one.", "faster", ["fast", "fastest", "more fast"]],
        ["Winter is ___ season here.", "the coldest", ["colder", "coldest", "the colder"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct comparative or superlative form: "${sentence}"`, answer, wrongs, `The sentence requires the form "${answer}".`, "Morphology", "Comparatives");
    },
    (v) => {
      const rows = [
        ["You ___ wear a helmet in this area. It's the rule.", "must", ["mustn't", "don't have to", "should"], "The sentence states a rule or obligation."],
        ["You ___ bring a laptop; it's optional.", "don't have to", ["mustn't", "must", "shouldn't"], "The action is optional, not forbidden."],
        ["You ___ smoke here. It's forbidden.", "mustn't", ["don't have to", "must", "needn't"], "The sentence states a prohibition."],
        ["___ I open the window?", "May", ["Must", "Should", "Have to"], "The sentence asks for permission."],
        ["You ___ show your ticket at the entrance.", "have to", ["mustn't", "don't have to", "shouldn't"], "The sentence states an external requirement."],
        ["You ___ use your phone during the exam.", "mustn't", ["don't have to", "must", "have to"], "The sentence states a prohibition."],
        ["You ___ arrive early if you want a seat.", "should", ["must", "mustn't", "don't have to"], "The sentence gives advice."]
      ];
      const [sentence, answer, wrongs, reason] = rows[v % rows.length];
      return Q(`Choose the correct modal verb: "${sentence}"`, answer, wrongs, `"${answer}" is correct here. ${reason}`, "Morphology", "Modals");
    },
    (v) => {
      const rows = [
        ["The girl ___ won the prize is my sister.", "who"],
        ["This is the book ___ I told you about.", "which"],
        ["The man ___ car was stolen called the police.", "whose"],
        ["The city ___ I grew up is very small.", "where"],
        ["I met a boy ___ speaks three languages.", "who"],
        ["The pen ___ you gave me writes well.", "which"],
        ["She has a friend ___ father is a doctor.", "whose"]
      ];
      const [sentence, answer] = rows[v % rows.length];
      return Q(`Choose the correct relative pronoun: "${sentence}"`, answer, ["who", "which", "whose", "where"].filter((x) => x !== answer), `"${answer}" correctly introduces the relative clause.`, "Syntax", "Relative clauses");
    },
    (v) => {
      const rows = [
        ["The letter ___ yesterday.", "was sent", ["sent", "was send", "is sent"]],
        ["The room ___ every day.", "is cleaned", ["cleaned", "was clean", "is cleaning"]],
        ["The building ___ in 1990.", "was built", ["built", "was build", "is built"]],
        ["The results ___ tomorrow.", "will be announced", ["will announce", "announced", "is announced"]],
        ["The homework ___ by the teacher.", "was checked", ["checked", "was check", "is checking"]],
        ["The song ___ by many people.", "is loved", ["loved", "loves", "was loving"]],
        ["The problem ___ now.", "is being discussed", ["discusses", "is discussing", "has discussed"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct passive form: "${sentence}"`, answer, wrongs, `The passive voice is formed correctly as "${answer}".`, "Syntax", "Passive voice");
    },
    (v) => {
      const rows = [
        ["If it rains tomorrow, we ___ at home.", "will stay", ["stay", "stayed", "would stay"]],
        ["If I had more time, I ___ more books.", "would read", ["read", "will read", "would have read"]],
        ["If you study hard, you ___ the exam.", "will pass", ["pass", "passed", "would pass"]],
        ["If she knew the answer, she ___ us.", "would tell", ["tell", "will tell", "told"]],
        ["If they arrive early, we ___ dinner together.", "will have", ["have", "had", "would have"]],
        ["If he were taller, he ___ basketball.", "could play", ["play", "can play", "will play"]],
        ["If you heat ice, it ___.", "melts", ["melted", "would melt", "melting"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct conditional form: "${sentence}"`, answer, wrongs, `The conditional sentence requires "${answer}".`, "Syntax", "Conditionals");
    },
    (v) => {
      const rows = [
        ["I'm interested ___ science.", "in"],
        ["She is good ___ math.", "at"],
        ["We arrived ___ the station at noon.", "at"],
        ["He is afraid ___ dogs.", "of"],
        ["They are looking ___ a new house.", "for"],
        ["This book belongs ___ me.", "to"],
        ["She is responsible ___ the project.", "for"]
      ];
      const [sentence, answer] = rows[v % rows.length];
      return Q(`Choose the correct preposition: "${sentence}"`, answer, ["in", "at", "of", "for", "to"].filter((x) => x !== answer).slice(0, 3), `The correct preposition in this sentence is "${answer}".`, "Morphology", "Prepositions");
    },
    (v) => {
      const rows = [
        ["___ sun rises in the east.", "The"],
        ["She is ___ engineer.", "an"],
        ["I bought ___ umbrella yesterday.", "an"],
        ["___ books on the table are mine.", "The"],
        ["He plays ___ guitar well.", "the"],
        ["We need ___ information about the course.", "some"],
        ["There isn't ___ milk in the fridge.", "any"]
      ];
      const [sentence, answer] = rows[v % rows.length];
      return Q(`Choose the correct article or quantifier: "${sentence}"`, answer, ["a", "an", "the", "some", "any"].filter((x) => x.toLowerCase() !== answer.toLowerCase()).slice(0, 3), `The correct option in this sentence is "${answer}".`, "Morphology", "Articles and quantifiers");
    },
    (v) => {
      const rows = [
        ["child", "children", ["childs", "childrens", "child"]],
        ["man", "men", ["mans", "men's", "man"]],
        ["tooth", "teeth", ["tooths", "toothes", "tooth"]],
        ["foot", "feet", ["foots", "feets", "foot"]],
        ["woman", "women", ["womans", "womens", "woman"]],
        ["mouse", "mice", ["mouses", "mices", "mouse"]],
        ["leaf", "leaves", ["leafs", "leafes", "leaf"]]
      ];
      const [singular, plural, wrongs] = rows[v % rows.length];
      return Q(`What is the plural of "${singular}"?`, plural, wrongs, `The plural of "${singular}" is "${plural}".`, "Morphology", "Plural nouns");
    },
    (v) => {
      const rows = [
        ["happy", "glad", ["sad", "angry", "tired"]],
        ["big", "large", ["small", "tiny", "short"]],
        ["quick", "fast", ["slow", "late", "heavy"]],
        ["begin", "start", ["stop", "end", "finish"]],
        ["smart", "clever", ["stupid", "lazy", "rude"]],
        ["difficult", "hard", ["easy", "simple", "light"]],
        ["small", "little", ["huge", "tall", "wide"]]
      ];
      const [word, synonym, wrongs] = rows[v % rows.length];
      return Q(`Choose the synonym of "${word}".`, synonym, wrongs, `"${synonym}" has a similar meaning to "${word}".`, "Vocabulary and orthography", "Synonyms");
    },
    (v) => {
      const rows = [
        ["careful", "carefully", ["carefuly", "careful", "carefulness"]],
        ["quick", "quickly", ["quick", "quicker", "quickness"]],
        ["quiet", "quietly", ["quite", "quiet", "quietness"]],
        ["clear", "clearly", ["clear", "clearness", "clearer"]],
        ["easy", "easily", ["easy", "easier", "easiness"]],
        ["happy", "happily", ["happy", "happyer", "happiness"]],
        ["good", "well", ["good", "goodly", "better"]]
      ];
      const [adjective, adverb, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct adverb form of "${adjective}".`, adverb, wrongs, `The adverb form of "${adjective}" is "${adverb}".`, "Morphology", "Adverbs");
    },
    (v) => {
      const rows = [
        ["Tom likes football, ___ he doesn't play it.", "but", ["and", "so", "because"]],
        ["She was tired, ___ she finished the work.", "but", ["and", "so", "or"]],
        ["You can take the bus, ___ you can walk.", "or", ["and", "so", "but"]],
        ["It was raining, ___ we stayed at home.", "so", ["but", "or", "because"]],
        ["He didn't study, ___ he passed the test.", "yet", ["so", "because", "and"]],
        ["I wanted to call you, ___ my phone was dead.", "but", ["so", "or", "and"]],
        ["She speaks English, ___ she also speaks French.", "and", ["but", "or", "so"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the best linking word: "${sentence}"`, answer, wrongs, `"${answer}" expresses the correct relationship between the clauses.`, "Syntax", "Linking words");
    },
    (v) => {
      const rows = [
        ["She enjoys ___ books.", "reading", ["to read", "read", "to reading"]],
        ["He wants ___ a doctor.", "to become", ["becoming", "become", "to becoming"]],
        ["They decided ___ the trip.", "to cancel", ["canceling", "cancel", "to canceling"]],
        ["I don't mind ___ the dishes.", "washing", ["to wash", "wash", "to washing"]],
        ["We hope ___ you soon.", "to see", ["seeing", "see", "to seeing"]],
        ["She suggested ___ a taxi.", "taking", ["to take", "take", "to taking"]],
        ["He promised ___ late.", "not to be", ["not being", "to not be", "not be"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct gerund or infinitive form: "${sentence}"`, answer, wrongs, `The main verb in this sentence requires the form "${answer}".`, "Syntax", "Gerund and infinitive");
    },
    (v) => {
      const rows = [
        ["There are ___ apples in the basket.", "a few", ["much", "a little", "little"]],
        ["I have ___ money with me.", "a little", ["many", "a few", "few"]],
        ["How ___ students are in the class?", "many", ["much", "a little", "little"]],
        ["We don't have ___ time.", "much", ["many", "a few", "few"]],
        ["She has ___ friends in this city.", "a few", ["much", "a little", "little"]],
        ["There is ___ water left.", "little", ["many", "a few", "few"]],
        ["How ___ sugar do you need?", "much", ["many", "a few", "few"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct quantifier: "${sentence}"`, answer, wrongs, `"${answer}" is correct with the noun in this sentence.`, "Morphology", "Quantifiers");
    },
    (v) => {
      const rows = [
        ["She doesn't like coffee, ___ she?", "does", ["doesn't", "isn't", "is"]],
        ["They are students, ___ they?", "aren't", ["are", "don't", "isn't"]],
        ["You can swim, ___ you?", "can't", ["can", "don't", "aren't"]],
        ["He has finished, ___ he?", "hasn't", ["has", "didn't", "isn't"]],
        ["It's cold today, ___ it?", "isn't", ["is", "doesn't", "hasn't"]],
        ["We should go, ___ we?", "shouldn't", ["should", "don't", "aren't"]],
        ["She was at home, ___ she?", "wasn't", ["was", "didn't", "isn't"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct question tag: "${sentence}"`, answer, wrongs, `The tag matches the auxiliary and has the opposite polarity: "${answer}".`, "Syntax", "Question tags");
    },
    (v) => {
      const rows = [
        ["I have lived here ___ 2015.", "since"],
        ["She has been ill ___ three days.", "for"],
        ["We have known him ___ a long time.", "for"],
        ["They have been married ___ 2010.", "since"],
        ["He has worked here ___ two years.", "for"],
        ["I haven't seen her ___ Monday.", "since"],
        ["She has slept ___ eight hours.", "for"]
      ];
      const [sentence, answer] = rows[v % rows.length];
      return Q(`Choose the correct preposition: "${sentence}"`, answer, ["since", "for", "from", "during", "at"].filter((x) => x !== answer).slice(0, 3), `Use "${answer}" with the time expression in this sentence.`, "Morphology", "since and for");
    },
    (v) => {
      const rows = [
        ["Bishkek is ___ capital of Kyrgyzstan.", "the", ["a", "an", "—"]],
        ["He went to ___ school by bus.", "—", ["a", "an", "the"]],
        ["She is ___ honest girl.", "an", ["a", "the", "—"]],
        ["They live in ___ Almaty.", "—", ["a", "an", "the"]],
        ["___ Moon is bright tonight.", "The", ["A", "An", "—"]],
        ["I need ___ hour to finish.", "an", ["a", "the", "—"]],
        ["We saw ___ elephant at the zoo.", "an", ["a", "the", "—"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct article (or "—" for no article): "${sentence}"`, answer, wrongs, `"${answer}" is correct in this sentence.`, "Morphology", "Articles");
    },
    (v) => {
      const rows = [
        ["Look! The children ___ in the yard.", "are playing", ["play", "played", "plays"]],
        ["She ___ a book now.", "is reading", ["reads", "read", "reading"]],
        ["I ___ my homework at the moment.", "am doing", ["do", "does", "did"]],
        ["They ___ dinner right now.", "are having", ["have", "had", "has"]],
        ["He ___ TV now.", "is watching", ["watches", "watched", "watch"]],
        ["We ___ for the bus at the moment.", "are waiting", ["wait", "waited", "waits"]],
        ["Listen! The birds ___ in the garden.", "are singing", ["sing", "sang", "sings"]]
      ];
      const [sentence, answer, wrongs] = rows[v % rows.length];
      return Q(`Choose the correct Present Continuous form: "${sentence}"`, answer, wrongs, `Present Continuous is formed with be + -ing: "${answer}".`, "Syntax", "Present Continuous");
    }
  ];
}

export function buildRussian(Q) {
  const ORTHO = "Орфографические нормы";
  const GRAM = "Грамматические и пунктуационные нормы";
  return [
    (v) => {
      const rows = [["школа", "Существительное"], ["бежать", "Глагол"], ["красивый", "Прилагательное"], ["быстро", "Наречие"], ["он", "Местоимение"], ["пять", "Числительное"]];
      const [word, pos] = rows[v % rows.length];
      return Q(`К какой части речи относится слово «${word}»?`, pos, ["Существительное", "Глагол", "Прилагательное", "Наречие", "Местоимение", "Числительное"].filter((x) => x !== pos).slice(0, 3), `«${word}» — ${pos.toLowerCase()}.`, GRAM, "Части речи");
    },
    (v) => {
      const rows = [["ученик", ["ученик", "ученник", "учиник", "ученикк"]], ["молоко", ["молоко", "молако", "молокко", "молокоо"]], ["тетрадь", ["тетрадь", "титрадь", "тетрать", "тетради"]], ["здоровье", ["здоровье", "здаровье", "здоровъе", "здаровъе"]], ["счастье", ["счастье", "щастье", "счастие", "счастьее"]]];
      const [correct, opts] = rows[v % rows.length];
      return Q(`Выберите правильно написанное слово (проверьте слово «${correct}»).`, correct, opts.filter((x) => x !== correct), `Правильное написание: ${correct}.`, ORTHO, "Правописание слов");
    },
    (v) => {
      const rows = [["в школу", "Винительный"], ["в школе", "Предложный"], ["из школы", "Родительный"], ["к школе", "Дательный"], ["со школой", "Творительный"], ["школа", "Именительный"]];
      const [phrase, caseName] = rows[v % rows.length];
      return Q(`В каком падеже стоит существительное в сочетании «${phrase}»?`, caseName, ["Именительный", "Родительный", "Дательный", "Винительный", "Творительный", "Предложный"].filter((x) => x !== caseName).slice(0, 3), `«${phrase}» — ${caseName.toLowerCase()} падеж.`, GRAM, "Падежи");
    },
    (v) => {
      const rows = [["читал", "Прошедшее"], ["читает", "Настоящее"], ["будет читать", "Будущее"], ["писал", "Прошедшее"], ["пишет", "Настоящее"], ["напишет", "Будущее"]];
      const [verb, tense] = rows[v % rows.length];
      return Q(`В каком времени стоит глагол «${verb}»?`, tense, ["Прошедшее", "Настоящее", "Будущее", "Неопределённое"].filter((x) => x !== tense).slice(0, 3), `«${verb}» — ${tense.toLowerCase()} время.`, GRAM, "Время глагола");
    },
    (v) => {
      const rows = [["красивый", "прекрасный"], ["быстрый", "скорый"], ["храбрый", "смелый"], ["умный", "разумный"], ["большой", "огромный"], ["грустный", "печальный"]];
      const [word, syn] = rows[v % rows.length];
      return Q(`Найдите синоним к слову «${word}».`, syn, ["прекрасный", "скорый", "смелый", "разумный", "огромный", "печальный"].filter((x) => x !== syn).slice(0, 3), `«${word}» и «${syn}» — синонимы.`, GRAM, "Синонимы");
    },
    (v) => {
      const rows = [["большой", "маленький"], ["высокий", "низкий"], ["быстрый", "медленный"], ["открытый", "закрытый"], ["горячий", "холодный"], ["длинный", "короткий"]];
      const [word, ant] = rows[v % rows.length];
      return Q(`Найдите антоним к слову «${word}».`, ant, ["маленький", "низкий", "медленный", "закрытый", "холодный", "короткий"].filter((x) => x !== ant).slice(0, 3), `«${word}» и «${ant}» — антонимы.`, GRAM, "Антонимы");
    },
    (v) => {
      const rows = [["Яблоки, груши и сливы лежали на столе.", "Однородные члены"], ["Москва — столица России.", "Тире между подлежащим и сказуемым"], ["Он пришёл, но никого не было дома.", "Противительный союз"], ["Если будет дождь, мы останемся дома.", "Условная придаточная"], ["Солнце взошло, и всё ожило.", "Сложносочинённое предложение"], ["Она сказала: «Я вернусь».", "Прямая речь"]];
      const [sentence, role] = rows[v % rows.length];
      return Q(`Определите функцию знака препинания в предложении «${sentence}».`, role, ["Однородные члены", "Тире между подлежащим и сказуемым", "Противительный союз", "Условная придаточная", "Сложносочинённое предложение", "Прямая речь"].filter((x) => x !== role).slice(0, 3), `«${sentence}» — ${role.toLowerCase()}.`, GRAM, "Пунктуация");
    },
    (v) => {
      const rows = [["Ученик читает книгу.", "Ученик"], ["Учитель начал урок.", "Учитель"], ["Дети играли во дворе.", "Дети"], ["Солнце светит ярко.", "Солнце"], ["Друзья пошли в парк.", "Друзья"], ["Мама приготовила обед.", "Мама"]];
      const [sentence, subject] = rows[v % rows.length];
      return Q(`Найдите подлежащее в предложении «${sentence}».`, subject, ["Ученик", "Учитель", "Дети", "Солнце", "Друзья", "Мама"].filter((x) => x !== subject).slice(0, 3), `Подлежащее — «${subject}».`, GRAM, "Подлежащее");
    },
    (v) => {
      const rows = [["Ученик читает книгу.", "читает"], ["Учитель начал урок.", "начал"], ["Дети играли во дворе.", "играли"], ["Солнце светит ярко.", "светит"], ["Друзья пошли в парк.", "пошли"], ["Мама приготовила обед.", "приготовила"]];
      const [sentence, predicate] = rows[v % rows.length];
      return Q(`Найдите сказуемое в предложении «${sentence}».`, predicate, ["Ученик", "Учитель", "Дети", "Солнце", "Друзья", "Мама", "читает", "начал", "играли", "светит", "пошли", "приготовила"].filter((x) => x !== predicate).slice(0, 3), `Сказуемое — «${predicate}».`, GRAM, "Сказуемое");
    },
    (v) => {
      const rows = [["школа", 2], ["библиотека", 5], ["ученик", 3], ["учитель", 3], ["тетрадь", 2], ["урок", 2]];
      const [word, count] = rows[v % rows.length];
      return Q(`Сколько слогов в слове «${word}»?`, count, [count + 1, count - 1, count + 2], `Количество слогов в слове «${word}»: ${count}.`, ORTHO, "Слоги");
    },
    (v) => {
      const rows = [["повествовательное", "Солнце светит."], ["вопросительное", "Ты придёшь?"], ["восклицательное", "Как красиво!"], ["побудительное", "Откройте окно."], ["повествовательное", "Дети играют."], ["вопросительное", "Где книга?"]];
      const [type, sentence] = rows[v % rows.length];
      return Q(`Определите тип предложения по цели высказывания: «${sentence}».`, type, ["Повествовательное", "Вопросительное", "Восклицательное", "Побудительное"].filter((x) => x.toLowerCase() !== type.toLowerCase()).slice(0, 3), `«${sentence}» — ${type.toLowerCase()} предложение.`, GRAM, "Типы предложений");
    },
    (v) => {
      const rows = [["Солнце взошло, и птицы запели.", "Сложносочинённое"], ["Ученик читает книгу.", "Простое"], ["Я пришёл, но его не было.", "Сложносочинённое"], ["Дети играют во дворе.", "Простое"], ["Если будет дождь, мы останемся дома.", "Сложноподчинённое"], ["Мама приготовила обед.", "Простое"]];
      const [sentence, type] = rows[v % rows.length];
      return Q(`Определите структуру предложения: «${sentence}».`, type, ["Простое", "Сложносочинённое", "Сложноподчинённое", "Односоставное"].filter((x) => x !== type).slice(0, 3), `«${sentence}» — ${type.toLowerCase()} предложение.`, GRAM, "Структура предложения");
    },
    (v) => {
      const rows = [["Труд кормит, а лень портит.", "Труд приносит пользу, лень вредит"], ["Век живи — век учись.", "Учиться нужно всю жизнь"], ["Друг познаётся в беде.", "Друзья проверяются трудностями"], ["Семь раз отмерь, один раз отрежь.", "Сначала подумай, потом действуй"], ["Без труда не вытащишь и рыбку из пруда.", "Без усилий результата не будет"], ["Тише едешь — дальше будешь.", "Спокойный темп доводит до цели"]];
      const [proverb, meaning] = rows[v % rows.length];
      return Q(`Каково значение пословицы «${proverb}»?`, meaning, ["Труд приносит пользу, лень вредит", "Учиться нужно всю жизнь", "Друзья проверяются трудностями", "Сначала подумай, потом действуй", "Без усилий результата не будет", "Спокойный темп доводит до цели"].filter((x) => x !== meaning).slice(0, 3), `«${proverb}» — ${meaning.toLowerCase()}.`, GRAM, "Пословицы");
    },
    (v) => {
      const rows = [["ключ", "Родник и предмет для двери"], ["лук", "Растение и оружие"], ["мир", "Вселенная и отсутствие войны"], ["коса", "Причёска и инструмент"], ["язык", "Орган речи и средство общения"], ["ручка", "Пишущий предмет и часть тела"]];
      const [word, meaning] = rows[v % rows.length];
      return Q(`Какая характеристика показывает омонимичное употребление слова «${word}»?`, meaning, ["Только одно значение", "Нет синонимов", "Нет антонимов"], `«${word}»: ${meaning.toLowerCase()}.`, GRAM, "Омонимы");
    },
    (v) => {
      const rows = [["золотые руки", "Умелый человек"], ["бить баклуши", "Бездельничать"], ["как рыба в воде", "Чувствовать себя уверенно"], ["ни свет ни заря", "Очень рано"], ["держать слово", "Выполнять обещание"], ["водить за нос", "Обманывать"]];
      const [idiom, meaning] = rows[v % rows.length];
      return Q(`Каково значение фразеологизма «${idiom}»?`, meaning, ["Умелый человек", "Бездельничать", "Чувствовать себя уверенно", "Очень рано", "Выполнять обещание", "Обманывать"].filter((x) => x !== meaning).slice(0, 3), `«${idiom}» — ${meaning.toLowerCase()}.`, GRAM, "Фразеологизмы");
    },
    (v) => {
      const rows = [["не был", "НЕ"], ["ни разу", "НИ"], ["не знаю", "НЕ"], ["никого", "НИ"], ["не хочу", "НЕ"], ["ни с кем", "НИ"]];
      const [phrase, answer] = rows[v % rows.length];
      return Q(`Какая частица пишется в сочетании «${phrase}»?`, answer, ["НЕ", "НИ"].filter((x) => x !== answer).concat(["Частица не пишется", "Пишется только через дефис"]).slice(0, 3), `В сочетании «${phrase}» пишется ${answer}.`, ORTHO, "НЕ и НИ");
    },
    (v) => {
      const rows = [["пришёл", "при-"], ["открыл", "от-"], ["записал", "за-"], ["переписал", "пере-"], ["нарисовал", "на-"], ["выбежал", "вы-"]];
      const [word, prefix] = rows[v % rows.length];
      return Q(`Определите приставку в слове «${word}».`, prefix, ["при-", "от-", "за-", "пере-", "на-", "вы-"].filter((x) => x !== prefix).slice(0, 3), `В слове «${word}» приставка ${prefix}.`, ORTHO, "Приставки");
    },
    (v) => {
      const rows = [["Он не пришёл на урок.", "Отрицание"], ["Никто не ответил.", "Отрицательное местоимение"], ["Это был нелёгкий день.", "Слитное написание НЕ"], ["Он сказал неправду.", "Слитное написание НЕ"], ["Не друг, а враг.", "Раздельное написание НЕ"], ["Ни разу не опоздал.", "Усиление отрицания"]];
      const [sentence, role] = rows[v % rows.length];
      return Q(`Определите функцию «не/ни» в предложении «${sentence}».`, role, ["Отрицание", "Отрицательное местоимение", "Слитное написание НЕ", "Раздельное написание НЕ", "Усиление отрицания"].filter((x) => x !== role).slice(0, 3), `«${sentence}» — ${role.toLowerCase()}.`, ORTHO, "НЕ и НИ");
    },
    (v) => {
      const rows = [["В человеке всё должно быть прекрасно.", "всё"], ["Книга лежала на столе.", "Книга"], ["Дети играли в саду.", "Дети"], ["Осень наступила рано.", "Осень"], ["Птицы улетели на юг.", "Птицы"], ["Мелкий дождь стучал по крыше.", "дождь"]];
      const [sentence, subject] = rows[v % rows.length];
      return Q(`Найдите подлежащее в предложении «${sentence}».`, subject, ["всё", "Книга", "Дети", "Осень", "Птицы", "дождь", "человеке", "столе", "саду", "крыше"].filter((x) => x !== subject).slice(0, 3), `Подлежащее — «${subject}».`, GRAM, "Подлежащее");
    },
    (v) => {
      const rows = [["луч", "свет"], ["мороз", "холод"], ["путь", "дорога"], ["дом", "жилище"], ["друг", "товарищ"], ["работа", "труд"]];
      const [word, syn] = rows[v % rows.length];
      return Q(`Найдите слово, близкое по значению к слову «${word}».`, syn, ["свет", "холод", "дорога", "жилище", "товарищ", "труд"].filter((x) => x !== syn).slice(0, 3), `«${word}» и «${syn}» — синонимы.`, GRAM, "Синонимы");
    }
  ];
}

export function buildRussianLiterature(Q) {
  const rows = [
    ["Евгений Онегин", "Александр Пушкин", ["Михаил Лермонтов", "Николай Гоголь", "Иван Тургенев"], "роман в стихах", RU_LIT_1, "Пушкин"],
    ["Герой нашего времени", "Михаил Лермонтов", ["Александр Пушкин", "Фёдор Достоевский", "Лев Толстой"], "роман", RU_LIT_1, "Лермонтов"],
    ["Мёртвые души", "Николай Гоголь", ["Иван Тургенев", "Антон Чехов", "Лев Толстой"], "поэма", RU_LIT_1, "Гоголь"],
    ["Отцы и дети", "Иван Тургенев", ["Николай Гоголь", "Фёдор Достоевский", "Михаил Булгаков"], "роман", RU_LIT_2, "Тургенев"],
    ["Преступление и наказание", "Фёдор Достоевский", ["Лев Толстой", "Иван Тургенев", "Антон Чехов"], "роман", RU_LIT_2, "Достоевский"],
    ["Война и мир", "Лев Толстой", ["Фёдор Достоевский", "Михаил Шолохов", "Борис Пастернак"], "роман-эпопея", RU_LIT_2, "Толстой"],
    ["Вишнёвый сад", "Антон Чехов", ["Николай Гоголь", "Иван Тургенев", "Александр Островский"], "пьеса", RU_LIT_2, "Чехов"],
    ["Шинель", "Николай Гоголь", ["Александр Пушкин", "Фёдор Достоевский", "Антон Чехов"], "повесть", RU_LIT_1, "Гоголь"],
    ["Хамелеон", "Антон Чехов", ["Иван Тургенев", "Лев Толстой", "Михаил Булгаков"], "рассказ", RU_LIT_1, "Чехов"],
    ["Судьба человека", "Михаил Шолохов", ["Борис Пастернак", "Александр Твардовский", "Константин Паустовский"], "рассказ", RU_LIT_2, "Шолохов"],
    ["Мастер и Маргарита", "Михаил Булгаков", ["Борис Пастернак", "Михаил Шолохов", "Антон Чехов"], "роман", RU_LIT_2, "Булгаков"],
    ["Доктор Живаго", "Борис Пастернак", ["Михаил Булгаков", "Александр Твардовский", "Лев Толстой"], "роман", RU_LIT_2, "Пастернак"],
    ["Василий Тёркин", "Александр Твардовский", ["Михаил Шолохов", "Борис Пастернак", "Константин Паустовский"], "поэма", RU_LIT_2, "Твардовский"],
    ["Кладовая солнца", "Михаил Пришвин", ["Константин Паустовский", "Антон Чехов", "Иван Тургенев"], "повесть", RU_LIT_1, "Пришвин"],
    ["После бала", "Лев Толстой", ["Николай Гоголь", "Фёдор Достоевский", "Антон Чехов"], "рассказ", RU_LIT_1, "Толстой"],
    ["Моцарт и Сальери", "Александр Пушкин", ["Михаил Лермонтов", "Николай Гоголь", "Лев Толстой"], "трагедия", RU_LIT_1, "Пушкин"],
    ["Ночь перед Рождеством", "Николай Гоголь", ["Александр Пушкин", "Иван Тургенев", "Антон Чехов"], "повесть", RU_LIT_1, "Гоголь"],
    ["Телеграмма", "Константин Паустовский", ["Михаил Пришвин", "Михаил Шолохов", "Борис Пастернак"], "рассказ", RU_LIT_1, "Паустовский"],
    ["Тихий Дон", "Михаил Шолохов", ["Лев Толстой", "Борис Пастернак", "Михаил Булгаков"], "роман-эпопея", RU_LIT_2, "Шолохов"],
    ["Анна Каренина", "Лев Толстой", ["Фёдор Достоевский", "Иван Тургенев", "Антон Чехов"], "роман", RU_LIT_2, "Толстой"]
  ];
  return rows.map(([title, author, wrongs, genre, section, subtopic]) => () => Q(
    `Кто автор произведения «${title}»?`,
    author,
    wrongs,
    `«${title}» — ${genre} ${author}.`,
    section,
    subtopic
  ));
}
