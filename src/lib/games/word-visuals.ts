export interface WordVisualMeta {
  emoji: string;
  bg: string;
  border: string;
  label: string;
}

const EXACT_EMOJI_MAP: Array<[RegExp, WordVisualMeta]> = [
  // School & classroom
  [/\b(library|bookshop|bookstore)\b/i, { emoji: "📚", bg: "#FEF3C7", border: "#F59E0B", label: "Okul" }],
  [/\b(book|textbook|notebook|dictionary|novel|read|reading)\b/i, { emoji: "📖", bg: "#FEF3C7", border: "#F59E0B", label: "Okul" }],
  [/\b(pen|pencil|pencil\s?case|eraser|rubber|ruler|marker|scissors|sharpener|glue)\b/i, { emoji: "✏️", bg: "#FFF1EA", border: "#FF7139", label: "Okul" }],
  [/\b(science|lab|laboratory|experiment|chemistry|microscope)\b/i, { emoji: "🧪", bg: "#DCFCE7", border: "#22C55E", label: "Bilim" }],
  [/\b(math|maths|mathematics|number|count|calculate)\b/i, { emoji: "🔢", bg: "#E0E7FF", border: "#6366F1", label: "Ders" }],
  [/\b(art|paint|draw|drawing|brush|picture|colour|color)\b/i, { emoji: "🎨", bg: "#FCE7F3", border: "#EC4899", label: "Sanat" }],
  [/\b(music|song|sing|guitar|piano|drum|violin)\b/i, { emoji: "🎵", bg: "#F3E8FF", border: "#A855F7", label: "Müzik" }],
  [/\b(canteen|cafeteria|lunch|breakfast|dinner|meal|eat|food)\b/i, { emoji: "🍽️", bg: "#FFEDD5", border: "#F97316", label: "Yemek" }],
  [/\b(school|classroom|class|board|desk|student|teacher|homework|timetable|schedule|rule|rules|lesson|exam|test)\b/i, { emoji: "🏫", bg: "#FFF1EA", border: "#FF7139", label: "Okul" }],
  [/\b(raise\s?hand|hand|clap|wave)\b/i, { emoji: "✋", bg: "#FEF3C7", border: "#F59E0B", label: "Eylem" }],
  [/\b(borrow|lend|share|help|give)\b/i, { emoji: "🤝", bg: "#DCFCE7", border: "#16A34A", label: "Okul" }],

  // Animals
  [/\b(cat|kitten)\b/i, { emoji: "🐱", bg: "#FEF3C7", border: "#F59E0B", label: "Hayvan" }],
  [/\b(dog|puppy)\b/i, { emoji: "🐶", bg: "#FFEDD5", border: "#EA580C", label: "Hayvan" }],
  [/\b(bird|eagle|owl|parrot|duck|chicken|penguin)\b/i, { emoji: "🐦", bg: "#E0F2FE", border: "#0EA5E9", label: "Hayvan" }],
  [/\b(fish|shark|whale|dolphin)\b/i, { emoji: "🐟", bg: "#E0F2FE", border: "#0284C7", label: "Hayvan" }],
  [/\b(lion|tiger|bear|wolf|fox|monkey|elephant|giraffe|zebra|horse|cow|sheep|rabbit|turtle|frog|bee|butterfly|animal|pet)\b/i, { emoji: "🐾", bg: "#DCFCE7", border: "#16A34A", label: "Hayvan" }],

  // Food & drinks
  [/\b(apple|pear|peach|plum)\b/i, { emoji: "🍎", bg: "#FEE2E2", border: "#EF4444", label: "Yiyecek" }],
  [/\b(banana|lemon|orange|fruit|strawberry|grape|cherry|watermelon|melon)\b/i, { emoji: "🍊", bg: "#FFEDD5", border: "#F97316", label: "Meyve" }],
  [/\b(bread|bakery|bake|cake|cookie|croissant|muffin|sandwich|toast|flour)\b/i, { emoji: "🥐", bg: "#FEF3C7", border: "#D97706", label: "Yiyecek" }],
  [/\b(milk|water|juice|tea|coffee|drink|lemonade|soup)\b/i, { emoji: "🥤", bg: "#E0F2FE", border: "#0EA5E9", label: "İçecek" }],
  [/\b(pizza|burger|cheese|egg|rice|pasta|salad|potato|tomato|carrot|vegetable|meat|chicken|honey|butter|olive|sugar|salt)\b/i, { emoji: "🥗", bg: "#DCFCE7", border: "#22C55E", label: "Yiyecek" }],

  // Places & directions
  [/\b(pharmacy|hospital|clinic|doctor|nurse|medicine|pill|health|healthy|sick|ill|toothache|headache|fever|cough|cold|pain)\b/i, { emoji: "🏥", bg: "#FEE2E2", border: "#EF4444", label: "Sağlık" }],
  [/\b(bakery|market|supermarket|shop|store|mall|butcher|grocer)\b/i, { emoji: "🏪", bg: "#FFEDD5", border: "#F97316", label: "Yerler" }],
  [/\b(mosque|station|bus\s?stop|airport|museum|cinema|theatre|theater|park|playground|pool|bank|post\s?office|hotel|restaurant|cafe|street|road|city|town|village)\b/i, { emoji: "🗺️", bg: "#ECFCCB", border: "#65A30D", label: "Yerler" }],
  [/\b(turn\s?left|left)\b/i, { emoji: "⬅️", bg: "#F6F3EA", border: "#57534E", label: "Yön" }],
  [/\b(turn\s?right|right)\b/i, { emoji: "➡️", bg: "#F6F3EA", border: "#57534E", label: "Yön" }],
  [/\b(straight|go\s?straight|forward|ahead|opposite|between|next\s?to|behind|in\s?front|near|corner|across)\b/i, { emoji: "🧭", bg: "#FEF3C7", border: "#D97706", label: "Yön" }],

  // Home, chores & daily routine
  [/\b(brush\s?teeth|tooth|teeth|toothbrush|toothpaste)\b/i, { emoji: "🪥", bg: "#E0F2FE", border: "#0284C7", label: "Rutin" }],
  [/\b(wake\s?up|get\s?up|sleep|bed|bedroom|pillow|tidy|clean\s?room|nap)\b/i, { emoji: "🛏️", bg: "#F3E8FF", border: "#9333EA", label: "Ev" }],
  [/\b(get\s?dressed|clothes|shirt|t-shirt|jacket|coat|dress|skirt|trousers|jeans|shoes|boots|hat|cap|scarf|gloves|socks|wear)\b/i, { emoji: "👕", bg: "#FCE7F3", border: "#EC4899", label: "Giyim" }],
  [/\b(house|home|kitchen|bathroom|living\s?room|garden|balcony|sofa|table|chair|window|door|housework|chore|sweep|wash|cook|set\s?table|dishes)\b/i, { emoji: "🏠", bg: "#FEF3C7", border: "#D97706", label: "Ev" }],
  [/\b(shower|bath|soap|wash\s?face|comb)\b/i, { emoji: "🚿", bg: "#E0F2FE", border: "#0EA5E9", label: "Rutin" }],

  // People, family & personality
  [/\b(family|mother|mom|mum|father|dad|sister|brother|cousin|aunt|uncle|grandmother|grandfather|grandma|grandpa|parent|baby|friend|friendly|people)\b/i, { emoji: "👨‍👩‍👧‍👦", bg: "#FFF1EA", border: "#FF7139", label: "Aile" }],
  [/\b(architect|engineer|doctor|teacher|pilot|chef|cook|baker|farmer|driver|firefighter|police|dentist|vet|artist|singer|nurse|job|profession)\b/i, { emoji: "👷", bg: "#FEF3C7", border: "#CA8A04", label: "Meslek" }],
  [/\b(happy|smile|smiling|glad|excited|cheerful|kind|polite|helpful|funny|brave|smart|clever|curly|tall|short|young|old|blonde)\b/i, { emoji: "😊", bg: "#FEF9C3", border: "#EAB308", label: "Özellik" }],
  [/\b(sad|angry|tired|bored|scared|worried|cry|upset|rude|lazy|shy)\b/i, { emoji: "😐", bg: "#F1F5F9", border: "#64748B", label: "Duygu" }],

  // Time & calendar
  [/\b(clock|time|hour|minute|punctual|early|late|always|usually|often|sometimes|never|morning|afternoon|evening|night|today|tomorrow|yesterday|week|month|year|birthday|party|calendar)\b/i, { emoji: "⏰", bg: "#FFF1EA", border: "#FF7139", label: "Zaman" }],

  // Weather & nature
  [/\b(sun|sunny|summer|hot|warm|beach|sunshine)\b/i, { emoji: "☀️", bg: "#FEF9C3", border: "#EAB308", label: "Hava" }],
  [/\b(rain|rainy|umbrella|cloud|cloudy|storm|wind|windy|fog|foggy)\b/i, { emoji: "🌧️", bg: "#E0F2FE", border: "#0284C7", label: "Hava" }],
  [/\b(snow|snowy|winter|cold|ice|freezing|autumn|spring|tree|flower|leaf|forest|mountain|river|sea|lake|nature)\b/i, { emoji: "🌿", bg: "#DCFCE7", border: "#16A34A", label: "Doğa" }],

  // Sports, hobbies & transport
  [/\b(football|soccer|basketball|volleyball|tennis|swim|swimming|run|running|jump|sport|game|play|chess|puzzle|bike|bicycle|cycle|skate)\b/i, { emoji: "⚽", bg: "#ECFCCB", border: "#65A30D", label: "Spor" }],
  [/\b(bus|car|train|plane|airplane|boat|ship|taxi|subway|metro|travel|trip|ticket)\b/i, { emoji: "🚌", bg: "#FFEDD5", border: "#F97316", label: "Ulaşım" }],

  // Body
  [/\b(head|eye|eyes|ear|ears|nose|mouth|arm|arms|leg|legs|foot|feet|hand|hands|finger|hair|face|stomach|back|heart|body)\b/i, { emoji: "🧍", bg: "#FCE7F3", border: "#EC4899", label: "Vücut" }],
];

const CATEGORY_VISUAL_MAP: Array<[RegExp, WordVisualMeta]> = [
  [/\b(animal|animals|pet|pets|hayvan|hayvanlar)\b/i, { emoji: "🐾", bg: "#DCFCE7", border: "#16A34A", label: "Hayvan" }],
  [/\b(food|foods|drink|drinks|fruit|vegetable|yiyecek|yiyecekler|içecek|yemek|meyve)\b/i, { emoji: "🍎", bg: "#FFEDD5", border: "#F97316", label: "Yiyecek" }],
  [/\b(classroom|sınıf)\b/i, { emoji: "✏️", bg: "#FFF1EA", border: "#FF7139", label: "Sınıf" }],
  [/\b(school|okul)\b/i, { emoji: "🏫", bg: "#FEF3C7", border: "#F59E0B", label: "Okul" }],
  [/\b(family|aile)\b/i, { emoji: "👨‍👩‍👧‍👦", bg: "#FFF1EA", border: "#FF7139", label: "Aile" }],
  [/\b(personal|kişisel|routine|rutin|appearance|personality)\b/i, { emoji: "😊", bg: "#FEF9C3", border: "#EAB308", label: "Kişisel" }],
  [/\b(neighbourhood|neighborhood|city|places?|town|mahalle|şehir|yer|yerler|directions?|yön)\b/i, { emoji: "🗺️", bg: "#ECFCCB", border: "#65A30D", label: "Yerler" }],
  [/\b(weather|seasons?|hava|mevsim)\b/i, { emoji: "☀️", bg: "#E0F2FE", border: "#0EA5E9", label: "Hava" }],
  [/\b(hobb(?:y|ies)|sports?|games?|free\s?time|hobi|hobiler|spor)\b/i, { emoji: "⚽", bg: "#ECFCCB", border: "#65A30D", label: "Hobi" }],
  [/\b(health|illness|sağlık|hastalık)\b/i, { emoji: "🏥", bg: "#FEE2E2", border: "#EF4444", label: "Sağlık" }],
  [/\b(jobs?|professions?|meslek|meslekler)\b/i, { emoji: "👷", bg: "#FEF3C7", border: "#CA8A04", label: "Meslek" }],
  [/\b(clothes|clothing|giyim|kıyafet)\b/i, { emoji: "👕", bg: "#FCE7F3", border: "#EC4899", label: "Giyim" }],
  [/\b(time|clock|calendar|daily|zaman|günlük)\b/i, { emoji: "⏰", bg: "#FFF1EA", border: "#FF7139", label: "Zaman" }],
  [/\b(nature|doğa)\b/i, { emoji: "🌿", bg: "#DCFCE7", border: "#16A34A", label: "Doğa" }],
  [/\b(body|vücut)\b/i, { emoji: "🧍", bg: "#FCE7F3", border: "#EC4899", label: "Vücut" }],
  [/\b(transport|travel|ulaşım)\b/i, { emoji: "🚌", bg: "#FFEDD5", border: "#F97316", label: "Ulaşım" }],
  [/\b(house|home|chores?|ev|oda)\b/i, { emoji: "🏠", bg: "#FEF3C7", border: "#D97706", label: "Ev" }],
];

const FALLBACK_PALETTES: WordVisualMeta[] = [
  { emoji: "📘", bg: "#ECFCCB", border: "#65A30D", label: "Kelime" },
  { emoji: "💡", bg: "#FEF3C7", border: "#F59E0B", label: "Kelime" },
  { emoji: "🎯", bg: "#FFEDD5", border: "#F97316", label: "Kelime" },
  { emoji: "⭐", bg: "#FEF9C3", border: "#EAB308", label: "Kelime" },
  { emoji: "🧩", bg: "#DCFCE7", border: "#16A34A", label: "Kelime" },
  { emoji: "✨", bg: "#FFF1EA", border: "#FF7139", label: "Kelime" },
];

export function getWordVisual(
  english: string,
  turkish?: string | null,
  category?: string | null
): WordVisualMeta {
  const haystack = `${english ?? ""} ${turkish ?? ""}`.trim();
  for (const [pattern, meta] of EXACT_EMOJI_MAP) {
    if (pattern.test(haystack)) {
      return meta;
    }
  }

  if (category?.trim()) {
    const cat = category.trim();
    for (const [pattern, meta] of CATEGORY_VISUAL_MAP) {
      if (pattern.test(cat)) {
        return meta;
      }
    }
  }

  let hash = 0;
  const seed = (english || turkish || "word").toLowerCase();
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
}
