/* =========================================================================
   ALL EDITABLE CONTENT LIVES HERE.
   Change text, links or demo data in this file — no need to touch the HTML.
   Leave a link as "" to hide its button.
   ========================================================================= */

window.SITE = {
  name: "Jateen Yadav",
  firstName: "Jateen",
  email: "jateen.iitj@gmail.com",
  photo: "", // e.g. "assets/img/jateen.jpg" — empty shows a "JY" monogram
  resume: "assets/resume.pdf",

  links: {
    github: "https://github.com/jateen321",
    linkedin: "https://www.linkedin.com/in/jateeny/",
    leetcode: "https://leetcode.com/u/Jateen_IITJ",
  },

  about: [
    "I studied Computer Science at IIT Jodhpur, where I got hooked on the parts of software nobody sees: queues, retrieval, deploys.",
    "Since then I've built AI tools as an intern at Tecnod8.AI and a face-recognition attendance platform at IIT Jodhpur's CLARITY Lab.",
    "I like it when things are fast, tested, and can explain where their answers came from.",
  ],

  now: [
    "Looking for backend / AI engineering roles",
    // add more lines, e.g. "Learning: Rust", "Reading: Designing Data-Intensive Applications"
  ],

  projects: {
    arena: {
      github: "https://github.com/jateen321/c-load-balancer",
      live: "",
    },
    rag: {
      github: "https://github.com/jateen321/RAG",
      live: "https://gyaan-sarthi.duckdns.org/",
    },
    classcam: {
      github: "https://github.com/jateen321/ClassCam-Attendance-System",
      live: "https://13.207.88.21.sslip.io",
    },
  },

  /* ---------------------------------------------------------------------
     Toolbox constellation: which tools each project used.
     --------------------------------------------------------------------- */
  toolbox: {
    projects: [
      { id: "arena",    label: "Load Balancer", href: "#arena" },
      { id: "rag",      label: "Gyaan Sarthi",  href: "#rag" },
      { id: "classcam", label: "ClassCam",      href: "#classcam" },
      { id: "risk",     label: "Risk RAG",      href: "#risk" },
    ],
    tools: [
      ["C", ["arena"]], ["POSIX threads", ["arena"]], ["TCP sockets", ["arena"]],
      ["Linux", ["arena", "classcam", "rag"]], ["Make", ["arena"]], ["ApacheBench", ["arena"]],
      ["Python", ["rag", "classcam", "risk"]], ["FastAPI", ["rag", "risk"]], ["Flask", ["classcam"]],
      ["Gemini API", ["rag"]], ["ChromaDB", ["rag"]], ["Redis", ["rag"]], ["Firebase Auth", ["rag"]],
      ["GitHub Actions", ["rag"]], ["Google Cloud", ["rag"]], ["Docker", ["rag", "classcam"]],
      ["PostgreSQL", ["classcam"]], ["OpenCV", ["classcam"]], ["Nginx", ["classcam"]],
      ["Tailwind CSS", ["classcam"]], ["pytest", ["classcam"]],
      ["Qdrant", ["risk"]], ["BM25", ["risk"]], ["Reranking", ["rag", "risk"]],
      ["SQLite", ["risk"]], ["Ollama", ["risk"]], ["vLLM", ["risk"]],
    ],
  },

  /* ---------------------------------------------------------------------
     Ask the Pipeline — SAMPLE data. A tiny made-up library written for
     this page to show how Gyaan Sarthi's retrieval works step by step.
     --------------------------------------------------------------------- */
  ragDocs: {
    "bio-1":  { title: "Biology Primer · ch.3", text: "Photosynthesis is the process by which green plants make glucose from carbon dioxide and water, using energy from sunlight. Oxygen is released as a by-product." },
    "bio-1b": { title: "Biology Primer (2nd ed.) · ch.3", text: "Photosynthesis is the process by which green plants make glucose from carbon dioxide and water, using energy from sunlight. Oxygen is released as a by-product." },
    "bio-2":  { title: "Biology Primer · ch.3", text: "Chlorophyll, the green pigment in the chloroplasts of leaf cells, absorbs sunlight to power photosynthesis." },
    "bio-3":  { title: "Biology Primer · ch.5", text: "Roots absorb water and minerals from the soil, and the xylem carries them up to the leaves." },
    "bio-4":  { title: "Ecology Notes · ch.1", text: "Animals are heterotrophs: they cannot make their own food and depend on plants directly or indirectly." },
    "bio-5":  { title: "Kitchen Science · ch.2", text: "Cooking food breaks down fibres and makes many foods easier to digest." },

    "civ-1": { title: "नागरिक शास्त्र · अध्याय 2", text: "भारत का संविधान 26 जनवरी 1950 को लागू हुआ, और इसी दिन को गणतंत्र दिवस के रूप में मनाया जाता है।" },
    "civ-2": { title: "नागरिक शास्त्र · अध्याय 2", text: "संविधान सभा ने 26 नवंबर 1949 को संविधान को अपनाया।" },
    "civ-3": { title: "Indian Polity Notes · ch.1", text: "The Constitution of India came into force on 26 January 1950." },
    "civ-4": { title: "इतिहास · अध्याय 8", text: "भारत 15 अगस्त 1947 को स्वतंत्र हुआ।" },
    "civ-5": { title: "नागरिक शास्त्र · अध्याय 4", text: "भारत की संसद के दो सदन हैं: लोकसभा और राज्यसभा।" },

    "cs-1":  { title: "DSA Handbook · ch.4", text: "Binary search runs in O(log n) time on a sorted array of n elements." },
    "cs-1b": { title: "DSA Handbook (2nd ed.) · ch.4", text: "Binary search runs in O(log n) time on a sorted array of n elements." },
    "cs-2":  { title: "DSA Handbook · ch.4", text: "Each comparison discards half of the remaining search space, so about log₂ n comparisons are enough." },
    "cs-3":  { title: "DSA Handbook · ch.4", text: "Binary search needs sorted input: comparing with the middle element only tells you which half holds the target if the data is in order." },
    "cs-4":  { title: "DSA Handbook · ch.2", text: "Linear search checks every element one by one and takes O(n) time, but works on unsorted data." },
    "cs-5":  { title: "Lecture transcript · 03:12", text: "toh basically binary search mein hum har baar middle element dekhte hain aur aadha array chhod dete hain." },
  },

  ragQuestions: [
    {
      label: "English",
      q: "How do plants make their food?",
      rewrite: "photosynthesis in plants: inputs, outputs and where it happens",
      rewriteNote: "Rewritten into a precise search query",
      vector:  [["bio-1", 0.89], ["bio-1b", 0.89], ["bio-2", 0.81], ["bio-4", 0.62]],
      keyword: [["bio-5", 7.4], ["bio-1", 6.9], ["bio-4", 5.1], ["bio-3", 3.2]],
      rerank:  [["bio-1", 0.97], ["bio-2", 0.91], ["bio-3", 0.38]],
      answer: "Plants make their food through photosynthesis {bio-1}: chlorophyll in their leaves captures sunlight {bio-2}, and that energy turns carbon dioxide and water into glucose, releasing oxygen {bio-1}.",
    },
    {
      label: "हिन्दी",
      q: "संविधान कब लागू हुआ?",
      rewrite: "भारत का संविधान लागू होने की तिथि · Constitution of India came into force",
      rewriteNote: "Expanded in Hindi + English so English books match too",
      vector:  [["civ-1", 0.92], ["civ-3", 0.88], ["civ-2", 0.79], ["civ-4", 0.55]],
      keyword: [["civ-1", 8.1], ["civ-2", 6.3], ["civ-5", 2.9], ["civ-4", 2.2]],
      rerank:  [["civ-1", 0.98], ["civ-3", 0.93], ["civ-2", 0.85]],
      answer: "भारत का संविधान 26 जनवरी 1950 को लागू हुआ {civ-1}{civ-3}, जबकि संविधान सभा ने इसे 26 नवंबर 1949 को अपनाया था {civ-2}।",
    },
    {
      label: "Hinglish",
      q: "Binary search ki time complexity kya hai aur kyun?",
      rewrite: "binary search time complexity O(log n) and why (halving the search space)",
      rewriteNote: "Code-mixed question normalised for search",
      vector:  [["cs-1", 0.90], ["cs-1b", 0.90], ["cs-2", 0.86], ["cs-5", 0.80]],
      keyword: [["cs-1", 8.8], ["cs-4", 5.0], ["cs-2", 4.7], ["cs-3", 4.1]],
      rerank:  [["cs-1", 0.96], ["cs-2", 0.94], ["cs-5", 0.71]],
      answer: "Binary search ki time complexity O(log n) hai {cs-1}, kyunki har comparison ke baad search space aadha ho jaata hai {cs-2}{cs-5}.",
    },
    {
      label: "Follow-up ↩",
      q: "aur array sorted kyun hona chahiye?",
      context: "Asked right after the binary search question",
      rewrite: "why does binary search need a sorted array?",
      rewriteNote: "Used the conversation to work out what “array” refers to",
      vector:  [["cs-3", 0.91], ["cs-1", 0.74], ["cs-4", 0.52], ["cs-2", 0.50]],
      keyword: [["cs-3", 7.9], ["cs-4", 4.4], ["cs-1", 4.0], ["cs-1b", 4.0]],
      rerank:  [["cs-3", 0.97], ["cs-4", 0.66], ["cs-1", 0.61]],
      answer: "Kyunki binary search middle element se compare karke decide karta hai ki target kis half mein hai, aur ye sirf sorted data par sahi kaam karta hai {cs-3}. Unsorted data par linear search hi option hai, jo O(n) leta hai {cs-4}.",
    },
  ],

  /* ---------------------------------------------------------------------
     ClassCam — SAMPLE classroom. Cartoon students, made-up names.
     conf = face-match confidence. Threshold is 0.65.
     --------------------------------------------------------------------- */
  classcam: {
    course: "CS201 · Data Structures",
    threshold: 0.65,
    // seat: [row, col] in a 3 x 4 room
    seats: [
      { name: "Aarav",  seat: [0, 0], conf: 0.94, skin: "#c98b5e", hair: "#2b1d14", style: "short" },
      { name: "Riya",   seat: [0, 2], conf: 0.58, skin: "#e0a77a", hair: "#3a2416", style: "long", occluded: true },
      { name: "Kabir",  seat: [0, 3], conf: 0.91, skin: "#a86b45", hair: "#1c1410", style: "curly" },
      { name: "Meera",  seat: [1, 0], conf: 0.89, skin: "#d69a6c", hair: "#24170f", style: "bun" },
      { name: "Ishaan", seat: [1, 1], conf: 0.93, skin: "#b97a50", hair: "#120c08", style: "short" },
      { name: null,     seat: [1, 3], conf: 0.31, skin: "#e3b48c", hair: "#5a3a22", style: "cap" },
      { name: "Zoya",   seat: [2, 0], conf: 0.87, skin: "#c88a63", hair: "#1a110b", style: "long" },
      { name: "Dev",    seat: [2, 2], conf: 0.92, skin: "#9c6340", hair: "#0f0a07", style: "curly" },
      { name: "Ananya", seat: [2, 3], conf: 0.90, skin: "#e2a882", hair: "#2e1d12", style: "bun" },
    ],
    absent: ["Arjun", "Sara"],
    riya: { attended: 13, held: 16 }, // before today's class
  },

  /* ---------------------------------------------------------------------
     Risk demo — ILLUSTRATIVE example data, not real company data or
     a real safety standard. L = likelihood, S = severity (1–5).
     --------------------------------------------------------------------- */
  risk: [
    {
      step: "Lift a steel beam with a mobile crane",
      hazards: [
        { hazard: "Load falls during the lift", L: 4, S: 5, rL: 2, rS: 5,
          controls: ["Written lift plan by a competent person", "Exclusion zone under the load", "Check slings & shackles before use"],
          cite: "Sample std · Lifting 3.1", snippet: "Lifts shall follow a written lift plan. No person may stand beneath a suspended load." },
        { hazard: "Crane overturns on soft ground", L: 3, S: 5, rL: 1, rS: 5,
          controls: ["Ground-bearing check", "Outrigger mats", "Stop lifting above the wind limit"],
          cite: "Sample std · Lifting 2.4", snippet: "Ground conditions shall be assessed and outrigger loads spread using suitable mats." },
        { hazard: "Boom touches overhead power lines", L: 2, S: 5, rL: 1, rS: 5,
          controls: ["Survey for overhead lines", "Goal-post barriers", "Banksman guides every slew"],
          cite: "Sample std · Electrical 5.2", snippet: "Where plant may approach overhead lines, barriers and a trained signaller shall be provided." },
      ],
    },
    {
      step: "Work at height on a scaffold",
      hazards: [
        { hazard: "Worker falls from the platform", L: 4, S: 5, rL: 1, rS: 5,
          controls: ["Guardrails on open edges", "Harness clipped to anchor", "Scaffold tagged as inspected"],
          cite: "Sample std · Height 2.1", snippet: "Open edges of working platforms shall have guardrails and toe boards." },
        { hazard: "Tools or materials fall on people below", L: 3, S: 4, rL: 1, rS: 4,
          controls: ["Toe boards and brick guards", "Tool lanyards", "Exclusion zone below"],
          cite: "Sample std · Height 2.6", snippet: "Measures shall prevent materials falling, and areas below shall be kept clear." },
        { hazard: "Scaffold collapses", L: 2, S: 5, rL: 1, rS: 5,
          controls: ["Erected by competent scaffolders", "Weekly inspection", "Posted load limits"],
          cite: "Sample std · Height 4.3", snippet: "Scaffolds shall be inspected before first use and at intervals not exceeding seven days." },
      ],
    },
    {
      step: "Dig a 2 m deep trench",
      hazards: [
        { hazard: "Trench wall collapses", L: 4, S: 5, rL: 1, rS: 5,
          controls: ["Trench box or shoring", "Battered sides", "Daily inspection"],
          cite: "Sample std · Excavation 3.2", snippet: "Excavations deeper than 1.2 m shall be supported or battered back to a safe angle." },
        { hazard: "Striking buried services", L: 3, S: 5, rL: 1, rS: 5,
          controls: ["Check service drawings", "Scan with a cable locator", "Hand-dig near services"],
          cite: "Sample std · Excavation 1.4", snippet: "Underground services shall be located and marked before any excavation begins." },
        { hazard: "Someone falls into the trench", L: 3, S: 3, rL: 1, rS: 3,
          controls: ["Edge barriers", "Ladder access", "Lighting at night"],
          cite: "Sample std · Excavation 4.1", snippet: "Edges of excavations shall be protected by barriers where a person could fall in." },
      ],
    },
  ],
};
