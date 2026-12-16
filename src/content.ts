/* ════════════════════════════════════════════════════════════════════════
   ✏️  ALL THE WORDS AND PHOTOS LIVE HERE.

   The site is German by default, with an English switch at the top right.
   Every piece of text exists twice: once under `de`, once under `en`.
   If you change a line, change it in both.

   Photos:  files in  public/photos/ , referenced as 'photos/01.jpg'.
   Music:   optional. Drop an mp3 into  public/music/  (see `music` below).
   ════════════════════════════════════════════════════════════════════════ */

export type Lang = 'de' | 'en';

export interface NoteText {
  /** Small label above the note. */
  kind: string;
  /** The note itself. Keep it short enough to read on a phone. */
  text: string;
  /** Set this for a quotation: the author. Leave out for your own words. */
  by?: string;
}

export interface StarNote {
  /** Optional photo, e.g. 'photos/01.jpg'. */
  photo?: string;
  de: NoteText;
  en: NoteText;
}

/** Things that are the same in both languages. */
export const content = {
  her: { name: 'Purva' },

  /**
   * Optional time lock. Until this moment she sees a countdown instead of the
   * "open" button, so you can send the link early.
   * Example: '2027-03-14T00:00:00+01:00'   (leave '' for no lock)
   * To preview while it is locked, open the link with  ?key=<previewKey>
   */
  opensAt: '',
  previewKey: 'ankit',

  music: {
    /**
     * Optional: a song for the letter and the ending, e.g. 'music/our-song.mp3'
     * (put the file in public/music/). Leave '' to use the built-in ambient
     * music, which is generated in the browser.
     */
    letterTrack: '',
    letterTrackVolume: 0.7,
  },

  /* ── The 25 stars ──────────────────────────────────────────────────────
     One note per star, one star per year. Odd stars carry a photo and your
     own words; even stars carry a love quote. There must be exactly 25.   */
  stars: [
    {
      photo: 'photos/01.jpg',
      de: { kind: 'danke', text: 'Danke, dass es dich gibt. Mehr wollte ich eigentlich gar nicht sagen. Aber ich habe fünfundzwanzig Sterne Platz.' },
      en: { kind: 'thank you', text: 'Thank you for existing. That is really all I wanted to say. But I have twenty-five stars of room.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Die Liebe, die die Sonne bewegt und die anderen Sterne.', by: 'Dante Alighieri' },
      en: { kind: 'borrowed words', text: 'The love that moves the sun and the other stars.', by: 'Dante Alighieri' },
    },
    {
      photo: 'photos/02.jpg',
      de: { kind: 'ein Grund', text: 'Neben dir ist mein Lieblingsplatz auf der ganzen Welt.' },
      en: { kind: 'a reason', text: 'Next to you is my favourite place in the whole world.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Wie ich dich liebe? Lass mich zählen wie.', by: 'Elizabeth Barrett Browning' },
      en: { kind: 'borrowed words', text: 'How do I love thee? Let me count the ways.', by: 'Elizabeth Barrett Browning' },
    },
    {
      photo: 'photos/03.jpg',
      de: { kind: 'danke', text: 'Ich bin jeden Tag dankbar, dass ausgerechnet ich dich lieben darf.' },
      en: { kind: 'thank you', text: 'Every day I am grateful that I, of all people, get to love you.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Und doch, welch Glück, geliebt zu werden! Und lieben, Götter, welch ein Glück!', by: 'Johann Wolfgang von Goethe' },
      en: { kind: 'borrowed words', text: 'And yet, what joy it is to be loved! And to love, ye gods, what joy!', by: 'Johann Wolfgang von Goethe' },
    },
    {
      photo: 'photos/04.jpg',
      de: { kind: 'ein Grund', text: 'Dein Lachen ist mein Lieblingsgeräusch. Ich würde alles tun, um es noch einmal zu hören.' },
      en: { kind: 'a reason', text: 'Your laugh is my favourite sound. I would do anything to hear it one more time.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Wie soll ich meine Seele halten, dass sie nicht an deine rührt?', by: 'Rainer Maria Rilke' },
      en: { kind: 'borrowed words', text: 'How shall I hold my soul, that it may not touch yours?', by: 'Rainer Maria Rilke' },
    },
    {
      photo: 'photos/05.jpg',
      de: { kind: 'ein Grund', text: 'Mit dir fühlt sich jeder Ort wie Zuhause an.' },
      en: { kind: 'a reason', text: 'With you, every place feels like home.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Das höchste Glück des Lebens besteht in der Überzeugung, geliebt zu werden.', by: 'Victor Hugo' },
      en: { kind: 'borrowed words', text: 'The supreme happiness of life is the conviction that we are loved.', by: 'Victor Hugo' },
    },
    {
      photo: 'photos/06.jpg',
      de: { kind: 'danke', text: 'Du machst mich zu einem besseren Menschen, ohne es überhaupt zu versuchen. Danke dafür.' },
      en: { kind: 'thank you', text: 'You make me a better person without even trying. Thank you for that.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Zweifle an der Sonne Klarheit, zweifle an der Sterne Licht, zweifl’, ob lügen kann die Wahrheit, nur an meiner Liebe nicht.', by: 'William Shakespeare, Hamlet' },
      en: { kind: 'borrowed words', text: 'Doubt thou the stars are fire; doubt that the sun doth move; doubt truth to be a liar; but never doubt I love.', by: 'William Shakespeare, Hamlet' },
    },
    {
      photo: 'photos/07.jpg',
      de: { kind: 'ein Grund', text: 'Wenn ich dich ansehe, weiß ich genau, wie viel Glück ich habe.' },
      en: { kind: 'a reason', text: 'When I look at you, I know exactly how lucky I am.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Liebe besteht nicht darin, dass man einander ansieht, sondern dass man gemeinsam in die gleiche Richtung blickt.', by: 'Antoine de Saint-Exupéry' },
      en: { kind: 'borrowed words', text: 'Love does not consist in gazing at each other, but in looking outward together in the same direction.', by: 'Antoine de Saint-Exupéry' },
    },
    {
      photo: 'photos/08.jpg',
      de: { kind: 'danke', text: 'Danke, dass du an mich glaubst. Auch an den Tagen, an denen ich es selbst nicht tue.' },
      en: { kind: 'thank you', text: 'Thank you for believing in me. Even on the days I do not.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Glück ist Liebe, nichts anderes. Wer lieben kann, ist glücklich.', by: 'Hermann Hesse' },
      en: { kind: 'borrowed words', text: 'Happiness is love, nothing else. Whoever can love is happy.', by: 'Hermann Hesse' },
    },
    {
      photo: 'photos/09.jpg',
      de: { kind: 'ein Grund', text: 'Du bist das Schönste, was mir je passiert ist.' },
      en: { kind: 'a reason', text: 'You are the most beautiful thing that has ever happened to me.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Mir ist, als hätte ich dich in zahllosen Gestalten geliebt, zahllose Male, Leben um Leben, Zeitalter um Zeitalter, für immer.', by: 'Rabindranath Tagore' },
      en: { kind: 'borrowed words', text: 'I seem to have loved you in numberless forms, numberless times, in life after life, in age after age, forever.', by: 'Rabindranath Tagore' },
    },
    {
      photo: 'photos/10.jpg',
      de: { kind: 'danke', text: 'Danke für deine Wärme, deine Geduld und dein riesiges Herz. Ich weiß, was ich an dir habe.' },
      en: { kind: 'thank you', text: 'Thank you for your warmth, your patience and your enormous heart. I know what I have in you.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Du meine Seele, du mein Herz … du meine Welt, in der ich lebe.', by: 'Friedrich Rückert' },
      en: { kind: 'borrowed words', text: 'You my soul, you my heart … you my world, in which I live.', by: 'Friedrich Rückert' },
    },
    {
      photo: 'photos/11.jpg',
      de: { kind: 'ein Versprechen', text: 'Ich verspreche dir: Ich höre nie auf, dich zum Lachen zu bringen. Und ich halte deine Hand, an den guten Tagen und an den schweren.' },
      en: { kind: 'a promise', text: 'I promise: I will never stop making you laugh. And I will hold your hand, on the good days and the hard ones.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'Zum ersten Mal habe ich gefunden, was ich wahrhaft lieben kann. Ich habe dich gefunden.', by: 'Charlotte Brontë, Jane Eyre' },
      en: { kind: 'borrowed words', text: 'I have for the first time found what I can truly love. I have found you.', by: 'Charlotte Brontë, Jane Eyre' },
    },
    {
      photo: 'photos/12.jpg',
      de: { kind: 'ein Wunsch', text: 'Ich wünsche dir ein Jahr, das so schön ist wie du. Und ich wünsche mir, bei jedem Tag davon dabei zu sein.' },
      en: { kind: 'a wish', text: 'I wish you a year as beautiful as you are. And I wish to be there for every day of it.' },
    },
    {
      de: { kind: 'geliehene Worte', text: 'So grenzenlos ist meine Huld, die Liebe so tief ja wie das Meer. Je mehr ich gebe, je mehr auch hab ich: beides ist unendlich.', by: 'William Shakespeare, Romeo und Julia' },
      en: { kind: 'borrowed words', text: 'My bounty is as boundless as the sea, my love as deep; the more I give to thee, the more I have, for both are infinite.', by: 'William Shakespeare, Romeo and Juliet' },
    },
    {
      photo: 'photos/13.jpg',
      de: { kind: 'das Wichtigste', text: 'Ich liebe dich, Bubu. Heute, morgen und an jedem einzelnen Tag danach. Danke, dass du mein bist.' },
      en: { kind: 'the biggest one', text: 'I love you, Bubu. Today, tomorrow, and every single day after. Thank you for being mine.' },
    },
  ] as StarNote[],
};

const de = {
  /** Browser tab title. (The link preview text is in index.html.) */
  title: 'Für Purva ✦',
  /** Label on the language button: the language it switches TO. */
  switchTo: 'English',

  gate: {
    eyebrow: 'ein kleiner Himmel, nur für',
    hint: 'Ton an · Licht aus',
    button: 'öffnen',
    lockedTitle: 'Noch nicht, Bubu.',
    lockedText: 'Das hier öffnet sich an deinem Geburtstag.',
  },

  /** Shown one at a time on the dark screen before the first star appears. */
  intro: [
    'Hi, Bubu.',
    'Ich wollte dir etwas schenken, das man nicht einpacken kann.',
    'Aber es ist ein bisschen dunkel hier.',
    'Hilfst du mir, das Licht anzumachen?',
  ],

  sky: {
    firstHint: 'berühr das Licht',
    /** Captions that appear after she lights the Nth star. */
    milestones: {
      1: 'Eins.',
      2: 'Zwei. Weiter so, Bubs.',
      6: 'Hm. Das klang irgendwie bekannt.',
      12: 'Du hörst es auch, oder?',
      19: 'Ein Licht für jedes deiner Jahre.',
      24: 'Noch eins.',
    } as Record<number, string>,
  },

  reveal: {
    before: ['Fünfundzwanzig Lichter.', 'Fünfundzwanzig Töne.', 'Fünfundzwanzig Jahre du.'],
    after: [
      'Und du hast gerade dein eigenes Geburtstagslied gespielt.',
      '(Es hat genau fünfundzwanzig Töne. Ich habe nachgezählt.)',
      'Jetzt singt der Himmel es für dich zurück.',
    ],
    /**
     * The words the stardust forms, one line each. A line can be written as
     * ['text', size] to make it smaller or larger (1 = normal).
     */
    words: ['Alles Liebe', ['zum', 0.6], 'Geburtstag', ['Bubu', 1.35]] as WordLine[],
    tagline: 'Alles Gute zum 25., meine Purva.',
    button: 'da ist noch mehr ✦',
  },

  explore: {
    caption: 'Jeder Stern hält etwas für dich bereit.',
    hint: 'berühr einen',
    button: 'und jetzt: wünsch dir was →',
    next: 'nächster Stern →',
    done: 'schließen',
  },

  cake: {
    lead: 'Okay. Jetzt kommt der wichtige Teil.',
    falling: 'Fünfundzwanzig Kerzen.',
    lit: 'Das ist quasi ein Lagerfeuer, Bubs.',
    wish: 'Augen zu. Wünsch dir was.',
    askTitle: 'Und dann: auspusten. In echt.',
    askMic: 'ich puste 🎤',
    askFingers: 'lieber mit den Fingern',
    askNote: 'Das Mikro hört nur auf deinen Atem. Nichts wird aufgenommen oder gesendet.',
    blow: 'Jetzt pusten, Bubu. Direkt aufs Handy.',
    swipe: 'Wisch über die Flammen, Bubu.',
    micFailed: 'Kein Mikro, kein Problem. Wisch einfach über die Flammen.',
    /** {n} becomes the number of candles still burning. */
    almost: 'Fast! Noch {n}. Nochmal!',
    fingerHint: 'oder wisch mit dem Finger drüber',
    done: 'Wunsch abgeschickt.',
    promise: '(Ich tue alles dafür, dass er in Erfüllung geht.)',
  },

  letter: {
    lead: 'Eine Sache noch. Die ist nur von mir.',
    hint: 'zum Öffnen tippen',
    greeting: 'Mein Bubu,',
    /** One string per paragraph. Keep the same number of paragraphs in both languages. */
    paragraphs: [
      'heute wirst du fünfundzwanzig, und ich habe lange überlegt, was ich dir schenken kann, das größer ist als ein Paket. Am Ende war die Antwort ganz einfach: Ich wollte dir zeigen, wie mein Himmel aussieht, seit es dich darin gibt.',
      'Ich bin so dankbar für dich. Für deine Wärme, für dein Lachen, für deine Geduld, und für die Art, wie du aus einem ganz normalen Tag etwas machst, an das ich mich erinnern möchte. Du bist mein Zuhause, mein Lieblingsmensch und mein größtes Glück.',
      'Ich weiß nicht, womit ich dich verdient habe. Aber ich verspreche dir, dass ich es jeden Tag aufs Neue versuchen werde: dir zuzuhören, dich zum Lachen zu bringen und deine Hand zu halten, an den guten Tagen und an den schweren.',
      'Ich wünsche dir ein Jahr voller Licht. Und ich wünsche mir, bei jedem einzelnen Tag davon neben dir zu stehen.',
      'Alles Liebe zum Geburtstag, meine Purva. Ich liebe dich.',
    ],
    signoff: 'Für immer dein',
    signature: 'Ankit',
    close: 'Brief zufalten',
  },

  final: {
    title: 'Alles Liebe zum 25. Geburtstag, Bubu.',
    /**
     * "Purva" comes from the Sanskrit word for "east" (the side of the sky
     * where the sun rises), which is why the night ends in a sunrise.
     * Reword it, or set it to '' to hide it.
     */
    nameNote: 'Purva bedeutet Osten: die Seite des Himmels, von der das Licht kommt. Passt.',
    keep: 'behalt deinen Himmel ✦',
    again: 'nochmal ansehen ↺',
  },

  /** The keepsake image she can save or share at the end. */
  poster: {
    title: 'Purvas Himmel',
    subtitle: '25 Sterne · 25 Töne · 25 Jahre',
    footer: 'für Bubu, von Ankit',
    filename: 'purvas-himmel.png',
  },
};

const en: typeof de = {
  title: 'For Purva ✦',
  switchTo: 'Deutsch',

  gate: {
    eyebrow: 'a small sky, made for',
    hint: 'sound on · lights low',
    button: 'open',
    lockedTitle: 'Not yet, Bubu.',
    lockedText: 'This opens on your birthday.',
  },

  intro: [
    'Hi, Bubu.',
    'I wanted to give you something that can’t be wrapped.',
    'But it’s a little dark in here.',
    'Help me turn the lights on?',
  ],

  sky: {
    firstHint: 'touch the light',
    milestones: {
      1: 'One.',
      2: 'Two. Keep going, Bubs.',
      6: 'Hm. That sounded familiar.',
      12: 'You hear it, don’t you?',
      19: 'One light for every year of you.',
      24: 'Last one.',
    },
  },

  reveal: {
    before: ['Twenty-five lights.', 'Twenty-five notes.', 'Twenty-five years of you.'],
    after: [
      'And you just played your own birthday song.',
      '(It has exactly twenty-five notes. I counted.)',
      'Now let the sky sing it back to you.',
    ],
    words: ['Happy', 'Birthday', ['Bubu', 1.35]],
    tagline: 'Happy 25th, my Purva.',
    button: 'there’s more ✦',
  },

  explore: {
    caption: 'Every star is holding something for you.',
    hint: 'touch one',
    button: 'now, make a wish →',
    next: 'next star →',
    done: 'close',
  },

  cake: {
    lead: 'Okay. Now the important part.',
    falling: 'Twenty-five candles.',
    lit: 'That’s basically a bonfire, Bubs.',
    wish: 'Close your eyes. Make a wish.',
    askTitle: 'Then blow them out. For real.',
    askMic: 'let me blow 🎤',
    askFingers: 'I’ll use my fingers',
    askNote: 'The mic only listens for your breath. Nothing is recorded or sent anywhere.',
    blow: 'Now blow, Bubu. Right at your phone.',
    swipe: 'Swipe across the flames, Bubu.',
    micFailed: 'No mic, no problem. Swipe across the flames.',
    almost: 'Almost! {n} left. Again!',
    fingerHint: 'or swipe across them with a finger',
    done: 'Wish sent.',
    promise: '(I’ll do everything I can to make it come true.)',
  },

  letter: {
    lead: 'One more thing. This part is just from me.',
    hint: 'tap to open',
    greeting: 'My Bubu,',
    paragraphs: [
      'today you turn twenty-five, and I thought for a long time about what I could give you that is bigger than a parcel. In the end the answer was simple: I wanted to show you what my sky looks like since you have been in it.',
      'I am so grateful for you. For your warmth, for your laugh, for your patience, and for the way you turn a completely ordinary day into something I want to remember. You are my home, my favourite person, and my greatest happiness.',
      'I don’t know what I did to deserve you. But I promise to try again every single day: to listen to you, to make you laugh, and to hold your hand, on the good days and the hard ones.',
      'I wish you a year full of light. And I wish to be standing next to you for every single day of it.',
      'Happy birthday, my Purva. I love you.',
    ],
    signoff: 'Forever yours,',
    signature: 'Ankit',
    close: 'fold the letter',
  },

  final: {
    title: 'Happy 25th Birthday, Bubu.',
    nameNote: 'Purva means east: the side of the sky the light comes from. That checks out.',
    keep: 'keep your sky ✦',
    again: 'watch again ↺',
  },

  poster: {
    title: 'Purva’s Sky',
    subtitle: '25 stars · 25 notes · 25 years',
    footer: 'for Bubu, from Ankit',
    filename: 'purvas-sky.png',
  },
};

/** A line of the stardust words: plain text, or [text, relative size]. */
export type WordLine = string | [string, number];

// ── language switching ─────────────────────────────────────────────────────

const strings = { de, en };
const STORE_KEY = 'sky-lang';
const listeners = new Set<() => void>();

function initialLang(): Lang {
  const asked = new URLSearchParams(location.search).get('lang');
  if (asked === 'de' || asked === 'en') return asked;
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved === 'de' || saved === 'en') return saved;
  } catch {
    /* storage blocked */
  }
  return 'de'; // German unless she chooses otherwise
}

let lang: Lang = initialLang();
document.documentElement.lang = lang;

export const getLang = (): Lang => lang;

/** The text for the current language. Always call this at the moment you show something. */
export const t = () => strings[lang];

export function setLang(next: Lang): void {
  if (next === lang) return;
  lang = next;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(STORE_KEY, lang);
  } catch {
    /* storage blocked */
  }
  listeners.forEach((fn) => fn());
}

/** Runs `fn` whenever the language changes. Returns a function that stops it. */
export function onLang(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
