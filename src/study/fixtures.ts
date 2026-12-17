export type Language = "en" | "de";
export type Localized = Record<Language, string>;
export type Variant = "single" | "grouped";
export type Stage = "a" | "b";
export type Branch = "1" | "2";
export type Answers = Partial<Record<string, string>>;

export type Question = {
  id: string;
  title: Localized;
  options: readonly { id: string; label: Localized }[];
};

const words = (en: string, de: string): Localized => ({ en, de });
const choice = (id: string, en: string, de: string) => ({ id, label: words(en, de) });
const question = (id: string, en: string, de: string, options: Question["options"]): Question => ({
  id, title: words(en, de), options,
});

export const yesNo = [choice("yes", "Yes", "Ja"), choice("no", "No", "Nein")];

export const catalogueA = [
  question("a-trigger", "What was happening when the dizziness started?", "Was geschah, als der Schwindel einsetzte?", [
    choice("movement", "I was moving", "Ich war in Bewegung"),
    choice("rest", "I was sitting still", "Ich saß ruhig"),
  ]),
  question("a-onset", "When did you first notice it?", "Wann haben Sie es zum ersten Mal bemerkt?", [
    choice("today", "Today", "Heute"),
    choice("yesterday", "Yesterday", "Gestern"),
    choice("earlier", "Earlier this week", "Zu Beginn der Woche"),
  ]),
  question("a-repeat", "How often did it happen?", "Wie oft trat es auf?", [
    choice("once", "Once", "Einmal"),
    choice("several", "More than once", "Mehrmals"),
  ]),
  question("a-impact", "Did you pause what you were doing?", "Haben Sie Ihre Tätigkeit unterbrochen?", yesNo),
  question("a-company", "Was someone with you at the time?", "War zu diesem Zeitpunkt jemand bei Ihnen?", yesNo),
];

const durations = [
  choice("seconds", "A few seconds", "Einige Sekunden"),
  choice("minutes", "A few minutes", "Einige Minuten"),
  choice("longer", "Longer", "Länger"),
];

export const catalogueB: Record<Branch, readonly Question[]> = {
  "1": [
    question("b1-motion", "What movement were you making?", "Welche Bewegung haben Sie gemacht?", [
      choice("turning", "Turning my head", "Den Kopf drehen"),
      choice("standing", "Standing up", "Aufstehen"),
    ]),
    question("b1-duration", "How long did it last?", "Wie lange hielt es an?", durations),
    question("b1-return", "Did you return to your activity?", "Haben Sie Ihre Tätigkeit wieder aufgenommen?", yesNo),
    question("b1-location", "Where were you?", "Wo waren Sie?", [
      choice("home", "At home", "Zu Hause"),
      choice("away", "Away from home", "Unterwegs"),
    ]),
  ],
  "2": [
    question("b2-activity", "What were you doing while sitting?", "Was haben Sie im Sitzen gemacht?", [
      choice("reading", "Reading", "Gelesen"),
      choice("listening", "Listening to music", "Musik gehört"),
    ]),
    question("b2-duration", "How long did it last?", "Wie lange hielt es an?", durations),
    question("b2-return", "Did you return to your activity?", "Haben Sie Ihre Tätigkeit wieder aufgenommen?", yesNo),
    question("b2-location", "Where were you?", "Wo waren Sie?", [
      choice("home", "At home", "Zu Hause"),
      choice("away", "Away from home", "Unterwegs"),
    ]),
  ],
};

export const profiles = [
  {
    name: "Lena",
    branch: "1",
    story: words(
      "Yesterday, Lena was at home and turned her head. She felt dizzy for a few seconds. It happened once. She paused, then went back to what she was doing. She initially thinks she was alone.",
      "Gestern war Lena zu Hause und drehte den Kopf. Ihr war einige Sekunden schwindelig. Das passierte einmal. Sie unterbrach ihre Tätigkeit und setzte sie dann fort. Zuerst glaubt sie, dass sie allein war.",
    ),
    correction: words("Lena remembers that someone was with her. Update that answer.", "Lena erinnert sich, dass jemand bei ihr war. Ändern Sie diese Antwort."),
    expected: {
      "a-trigger": "movement", "a-onset": "yesterday", "a-repeat": "once", "a-impact": "yes", "a-company": "no",
      "b1-motion": "turning", "b1-duration": "seconds", "b1-return": "yes", "b1-location": "home",
    },
    correctedCompany: "yes",
  },
  {
    name: "Sam",
    branch: "2",
    story: words(
      "Today, Sam was away from home, sitting still and reading. Sam felt dizzy for a few minutes. It happened more than once. Sam kept reading. Sam initially thinks someone was there.",
      "Heute war Sam unterwegs, saß ruhig und las. Sam war einige Minuten schwindelig. Das passierte mehrmals. Sam las weiter. Zuerst glaubt Sam, dass jemand dabei war.",
    ),
    correction: words("Sam remembers that nobody was there. Update that answer.", "Sam erinnert sich, dass niemand dabei war. Ändern Sie diese Antwort."),
    expected: {
      "a-trigger": "rest", "a-onset": "today", "a-repeat": "several", "a-impact": "no", "a-company": "yes",
      "b2-activity": "reading", "b2-duration": "minutes", "b2-return": "yes", "b2-location": "away",
    },
    correctedCompany: "no",
  },
] as const;

export const terms = [
  {
    id: "intermittent",
    name: words("Intermittent", "Intermittierend"),
    definition: words("Happening from time to time, with breaks in between.", "Tritt zeitweise auf, mit Unterbrechungen dazwischen."),
    prompt: words("Which description fits this term?", "Welche Beschreibung passt zu diesem Begriff?"),
    options: [
      choice("continuous", "It happens without a break.", "Es tritt ohne Unterbrechung auf."),
      choice("breaks", "It stops and starts again.", "Es hört auf und beginnt wieder."),
      choice("once", "It only happens once.", "Es tritt nur einmal auf."),
    ],
    correct: "breaks",
  },
  {
    id: "bilateral",
    name: words("Bilateral", "Bilateral"),
    definition: words("Relating to both sides.", "Betrifft beide Seiten."),
    prompt: words("Which description fits this term?", "Welche Beschreibung passt zu diesem Begriff?"),
    options: [
      choice("both", "It affects both sides.", "Es betrifft beide Seiten."),
      choice("one", "It affects just one side.", "Es betrifft nur eine Seite."),
      choice("neither", "It affects neither side.", "Es betrifft keine der beiden Seiten."),
    ],
    correct: "both",
  },
] as const;
