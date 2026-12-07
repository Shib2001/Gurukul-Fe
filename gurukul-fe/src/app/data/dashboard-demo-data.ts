export const demoSubjectPerformance = [
  { subject: "Maths", accuracy: 82, note: "Strong with number patterns" },
  { subject: "Science", accuracy: 76, note: "Keep exploring big ideas" },
  { subject: "English", accuracy: 91, note: "Clear, confident writing" },
];

export const demoSubjectMarks = {
  maths: {
    weekly: [
      { label: "Mon", marks: 62 },
      { label: "Tue", marks: 70 },
      { label: "Wed", marks: 66 },
      { label: "Thu", marks: 78 },
      { label: "Fri", marks: 74 },
      { label: "Sat", marks: 85 },
      { label: "Sun", marks: 82 },
    ],
    monthly: [
      { label: "Jan", marks: 58 },
      { label: "Feb", marks: 64 },
      { label: "Mar", marks: 69 },
      { label: "Apr", marks: 75 },
      { label: "May", marks: 78 },
      { label: "Jun", marks: 82 },
    ],
  },
  science: {
    weekly: [
      { label: "Mon", marks: 65 },
      { label: "Tue", marks: 70 },
      { label: "Wed", marks: 72 },
      { label: "Thu", marks: 68 },
      { label: "Fri", marks: 80 },
      { label: "Sat", marks: 74 },
      { label: "Sun", marks: 76 },
    ],
    monthly: [
      { label: "Jan", marks: 55 },
      { label: "Feb", marks: 60 },
      { label: "Mar", marks: 66 },
      { label: "Apr", marks: 71 },
      { label: "May", marks: 73 },
      { label: "Jun", marks: 76 },
    ],
  },
  english: {
    weekly: [
      { label: "Mon", marks: 78 },
      { label: "Tue", marks: 82 },
      { label: "Wed", marks: 80 },
      { label: "Thu", marks: 86 },
      { label: "Fri", marks: 88 },
      { label: "Sat", marks: 84 },
      { label: "Sun", marks: 91 },
    ],
    monthly: [
      { label: "Jan", marks: 69 },
      { label: "Feb", marks: 74 },
      { label: "Mar", marks: 77 },
      { label: "Apr", marks: 80 },
      { label: "May", marks: 85 },
      { label: "Jun", marks: 91 },
    ],
  },
} as const;

export const demoLessons = [
  {
    id: "fractions",
    subject: "Maths",
    title: "Equivalent fractions",
    learned: "Monday",
    takeaway: "Equivalent fractions name the same amount, even when their numbers look different.",
    notes: [
      "Multiply or divide the numerator and denominator by the same non-zero number.",
      "Use a simple visual: if both parts of a fraction are scaled equally, its value stays the same.",
      "Check your answer by simplifying both fractions to their lowest terms.",
    ],
  },
  {
    id: "matter",
    subject: "Science",
    title: "States of matter",
    learned: "Wednesday",
    takeaway: "Heating or cooling changes how much energy particles have and how they move.",
    notes: [
      "Solids keep their shape because their particles stay close together.",
      "Liquids flow because their particles can move around each other.",
      "Gases spread out because their particles move freely in every direction.",
    ],
  },
  {
    id: "sentences",
    subject: "English",
    title: "Writing clear sentences",
    learned: "Friday",
    takeaway: "A clear sentence gives its reader one complete thought.",
    notes: [
      "Start with a subject so the reader knows who or what the sentence is about.",
      "Choose a strong verb that explains what is happening.",
      "Read the sentence aloud and remove any words that make the meaning less clear.",
    ],
  },
];

export const demoTeachers = [
  {
    id: "maths",
    subject: "Maths",
    name: "Guru Vyas",
    emoji: "🤓",
    image: "/Maths.png",
    greeting: "Let's turn tricky numbers into small, satisfying steps.",
    focus: "Patterns, numbers & problem-solving",
    style: "Patient, step-by-step explanations",
    fact: "Storybook lore: Guru Vyas is a teacher from the 1200s with a thousand number puzzles.",
    accent: "bg-[#f7e7a9]",
    mark: "∑",
  },
  {
    id: "science",
    subject: "Science",
    name: "Guru Chankya",
    emoji: "🧑‍🔬",
    image: "/Science.png",
    greeting: "Bring your questions. Every great discovery starts with one.",
    focus: "Living things, matter & motion",
    style: "Curiosity-led explanations",
    fact: "Guru Chankya turns everyday questions into tiny experiments and big discoveries.",
    accent: "bg-[#dce8dc]",
    mark: "✳",
  },
  {
    id: "english",
    subject: "English",
    name: "Guru Rhisva",
    emoji: "🧑‍🏫",
    image: "/English.png",
    greeting: "Let's find the right words and make your ideas shine.",
    focus: "Reading, vocabulary & writing",
    style: "Creative, encouraging guidance",
    fact: "Guru Rhisva collects favorite words like postcards from every story.",
    accent: "bg-[#f8d5cf]",
    mark: "Aa",
  },
] as const;

export const demoMcqQuestions = [
  {
    id: "maths-q1",
    subject: "Maths",
    prompt: "Which fraction is equivalent to 1/2?",
    options: ["2/3", "3/6", "4/6"],
    answer: 1,
  },
  {
    id: "science-q1",
    subject: "Science",
    prompt: "Which state of matter keeps its own shape?",
    options: ["Gas", "Liquid", "Solid"],
    answer: 2,
  },
  {
    id: "english-q1",
    subject: "English",
    prompt: "Which word is the verb in “The curious student reads”?",
    options: ["curious", "student", "reads"],
    answer: 2,
  },
] as const;
