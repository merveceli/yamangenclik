export interface GrammarBlankQuestion {
  id: string;
  unitSlug: string;
  grammarTopic: string;
  sentence: string; // Contains "___" for the blank
  options: string[];
  answer: string;
  explanation: string;
}

export const GRAMMAR_BLANK_BANK: GrammarBlankQuestion[] = [
  // ── 1. ÜNİTE: SCHOOL LIFE ────────────────────────────────────────────────
  {
    id: "g1-tobe-1",
    unitSlug: "school-life",
    grammarTopic: "The Verb 'to be'",
    sentence: "I ___ from Türkiye. I am Turkish.",
    options: ["am", "is", "are", "be"],
    answer: "am",
    explanation: "'I' öznesiyle her zaman 'am' kullanılır.",
  },
  {
    id: "g1-tobe-2",
    unitSlug: "school-life",
    grammarTopic: "The Verb 'to be'",
    sentence: "She ___ a hardworking student in 5-A.",
    options: ["is", "am", "are", "do"],
    answer: "is",
    explanation: "'He, She, It' tekil özneleriyle 'is' kullanılır.",
  },
  {
    id: "g1-tobe-3",
    unitSlug: "school-life",
    grammarTopic: "The Verb 'to be'",
    sentence: "We ___ happy at school today.",
    options: ["are", "is", "am", "be"],
    answer: "are",
    explanation: "'We, You, They' çoğul özneleriyle 'are' kullanılır.",
  },
  {
    id: "g1-tobe-4",
    unitSlug: "school-life",
    grammarTopic: "The Verb 'to be'",
    sentence: "___ they in the science club?",
    options: ["Are", "Is", "Am", "Do"],
    answer: "Are",
    explanation: "'They' öznesiyle soru sorarken 'Are' başa gelir.",
  },
  {
    id: "g1-like-1",
    unitSlug: "school-life",
    grammarTopic: "like / love / don't like / hate + V-ing",
    sentence: "I love ___ football with my friends.",
    options: ["playing", "play", "plays", "played"],
    answer: "playing",
    explanation: "'like, love, don't like, hate' fiillerinden sonra fiile '-ing' eklenir.",
  },
  {
    id: "g1-like-2",
    unitSlug: "school-life",
    grammarTopic: "like / love / don't like / hate + V-ing",
    sentence: "He ___ like getting up early on Sundays.",
    options: ["doesn't", "don't", "isn't", "aren't"],
    answer: "doesn't",
    explanation: "'He, She, It' özneleriyle olumsuz yaparken 'doesn't like' kullanılır.",
  },
  {
    id: "g1-like-3",
    unitSlug: "school-life",
    grammarTopic: "like / love / don't like / hate + V-ing",
    sentence: "My sister hates ___ boring books.",
    options: ["reading", "read", "reads", "to readed"],
    answer: "reading",
    explanation: "'hate' fiilinden sonra gelen fiil '-ing' takısı alır.",
  },
  {
    id: "g1-qw-1",
    unitSlug: "school-life",
    grammarTopic: "Question Words",
    sentence: "___ are you from? — I am from Spain.",
    options: ["Where", "Who", "When", "How old"],
    answer: "Where",
    explanation: "Bir yer veya ülke sorarken 'Where' (nerede/nereli) kullanılır.",
  },
  {
    id: "g1-qw-2",
    unitSlug: "school-life",
    grammarTopic: "Question Words",
    sentence: "___ is your favourite school subject? — Maths.",
    options: ["What", "Where", "Who", "When"],
    answer: "What",
    explanation: "Nesne, ders veya bilgi sorarken 'What' (ne) kullanılır.",
  },
  {
    id: "g1-qw-3",
    unitSlug: "school-life",
    grammarTopic: "Question Words",
    sentence: "___ is your English teacher? — Mr. Kaya.",
    options: ["Who", "Where", "What", "Which"],
    answer: "Who",
    explanation: "Bir kişi sorarken 'Who' (kim) soru kelimesi kullanılır.",
  },
  {
    id: "g1-qw-4",
    unitSlug: "school-life",
    grammarTopic: "Question Words",
    sentence: "___ old is your best friend? — Eleven.",
    options: ["How", "What", "Where", "Who"],
    answer: "How",
    explanation: "Yaş sorarken 'How old ...?' kalıbı kullanılır.",
  },
  {
    id: "g1-qw-5",
    unitSlug: "school-life",
    grammarTopic: "Question Words",
    sentence: "___ do you have music class? — On Tuesday.",
    options: ["When", "Who", "Where", "How many"],
    answer: "When",
    explanation: "Zaman veya gün sorarken 'When' (ne zaman) kullanılır.",
  },

  // ── 2. ÜNİTE: CLASSROOM LIFE ─────────────────────────────────────────────
  {
    id: "g2-dem-1",
    unitSlug: "classroom-life",
    grammarTopic: "This / That / These / Those",
    sentence: "___ is my pencil case here in my hand.",
    options: ["This", "These", "Those", "They"],
    answer: "This",
    explanation: "Yakındaki tekil nesneler için 'This' kullanılır.",
  },
  {
    id: "g2-dem-2",
    unitSlug: "classroom-life",
    grammarTopic: "This / That / These / Those",
    sentence: "___ are my notebooks on the desk here.",
    options: ["These", "This", "That", "It"],
    answer: "These",
    explanation: "Yakındaki çoğul nesneler için 'These' kullanılır.",
  },
  {
    id: "g2-dem-3",
    unitSlug: "classroom-life",
    grammarTopic: "This / That / These / Those",
    sentence: "Look over there! ___ is the school bus.",
    options: ["That", "This", "These", "Those"],
    answer: "That",
    explanation: "Uzaktaki tekil nesneler için 'That' kullanılır.",
  },
  {
    id: "g2-can-1",
    unitSlug: "classroom-life",
    grammarTopic: "can / can't",
    sentence: "I ___ speak English and Turkish very well.",
    options: ["can", "am", "does", "has"],
    answer: "can",
    explanation: "Yeteneklerimizi anlatırken 'can + fiil' kullanırız.",
  },
  {
    id: "g2-can-2",
    unitSlug: "classroom-life",
    grammarTopic: "can / can't",
    sentence: "___ I open the window, please?",
    options: ["Can", "Am", "Does", "Is"],
    answer: "Can",
    explanation: "Sınıfta kibar izin isterken 'Can I ...?' kalıbını kullanırız.",
  },
  {
    id: "g2-art-1",
    unitSlug: "classroom-life",
    grammarTopic: "a / an / the (Articles)",
    sentence: "There is ___ eraser on the teacher's desk.",
    options: ["an", "a", "the", "are"],
    answer: "an",
    explanation: "Sesli harfle başlayan tekil kelimeden ('eraser') önce 'an' gelir.",
  },
  {
    id: "g2-art-2",
    unitSlug: "classroom-life",
    grammarTopic: "a / an / the (Articles)",
    sentence: "I want to buy ___ new dictionary today.",
    options: ["a", "an", "are", "two"],
    answer: "a",
    explanation: "Sessiz harfle başlayan tekil kelimeden ('new dictionary') önce 'a' gelir.",
  },
  {
    id: "g2-must-1",
    unitSlug: "classroom-life",
    grammarTopic: "must / mustn't",
    sentence: "You ___ be quiet in the school library.",
    options: ["must", "mustn't", "can't", "isn't"],
    answer: "must",
    explanation: "Zorunluluk ve olumlu kurallarda 'must' kullanılır.",
  },
  {
    id: "g2-must-2",
    unitSlug: "classroom-life",
    grammarTopic: "must / mustn't",
    sentence: "Students ___ run in the classroom.",
    options: ["mustn't", "must", "can", "are"],
    answer: "mustn't",
    explanation: "Yasak ve olumsuz kurallarda 'mustn't' kullanılır.",
  },
  {
    id: "g2-time-1",
    unitSlug: "classroom-life",
    grammarTopic: "Prepositions of Time (in/on/at)",
    sentence: "Our English lesson starts ___ 9 o'clock.",
    options: ["at", "in", "on", "to"],
    answer: "at",
    explanation: "Saatlerin önünde her zaman 'at' kullanılır.",
  },
  {
    id: "g2-time-2",
    unitSlug: "classroom-life",
    grammarTopic: "Prepositions of Time (in/on/at)",
    sentence: "We have science club ___ Fridays.",
    options: ["on", "at", "in", "for"],
    answer: "on",
    explanation: "Günlerin önünde her zaman 'on' kullanılır.",
  },
  {
    id: "g2-time-3",
    unitSlug: "classroom-life",
    grammarTopic: "Prepositions of Time (in/on/at)",
    sentence: "My birthday is ___ October.",
    options: ["in", "on", "at", "under"],
    answer: "in",
    explanation: "Aylar, mevsimler ve yılların önünde 'in' kullanılır.",
  },

  // ── 3. ÜNİTE: PERSONAL LIFE ──────────────────────────────────────────────
  {
    id: "g3-have-1",
    unitSlug: "personal-life",
    grammarTopic: "have got / has got",
    sentence: "I ___ got brown eyes and short black hair.",
    options: ["have", "has", "am", "is"],
    answer: "have",
    explanation: "'I, You, We, They' özneleriyle 'have got' kullanılır.",
  },
  {
    id: "g3-have-2",
    unitSlug: "personal-life",
    grammarTopic: "have got / has got",
    sentence: "She ___ got a tall brother and a cute cat.",
    options: ["has", "have", "is", "does"],
    answer: "has",
    explanation: "'He, She, It' özneleriyle 'has got' kullanılır.",
  },
  {
    id: "g3-have-3",
    unitSlug: "personal-life",
    grammarTopic: "have got / has got",
    sentence: "___ your father got a moustache?",
    options: ["Has", "Have", "Is", "Do"],
    answer: "Has",
    explanation: "Tekil öznede ('your father') soru sorarken 'Has ... got?' kullanılır.",
  },
  {
    id: "g3-poss-1",
    unitSlug: "personal-life",
    grammarTopic: "Possessive Case ('s)",
    sentence: "This is ___ bicycle. He rides it every day.",
    options: ["Ali's", "Ali", "Alis", "Ali is"],
    answer: "Ali's",
    explanation: "Bir şeyin kime ait olduğunu göstermek için isme `'s` eklenir.",
  },
  {
    id: "g3-poss-2",
    unitSlug: "personal-life",
    grammarTopic: "Possessive Case ('s)",
    sentence: "My ___ job is very exciting; she is a doctor.",
    options: ["mother's", "mother", "mothers is", "mother got"],
    answer: "mother's",
    explanation: "Sahiplik belirtmek için 'mother' kelimesine `'s` eklenir ('mother's job').",
  },
  {
    id: "g3-ps-1",
    unitSlug: "personal-life",
    grammarTopic: "Present Simple Tense",
    sentence: "Every morning, I ___ my teeth after breakfast.",
    options: ["brush", "brushes", "brushing", "brushed"],
    answer: "brush",
    explanation: "'I' öznesiyle geniş zamanda fiil yalın haliyle kullanılır.",
  },
  {
    id: "g3-ps-2",
    unitSlug: "personal-life",
    grammarTopic: "Present Simple Tense",
    sentence: "My uncle ___ to work by bus every day.",
    options: ["goes", "go", "going", "is go"],
    answer: "goes",
    explanation: "'He, She, It' özneleriyle geniş zamanda fiile '-s / -es' eklenir.",
  },
  {
    id: "g3-ps-3",
    unitSlug: "personal-life",
    grammarTopic: "Present Simple Tense",
    sentence: "___ you play chess in your free time?",
    options: ["Do", "Does", "Are", "Is"],
    answer: "Do",
    explanation: "'You' öznesiyle geniş zaman sorusu 'Do' ile kurulur.",
  },
  {
    id: "g3-ps-4",
    unitSlug: "personal-life",
    grammarTopic: "Present Simple Tense",
    sentence: "She ___ watch TV late at night.",
    options: ["doesn't", "don't", "isn't", "hasn't"],
    answer: "doesn't",
    explanation: "'She' öznesiyle geniş zamanda olumsuz cümle 'doesn't' ile yapılır.",
  },
  {
    id: "g3-ps-5",
    unitSlug: "personal-life",
    grammarTopic: "Present Simple Tense",
    sentence: "He ___ up at 7 o'clock on weekdays.",
    options: ["gets", "get", "getting", "got"],
    answer: "gets",
    explanation: "'He' öznesiyle 'get' fiiline '-s' eklenir: 'gets up'.",
  },

  // ── 4. ÜNİTE: FAMILY LIFE ────────────────────────────────────────────────
  {
    id: "g4-pp-1",
    unitSlug: "family-life",
    grammarTopic: "Possessive Pronouns",
    sentence: "This jacket is not mine. It is ___.",
    options: ["hers", "her", "she", "him"],
    answer: "hers",
    explanation: "İsim olmadan tek başına 'onunki' demek için 'hers' iyelik zamiri kullanılır.",
  },
  {
    id: "g4-pp-2",
    unitSlug: "family-life",
    grammarTopic: "Possessive Pronouns",
    sentence: "These boots belong to me. They are ___.",
    options: ["mine", "my", "me", "I"],
    answer: "mine",
    explanation: "'Benimki' anlamında tek başına kullanılan zamir 'mine'dır.",
  },
  {
    id: "g4-pp-3",
    unitSlug: "family-life",
    grammarTopic: "Possessive Pronouns",
    sentence: "We have a blue umbrella. The blue one is ___.",
    options: ["ours", "our", "us", "we"],
    answer: "ours",
    explanation: "'Bizimki' demek için 'ours' kullanılır.",
  },
  {
    id: "g4-pc-1",
    unitSlug: "family-life",
    grammarTopic: "Present Continuous Tense",
    sentence: "Look! It is ___ outside. Take your umbrella!",
    options: ["raining", "rain", "rains", "rained"],
    answer: "raining",
    explanation: "Şu anda olan olaylarda 'am/is/are + V-ing' kullanılır.",
  },
  {
    id: "g4-pc-2",
    unitSlug: "family-life",
    grammarTopic: "Present Continuous Tense",
    sentence: "They ___ playing basketball in the garden now.",
    options: ["are", "is", "am", "do"],
    answer: "are",
    explanation: "'They' öznesiyle şimdiki zamanda 'are + V-ing' kullanılır.",
  },
  {
    id: "g4-pc-3",
    unitSlug: "family-life",
    grammarTopic: "Present Continuous Tense",
    sentence: "She is ___ a warm red scarf today.",
    options: ["wearing", "wear", "wears", "wore"],
    answer: "wearing",
    explanation: "'is' yardımcı fiilinden sonra şimdiki zamanda '-ing' gelir.",
  },
  {
    id: "g4-pc-4",
    unitSlug: "family-life",
    grammarTopic: "Present Continuous Tense",
    sentence: "___ your brother swimming right now?",
    options: ["Is", "Are", "Does", "Do"],
    answer: "Is",
    explanation: "'your brother' tekil olduğu için 'Is ... V-ing?' diye sorulur.",
  },
  {
    id: "g4-sug-1",
    unitSlug: "family-life",
    grammarTopic: "Suggestions & Accepting / Refusing",
    sentence: "___ go for a walk in the park!",
    options: ["Let's", "How about", "Would", "Do"],
    answer: "Let's",
    explanation: "Öneriden sonra fiil yalın haldeyse ('go') 'Let's' kullanılır.",
  },
  {
    id: "g4-sug-2",
    unitSlug: "family-life",
    grammarTopic: "Suggestions & Accepting / Refusing",
    sentence: "___ playing tennis this afternoon?",
    options: ["How about", "Let's", "Shall we", "Can we"],
    answer: "How about",
    explanation: "'How about' kalıbından sonra gelen fiile '-ing' eklenir ('playing').",
  },
  {
    id: "g4-sug-3",
    unitSlug: "family-life",
    grammarTopic: "Suggestions & Accepting / Refusing",
    sentence: "___ we watch a comedy film tonight?",
    options: ["Shall", "Let's", "How", "Does"],
    answer: "Shall",
    explanation: "'Shall we + yalın fiil?' nazik bir öneri sorusudur.",
  },

  // ── 5. ÜNİTE: LIFE IN THE NEIGHBOURHOOD ──────────────────────────────────
  {
    id: "g5-prep-1",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Prepositions of Place",
    sentence: "The bakery is ___ the bank and the pharmacy.",
    options: ["between", "under", "on", "behind of"],
    answer: "between",
    explanation: "İki yerin ortasında olduğunu söylemek için 'between ... and ...' kullanılır.",
  },
  {
    id: "g5-prep-2",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Prepositions of Place",
    sentence: "The cat is sleeping ___ the sofa.",
    options: ["under", "between", "next", "opposite of"],
    answer: "under",
    explanation: "'Altında' anlamında 'under' kullanılır.",
  },
  {
    id: "g5-prep-3",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Prepositions of Place",
    sentence: "The library is ___ to the hospital.",
    options: ["next", "near", "in front", "behind"],
    answer: "next",
    explanation: "'Bitişiğinde / yanında' kalıbı 'next to' şeklindedir.",
  },
  {
    id: "g5-there-1",
    unitSlug: "neighbourhood-life",
    grammarTopic: "There is / There are",
    sentence: "There ___ a big supermarket in my neighbourhood.",
    options: ["is", "are", "am", "have"],
    answer: "is",
    explanation: "Tekil isimlerle ('a big supermarket') 'There is' kullanılır.",
  },
  {
    id: "g5-there-2",
    unitSlug: "neighbourhood-life",
    grammarTopic: "There is / There are",
    sentence: "There ___ two parks near our school.",
    options: ["are", "is", "has", "was"],
    answer: "are",
    explanation: "Çoğul isimlerle ('two parks') 'There are' kullanılır.",
  },
  {
    id: "g5-dir-1",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Giving Directions",
    sentence: "Go ___ ahead and turn left at the corner.",
    options: ["straight", "between", "opposite", "next"],
    answer: "straight",
    explanation: "'Düz ilerle' demek için 'Go straight ahead' kalıbı kullanılır.",
  },
  {
    id: "g5-dir-2",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Giving Directions",
    sentence: "___ right into Park Street. The cafe is on your left.",
    options: ["Turn", "Go to", "Pass on", "Take in"],
    answer: "Turn",
    explanation: "'Sağa dön' demek için 'Turn right' kullanılır.",
  },
  {
    id: "g5-purp-1",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Infinitive of Purpose",
    sentence: "I go to the bakery ___ buy fresh bread.",
    options: ["to", "for", "at", "in"],
    answer: "to",
    explanation: "Amaç bildirirken fiilden önce 'to' kullanılır ('to buy' = almak için).",
  },
  {
    id: "g5-purp-2",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Infinitive of Purpose",
    sentence: "She went to the library ___ study for the exam.",
    options: ["to", "for", "by", "with"],
    answer: "to",
    explanation: "Bir eylemin amacını anlatmak için 'to + yalın fiil' kullanılır.",
  },
  {
    id: "g5-ord-1",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Order of Adjectives",
    sentence: "They live in a ___ house near the park.",
    options: ["big white", "white big", "big a white", "house big"],
    answer: "big white",
    explanation: "Sıfat sıralamasında önce boyut ('big'), sonra renk ('white') gelir.",
  },
  {
    id: "g5-obj-1",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Object Pronouns",
    sentence: "Where is my mother? I can't see ___.",
    options: ["her", "she", "hers", "him"],
    answer: "her",
    explanation: "Fiilden sonra 'onu' (kadın) anlamında nesne zamiri 'her' kullanılır.",
  },
  {
    id: "g5-obj-2",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Object Pronouns",
    sentence: "The teacher is talking to ___. Listen carefully!",
    options: ["us", "we", "our", "ours"],
    answer: "us",
    explanation: "Edatlardan ('to') sonra 'bize' anlamında 'us' nesne zamiri gelir.",
  },
  {
    id: "g5-obj-3",
    unitSlug: "neighbourhood-life",
    grammarTopic: "Object Pronouns",
    sentence: "I love these shoes! Can I try ___ on?",
    options: ["them", "they", "their", "theirs"],
    answer: "them",
    explanation: "Çoğul nesne yerine fiilden sonra 'them' kullanılır.",
  },
];

export function getGrammarQuestionsByUnit(
  unitSlug?: string | null
): GrammarBlankQuestion[] {
  if (!unitSlug || unitSlug === "all") return GRAMMAR_BLANK_BANK;
  return GRAMMAR_BLANK_BANK.filter((q) => q.unitSlug === unitSlug);
}

export function getGrammarTopicsForUnit(unitSlug?: string | null): string[] {
  const list = getGrammarQuestionsByUnit(unitSlug);
  return Array.from(new Set(list.map((q) => q.grammarTopic)));
}

/**
 * Parses teacher-pasted lines like:
 * `She ___ from Türkiye. | am, is, are, be | is | Tekil öznede is kullanılır.`
 */
export function parseGrammarBlankLines(
  raw: string,
  unitSlug: string,
  grammarTopic: string
): GrammarBlankQuestion[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: GrammarBlankQuestion[] = [];
  lines.forEach((line, idx) => {
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length < 3) return;
    const sentence = parts[0];
    if (!sentence.includes("___") && !sentence.includes("_")) return;
    const normalizedSentence = sentence.includes("___")
      ? sentence
      : sentence.replace(/_+/, "___");
    const options = parts[1]
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
    const answer = parts[2];
    if (options.length < 2 || !answer) return;
    if (!options.some((o) => o.toLowerCase() === answer.toLowerCase())) {
      options.unshift(answer);
    }
    out.push({
      id: `g_custom_${Date.now()}_${idx}`,
      unitSlug,
      grammarTopic: grammarTopic || "Özel Grammar",
      sentence: normalizedSentence,
      options: options.slice(0, 4),
      answer,
      explanation: parts[3] || "",
    });
  });
  return out;
}
