(() => {
  // web/ts/dom.ts
  function closestElement(target, selector) {
    return target instanceof Element ? target.closest(selector) : null;
  }

  // web/ts/activity_tools.ts
  var el = (id) => document.getElementById(id);
  var button = (id) => el(id);
  var field = (id) => el(id);
  // internal/prompts/words.json
  var words_default = {
    Quiet: {
      object: [
        "garden",
        "orchard",
        "porcelain",
        "thimble",
        "linen",
        "moth",
        "kettle",
        "moss",
        "pencil",
        "library",
        "bench",
        "pebble",
        "fern",
        "bowl",
        "needle",
        "mirror",
        "reed",
        "spoon",
        "dust",
        "attic",
        "envelope",
        "cove",
        "curtain",
        "tea",
        "clock",
        "hinge",
        "candle",
        "well",
        "saucer",
        "bay",
        "clay",
        "brook",
        "book",
        "willow",
      ],
      action: [
        "fold",
        "listen",
        "measure",
        "wait",
        "sift",
        "gather",
        "settle",
        "drift",
        "kneel",
        "smooth",
        "trace",
        "balance",
        "skim",
        "pause",
        "rinse",
        "count",
        "mend",
        "breathe",
        "observe",
      ],
      quality: [
        "distant",
        "still",
        "shallow",
        "ordinary",
        "narrow",
        "pale",
        "patient",
        "hollow",
        "even",
        "silver",
        "soft",
        "gradual",
        "bare",
        "damp",
        "cool",
        "minute",
        "muted",
      ],
      idea: [
        "rest",
        "distance",
        "patience",
        "permission",
        "habit",
        "solitude",
        "attention",
        "privacy",
        "relief",
        "order",
        "absence",
        "pace",
      ],
      "time/place": [
        "noon",
        "indoors",
        "Sunday",
        "beneath",
        "slowly",
        "autumn",
        "dusk",
        "nearby",
        "later",
        "between",
      ],
    },
    Tender: {
      object: [
        "wrist",
        "peach",
        "mitten",
        "cradle",
        "shoulder",
        "blanket",
        "loaf",
        "pillow",
        "pocket",
        "braid",
        "nest",
        "honey",
        "bicycle",
        "scarf",
        "button",
        "thermos",
        "soup",
        "palm",
        "cheek",
        "apron",
        "comb",
        "mango",
        "quilt",
        "milk",
        "thumb",
        "ribbon",
        "photograph",
        "ring",
        "toast",
        "shawl",
        "kitten",
        "sandal",
      ],
      action: [
        "remember",
        "shelter",
        "forgive",
        "hold",
        "tuck",
        "carry",
        "return",
        "feed",
        "warm",
        "wash",
        "share",
        "teach",
        "reach",
        "lean",
        "trust",
        "embrace",
      ],
      quality: [
        "borrowed",
        "familiar",
        "worn",
        "sleepy",
        "ripe",
        "gentle",
        "open",
        "tiny",
        "delicate",
        "willing",
        "close",
        "sweet",
        "clumsy",
        "generous",
        "kind",
      ],
      idea: [
        "care",
        "mercy",
        "home",
        "promise",
        "company",
        "affection",
        "longing",
        "generosity",
        "welcome",
        "kinship",
        "devotion",
        "gratitude",
      ],
      "time/place": [
        "Saturday",
        "beside",
        "together",
        "early",
        "again",
        "across",
        "spring",
        "here",
        "before",
        "once",
      ],
    },
    Bright: {
      object: [
        "copper",
        "kite",
        "bell",
        "trumpet",
        "sunflower",
        "pool",
        "lemon",
        "ladder",
        "fountain",
        "balcony",
        "orange",
        "wave",
        "sail",
        "scooter",
        "confetti",
        "plum",
        "parrot",
        "waterfall",
        "ferry",
        "butter",
        "horizon",
        "marigold",
        "window",
        "sunlight",
        "prism",
        "pepper",
        "torch",
        "tiger",
        "canary",
        "medal",
      ],
      action: [
        "dance",
        "tumble",
        "bloom",
        "burst",
        "lift",
        "race",
        "sparkle",
        "climb",
        "leap",
        "invent",
        "stretch",
        "swim",
        "scatter",
        "pour",
        "rise",
        "hurry",
        "celebrate",
        "glow",
      ],
      quality: [
        "bright",
        "yellow",
        "crisp",
        "wild",
        "golden",
        "awake",
        "clear",
        "electric",
        "fresh",
        "curious",
        "brilliant",
        "vivid",
        "bold",
        "green",
        "endless",
        "sunlit",
      ],
      idea: [
        "courage",
        "luck",
        "joy",
        "discovery",
        "freedom",
        "chance",
        "pride",
        "surprise",
        "wonder",
        "momentum",
        "delight",
        "beginnings",
        "hope",
      ],
      "time/place": [
        "morning",
        "today",
        "overhead",
        "June",
        "eastward",
        "tomorrow",
        "outside",
        "beyond",
        "already",
        "summer",
      ],
    },
    Playful: {
      object: [
        "pigeon",
        "umbrella",
        "sock",
        "banana",
        "crown",
        "mustard",
        "pickle",
        "bathtub",
        "balloon",
        "moustache",
        "biscuit",
        "boot",
        "watermelon",
        "dinosaur",
        "wig",
        "clown",
        "marble",
        "penguin",
        "noodle",
        "circus",
        "teapot",
        "chalk",
        "goose",
        "sauerkraut",
        "badge",
        "sockpuppet",
        "jellybean",
        "trampoline",
      ],
      action: [
        "juggle",
        "giggle",
        "swap",
        "wobble",
        "misplace",
        "bounce",
        "hiccup",
        "whistle",
        "wink",
        "tickle",
        "smuggle",
        "twirl",
        "sneeze",
        "chase",
        "bargain",
        "pretend",
        "prank",
        "skip",
      ],
      quality: [
        "reckless",
        "upside-down",
        "ridiculous",
        "crooked",
        "impatient",
        "enormous",
        "purple",
        "polka-dotted",
        "accidental",
        "sticky",
        "fizzy",
        "silly",
        "stubborn",
        "merry",
        "lopsided",
        "cheerful",
      ],
      idea: [
        "mischief",
        "nonsense",
        "confusion",
        "gossip",
        "applause",
        "coincidence",
        "chaos",
        "vanity",
        "laughter",
        "trouble",
        "appetite",
        "curiosity",
      ],
      "time/place": [
        "Tuesday",
        "sideways",
        "twice",
        "suddenly",
        "everywhere",
        "lunchtime",
        "backwards",
        "midnight",
        "almost",
        "meanwhile",
      ],
    },
    Strange: {
      object: [
        "velvet",
        "cathedral",
        "compass",
        "antler",
        "staircase",
        "elevator",
        "planet",
        "feather",
        "tunnel",
        "ink",
        "mask",
        "jellyfish",
        "pendulum",
        "comet",
        "machine",
        "echo",
        "map",
        "radio",
        "glacier",
        "tooth",
        "doorway",
        "aquarium",
        "key",
        "magnet",
        "shadow",
        "asteroid",
        "labyrinth",
        "fossil",
        "telescope",
        "wax",
      ],
      action: [
        "unravel",
        "translate",
        "float",
        "multiply",
        "whisper",
        "vanish",
        "trade",
        "borrow",
        "orbit",
        "tilt",
        "divide",
        "sprout",
        "reverse",
        "haunt",
        "become",
        "hatch",
        "flicker",
        "bend",
      ],
      quality: [
        "impossible",
        "transparent",
        "invisible",
        "weightless",
        "blue",
        "underwater",
        "mechanical",
        "liquid",
        "nameless",
        "double",
        "infinite",
        "luminous",
        "silvered",
        "spectral",
      ],
      idea: [
        "identity",
        "eternity",
        "gravity",
        "invention",
        "prophecy",
        "language",
        "ritual",
        "transformation",
        "mystery",
        "paradox",
        "disbelief",
        "resemblance",
      ],
      "time/place": [
        "Thursday",
        "elsewhere",
        "underneath",
        "never",
        "halfway",
        "winter",
        "yesterday",
        "nowhere",
        "inside",
      ],
    },
    Uneasy: {
      object: [
        "thunder",
        "siren",
        "wire",
        "corridor",
        "splinter",
        "glass",
        "password",
        "nail",
        "hornet",
        "engine",
        "glove",
        "basement",
        "ticket",
        "fence",
        "camera",
        "lock",
        "match",
        "receipt",
        "border",
        "debt",
        "hallway",
        "hammer",
        "latch",
        "gravel",
        "socket",
        "alley",
        "shard",
        "scaffold",
        "helmet",
      ],
      action: [
        "hesitate",
        "tremble",
        "interrupt",
        "refuse",
        "hide",
        "tighten",
        "follow",
        "argue",
        "spill",
        "freeze",
        "erase",
        "flinch",
        "warn",
        "repeat",
        "watch",
        "demand",
        "suspect",
        "retreat",
      ],
      quality: [
        "unsteady",
        "sharp",
        "bitter",
        "uncertain",
        "restless",
        "silent",
        "sudden",
        "rough",
        "fragile",
        "late",
        "missing",
        "uneven",
        "tense",
        "nervous",
        "brittle",
      ],
      idea: [
        "suspicion",
        "doubt",
        "guilt",
        "pressure",
        "alarm",
        "interruption",
        "judgement",
        "secrecy",
        "risk",
        "danger",
        "obligation",
        "fear",
      ],
      "time/place": [
        "Wednesday",
        "shortly",
        "afterwards",
        "downstairs",
        "tonight",
        "immediately",
        "behind",
        "northward",
        "soon",
      ],
    },
    Melancholic: {
      object: [
        "rust",
        "salt",
        "cinema",
        "coat",
        "station",
        "pier",
        "postcard",
        "ash",
        "snow",
        "calendar",
        "rain",
        "piano",
        "gate",
        "harbour",
        "shell",
        "lighthouse",
        "wallet",
        "street",
        "soil",
        "chair",
        "uniform",
        "tin",
        "violin",
        "handkerchief",
        "suitcase",
        "monument",
        "ferryboat",
        "lamp",
        "pierrot",
        "barrel",
      ],
      action: [
        "inherit",
        "leave",
        "forget",
        "empty",
        "fade",
        "lose",
        "sink",
        "outgrow",
        "pack",
        "dissolve",
        "regret",
        "depart",
        "miss",
        "surrender",
        "weep",
        "mourn",
      ],
      quality: [
        "far",
        "last",
        "weathered",
        "grey",
        "old",
        "faded",
        "tired",
        "vacant",
        "unsent",
        "alone",
        "unfinished",
        "broken",
        "lonely",
      ],
      idea: [
        "memory",
        "homesickness",
        "farewell",
        "loss",
        "waiting",
        "nostalgia",
        "grief",
        "silence",
        "change",
        "sorrow",
        "tenderness",
      ],
      "time/place": [
        "Monday",
        "December",
        "then",
        "October",
        "away",
        "upstairs",
        "night",
      ],
    },
  };
  // internal/prompts/fragments.json
  var fragments_default = {
    Quiet: {
      image: [
        "steam on a mirror",
        "a sleeper’s breathing",
        "the click of knitting needles",
        "the underside of a leaf",
        "a cup left to cool",
        "water settling in a glass",
        "an empty reading room",
        "the weight of a coin",
        "a folded map",
        "one light upstairs",
      ],
      setting: [
        "before the bakery opens",
        "a train between stations",
        "after the last customer",
        "the middle of a long walk",
        "a Sunday without plans",
        "a path through tall grass",
        "a lull in the traffic",
        "a window facing north",
        "the hour of watering plants",
        "low tide",
      ],
      situation: [
        "someone sharpening a pencil",
        "a deliberate pause",
        "two strangers reading",
        "the habit of listening",
        "a shared bench",
        "a nearly finished puzzle",
        "a small repair",
        "a question kept for later",
        "an unhurried decision",
        "the sound of pages turning",
      ],
      detail: [
        "a sparrow in the eaves",
        "a pebble underfoot",
        "a coat drying slowly",
        "a margin left wide",
        "the hum of a freezer",
      ],
    },
    Tender: {
      image: [
        "a cup with two handles",
        "a missing button",
        "familiar handwriting",
        "half a ripe pear",
        "a borrowed bicycle",
        "the softer side of a blanket",
        "a lunch wrapped in paper",
        "a warm patch on the bed",
        "the smell of cardamom",
        "a mitten on a string",
      ],
      setting: [
        "in the back of a taxi",
        "the night before school",
        "at the kitchen sink",
        "a crowded family table",
        "the first day back",
        "a walk home together",
        "a doorway in winter",
        "the end of a visit",
        "an extra place at dinner",
        "before the baby wakes",
      ],
      situation: [
        "an apology practised aloud",
        "a hand held out",
        "a name said correctly",
        "someone saving a seat",
        "the privilege of teasing",
        "an inherited gesture",
        "a child explaining rain",
        "learning a new alphabet",
        "a recipe passed by phone",
        "a small act of courage",
      ],
      detail: [
        "an old joke between friends",
        "a father learning to sew",
        "careful footsteps",
        "two spoons in one bowl",
        "a song without words",
      ],
    },
    Bright: {
      image: [
        "sun on a steel roof",
        "the smell of oranges",
        "a kite above the flats",
        "a wet dog shaking",
        "a clean white wall",
        "the sharp edge of a lime",
        "a bucket full of cherries",
        "a new pair of shoes",
        "a yellow front door",
        "a burst of brass",
      ],
      setting: [
        "an open-air swimming pool",
        "halfway up a hill",
        "the first warm evening",
        "a roof above the festival",
        "the day after exams",
        "the last mile downhill",
        "a street full of flags",
        "the hour the ferry arrives",
        "after a summer shower",
        "the first train out",
      ],
      situation: [
        "an unexpected invitation",
        "an answer shouted back",
        "good news travelling fast",
        "a sudden appetite",
        "a child on stilts",
        "a song everyone knows",
        "a stranger joining in",
        "permission to begin",
        "a band tuning up",
        "a race to the water",
      ],
      detail: [
        "a lucky guess",
        "a window flung open",
        "fresh paint on a boat",
        "a dance in a work uniform",
        "a key of your own",
      ],
    },
    Playful: {
      image: [
        "a pudding with a passport",
        "an enormous teaspoon",
        "two left boots",
        "a solemn duck",
        "a hat full of peas",
        "an ambitious houseplant",
        "a squeaky throne",
        "a handwritten trophy",
        "a suitcase of socks",
        "an edible compass",
      ],
      setting: [
        "five minutes before dinner",
        "a wedding on roller skates",
        "an underground picnic",
        "a parade of one",
        "the wrong birthday party",
        "a museum of bad ideas",
        "a race in slow motion",
        "an unscheduled holiday",
        "the queue for a miracle",
        "a very small revolution",
      ],
      situation: [
        "an argument about jam",
        "a bargain with a goat",
        "a promise made in jest",
        "a professional daydreamer",
        "a badly timed hiccup",
        "a conspiracy of aunts",
        "a reluctant magician",
        "a mayor in disguise",
        "a joke told backwards",
        "a lesson in whistling",
      ],
      detail: [
        "a wildly inaccurate portrait",
        "a ridiculous inheritance",
        "a competition for snails",
        "a villain on holiday",
        "a very polite ghost",
      ],
    },
    Strange: {
      image: [
        "a staircase made of salt",
        "a key that grows teeth",
        "a moth the size of a coat",
        "a glass orchard",
        "a borrowed shadow",
        "an inside-out glove",
        "a telephone full of sand",
        "a clock with roots",
        "the taste of blue",
        "a box of unfinished names",
      ],
      setting: [
        "an island under the stairs",
        "the thirteenth floor",
        "a town without corners",
        "a train travelling backwards",
        "the shore of a second sea",
        "a winter lasting one hour",
        "a sky below the pavement",
        "a room inside a word",
        "the far side of sleep",
        "a library beneath a lake",
      ],
      situation: [
        "a letter from next year",
        "a dream shared by strangers",
        "a voice without a mouth",
        "a conversation with gravity",
        "a visitor made of weather",
        "an echo arriving early",
        "a missing reflection",
        "a secret taught to birds",
        "a name changing shape",
        "a door remembering touch",
      ],
      detail: [
        "an extra season",
        "a map of a sound",
        "the smell of lightning",
        "a tide of feathers",
        "a shadow facing east",
      ],
    },
    Uneasy: {
      image: [
        "wet footprints",
        "a snapped thread",
        "a receipt for two",
        "a camera pointed inward",
        "a humming wire",
        "a stain that spreads",
        "a chair against a door",
        "a glove on the stairs",
        "an unmarked van",
        "a loose floorboard",
      ],
      setting: [
        "the last bus of the night",
        "an unfamiliar shortcut",
        "a corridor without windows",
        "a checkpoint at dawn",
        "an unplanned stop",
        "the edge of a quarry",
        "outside a locked office",
        "a minute before the verdict",
        "a basement during rain",
        "a lift between floors",
      ],
      situation: [
        "someone humming upstairs",
        "a name crossed out",
        "an unanswered knock",
        "an order given twice",
        "a stranger with a spare key",
        "a rehearsed explanation",
        "an accidental witness",
        "a question about loyalty",
        "a smile held too long",
        "an impatient silence",
      ],
      detail: [
        "a delayed warning",
        "the smell of hot metal",
        "a familiar wrong number",
        "a promise under pressure",
        "a sudden change of plans",
      ],
    },
    Melancholic: {
      image: [
        "an unopened invitation",
        "a rusted swing",
        "a suitcase still packed",
        "a coat with empty pockets",
        "a book with a dedication",
        "a ring of pale skin",
        "a washed-out photograph",
        "a ticket for yesterday",
        "the last of the tea",
        "a cracked violin case",
      ],
      setting: [
        "the last day of summer",
        "a station after departure",
        "a cinema closing down",
        "the empty side of a street",
        "the week after a move",
        "a garden gone to seed",
        "an old address",
        "a harbour in December",
        "after the guests have gone",
        "the final night shift",
      ],
      situation: [
        "an accent almost forgotten",
        "a tune missing its ending",
        "a farewell by mistake",
        "a birthday marked alone",
        "a debt of gratitude",
        "a friendship kept on paper",
        "a custom falling away",
        "a conversation cut short",
        "a promise outlived",
        "a word no longer used",
      ],
      detail: [
        "a slow leak",
        "a favourite shop boarded up",
        "a house stripped of paint",
        "a call made out of habit",
        "a faded line on the wall",
      ],
    },
  };

  // web/ts/prompts.ts
  function historyOf() {
    const items = [];
    let index = -1;
    return {
      get current() {
        return items[index];
      },
      canMove(step) {
        return !!items[index + step];
      },
      move(step) {
        if (this.canMove(step)) index += step;
      },
      add(value) {
        items.splice(++index, items.length, value);
        if (items.length > 32) {
          items.shift();
          index--;
        }
      },
      clear() {
        items.length = 0;
        index = -1;
      },
    };
  }
  function pick(values, random) {
    return values[Math.floor(random() * values.length)];
  }
  function exerciseDeck(catalog, random = Math.random) {
    const decks = new Map();
    return (type, tone, previous) => {
      const groups = catalog[type];
      const key = `${type}:${tone}`;
      let deck = decks.get(key);
      if (!deck?.length) {
        deck =
          tone === "Any" ? Object.values(groups).flat() : [...groups[tone]];
        decks.set(key, deck);
      }
      const choices = deck.filter((text) => text !== previous);
      const next = pick(choices.length ? choices : deck, random);
      deck.splice(deck.indexOf(next), 1);
      return next;
    };
  }
  var key = (text) => text.normalize().toLowerCase();
  function composition(style, random = Math.random) {
    const source = style === "Words" ? words_default : fragments_default;
    const pool = Object.entries(source).flatMap(([tone, groups]) =>
      Object.entries(groups).flatMap(([kind, texts]) =>
        texts.map((text) => ({ tone, kind, text })),
      ),
    );
    const history = historyOf();
    function redraw(index, tone = history.current?.tone ?? "Any") {
      const old = history.current?.slots ?? [];
      const slots = old.slice();
      const changing = (i) =>
        !old[i]?.locked && (index === undefined || i === index);
      if (![0, 1, 2].some(changing)) return;
      const kinds = new Set(
        old.filter((_, i) => !changing(i)).map((s) => s.kind),
      );
      const used = new Set(old.map((s) => key(s.text)));
      for (let i = 0; i < 3; i++) {
        if (!changing(i)) continue;
        const choices = pool.filter(
          (s) => (tone === "Any" || tone === s.tone) && !used.has(key(s.text)),
        );
        const varied = choices.filter((s) => !kinds.has(s.kind));
        const { text, kind } = pick(varied.length ? varied : choices, random);
        slots[i] = { text, kind, locked: false };
        used.add(key(text));
        kinds.add(kind);
      }
      history.add({ slots, tone });
    }
    redraw();
    return {
      history,
      redraw,
      get draw() {
        return history.current;
      },
      get text() {
        return this.draw.slots
          .map((s) => s.text)
          .join(
            style === "Words"
              ? " · "
              : `
`,
          );
      },
      lock(index, locked) {
        const slots = this.draw.slots;
        slots[index] = { ...slots[index], locked };
      },
      edit(index, input) {
        const text = input.trim();
        if (!text) return "Enter some text.";
        if (style === "Words" && /\s/u.test(text))
          return "Use Fragments for more than one word.";
        if (Array.from(text).length > (style === "Words" ? 32 : 80))
          return "Please shorten this entry.";
        if (
          this.draw.slots.some(
            (s, i) => i !== index && key(s.text) === key(text),
          )
        )
          return "Already in this set.";
        const slots = this.draw.slots.slice();
        slots[index] = { text, kind: "custom", locked: true };
        history.add({ ...this.draw, slots });
        return "";
      },
    };
  }

  // web/ts/inkling.ts
  function wordSets() {
    return {
      style: "Words",
      Words: composition("Words"),
      Fragments: composition("Fragments"),
    };
  }
  function bindWords(sets, again, changed) {
    const line = document.querySelector(".composition");
    const slots = [...line.querySelectorAll("button")];
    const current = () => sets[sets.style];
    const rows = [...el("locks").querySelectorAll(".word-row")].map(
      (row, i) => {
        const label = row.querySelector("label");
        const lock = label.querySelector("input");
        const input = row.querySelector("[type=text]");
        const [edit, save, cancel] = row.querySelectorAll("button");
        function editing(on) {
          label.hidden = edit.hidden = on;
          input.hidden = save.hidden = cancel.hidden = !on;
          input.setCustomValidity("");
          input.value = on ? current().draw.slots[i].text : "";
          if (on) {
            input.focus();
            input.select();
          }
        }
        edit.onclick = () => {
          render();
          editing(true);
        };
        cancel.onclick = () => {
          editing(false);
          edit.focus();
        };
        save.onclick = () => {
          input.setCustomValidity(current().edit(i, input.value));
          if (!input.reportValidity()) return;
          render();
          edit.focus();
        };
        input.oninput = () => input.setCustomValidity("");
        input.onkeydown = (event) => {
          if (event.isComposing) return;
          if (event.key === "Escape" || event.key === "Enter") {
            event.preventDefault();
            (event.key === "Escape" ? cancel : save).click();
          }
        };
        lock.onchange = () => {
          current().lock(i, lock.checked);
          render();
        };
        slots[i].onclick = () => {
          current().redraw(i);
          render();
        };
        return () => {
          editing(false);
          const { text, locked } = current().draw.slots[i];
          label.querySelector("span").textContent = label.querySelector("svg")
            ? text
            : `Lock ${text}`;
          lock.setAttribute("aria-label", `Lock ${text}`);
          lock.checked = locked;
          input.setAttribute("aria-label", `Replacement for ${text}`);
          edit.setAttribute("aria-label", `Edit ${text}`);
          const slot = slots[i];
          slot.disabled = locked;
          slot.setAttribute(
            "aria-label",
            locked ? `${text}, locked` : `Change ${text}`,
          );
          if (slot.textContent !== text) slot.textContent = text;
        };
      },
    );
    function render() {
      const { history, draw } = current();
      const fragments = sets.style === "Fragments";
      line.classList.toggle("fragments", fragments);
      const separator = fragments
        ? `
`
        : " · ";
      for (const node of line.childNodes)
        if (node.nodeType === Node.TEXT_NODE && node.textContent !== separator)
          node.textContent = separator;
      el("inkling-hint").textContent = fragments
        ? "Three ideas to write from."
        : "Three words to write from.";
      rows.forEach((sync) => sync());
      again.disabled = draw.slots.every((s) => s.locked);
      button("prompt-back").disabled = !history.canMove(-1);
      button("prompt-forward").disabled = !history.canMove(1);
      changed();
    }
    return {
      setStyle(style) {
        sets.style = style;
        render();
      },
      render,
      get text() {
        return current().text;
      },
      next(tone) {
        current().redraw(undefined, tone);
        render();
      },
      move(step) {
        current().history.move(step);
        render();
      },
      reset() {
        Object.assign(sets, wordSets());
        render();
      },
    };
  }

  // web/ts/share_card.ts
  async function copyText(text, container = document.body) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "0";
    field.style.opacity = "0";
    const previous = document.activeElement;
    container.appendChild(field);
    field.focus({ preventScroll: true });
    field.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    field.remove();
    if (previous instanceof HTMLElement && previous.isConnected) {
      previous.focus({ preventScroll: true });
    }
    return copied;
  }

  // web/ts/celestial.ts
  var home = [0, 0, 0, 1];
  var clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  function unit(x, y, z) {
    const r = Math.hypot(x, y, z);
    return [x / r, y / r, z / r];
  }
  function rotate([x, y, z], [a, b, c, d]) {
    const u = 2 * (b * z - c * y),
      v = 2 * (c * x - a * z),
      w = 2 * (a * y - b * x);
    return [
      x + d * u + b * w - c * v,
      y + d * v + c * u - a * w,
      z + d * w + a * v - b * u,
    ];
  }
  function aim([x, y, z]) {
    const r = Math.sqrt(2 * (1 + z));
    return r < 1e-7 ? [1, 0, 0, 0] : [y / r, -x / r, 0, r / 2];
  }
  function arc(a, b) {
    const dot = a.reduce((sum, x, i) => sum + x * b[i], 0);
    const angle = Math.acos(Math.min(1, Math.abs(dot)));
    const sin = Math.sin(angle);
    return {
      angle: angle * 2,
      at(t) {
        if (angle < 1e-7) return b;
        const u = Math.sin((1 - t) * angle) / sin,
          v = (Math.sin(t * angle) / sin) * (dot < 0 ? -1 : 1);
        return a.map((n, i) => n * u + b[i] * v);
      },
    };
  }
  function projectDirection(point, rotation, radius) {
    const [x, y, z] = rotate(point, rotation);
    const k = radius / Math.max(0.001, 1 + z);
    return { x: x * k, y: y * k, z };
  }
  function gestures(surface, pan, zoom, tap, selector) {
    const pointers = new Map();
    let moved = false;
    surface.onpointerdown = (e) => {
      if (e.button !== 0) return;
      if (
        selector
          ? !(e.target instanceof Element && e.target.closest(selector))
          : e.target !== surface
      )
        return;
      if (e.target === surface) surface.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = pointers.size > 1;
    };
    surface.onpointermove = (e) => {
      const old = pointers.get(e.pointerId);
      if (!old) return;
      const dx = e.clientX - old.x,
        dy = e.clientY - old.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      if (!surface.hasPointerCapture(e.pointerId))
        surface.setPointerCapture(e.pointerId);
      const other = [...pointers.values()].find((p) => p !== old);
      if (other) {
        const before = Math.hypot(other.x - old.x, other.y - old.y);
        if (before > 2)
          zoom(
            Math.hypot(other.x - e.clientX, other.y - e.clientY) / before,
            (other.x + e.clientX) / 2,
            (other.y + e.clientY) / 2,
          );
      } else pan(dx, dy);
      old.x = e.clientX;
      old.y = e.clientY;
    };
    surface.onpointerup = (e) => {
      pointers.delete(e.pointerId);
    };
    surface.onclick = (e) => {
      if (moved || !(e.target instanceof Element) || e.target.closest("button"))
        return;
      if (selector ? e.target.matches(selector) : e.target === surface) tap?.();
    };
    if (selector)
      surface.addEventListener(
        "click",
        (e) => {
          if (
            moved &&
            e.detail &&
            e.target instanceof Element &&
            e.target.closest(selector)
          ) {
            e.preventDefault();
            e.stopPropagation();
          }
        },
        true,
      );
    surface.onlostpointercapture = surface.onpointercancel = (e) => {
      if (e.type === "pointercancel" || !surface.hasPointerCapture(e.pointerId))
        pointers.delete(e.pointerId);
    };
    surface.onwheel = (e) => {
      if (e.ctrlKey || e.metaKey) return;
      if (
        selector &&
        !(e.target instanceof Element && e.target.closest(selector))
      )
        return;
      e.preventDefault();
      zoom(
        Math.exp(-clamp(e.deltaY, -160, 160) * 0.0016),
        e.clientX,
        e.clientY,
      );
    };
  }
  function fullscreen(target, button) {
    function update() {
      const active = document.fullscreenElement === target;
      button.setAttribute("aria-pressed", String(active));
      button.title = active ? "Exit fullscreen" : "Fullscreen";
      button.setAttribute("aria-label", button.title);
    }
    if (!document.fullscreenEnabled) {
      button.hidden = true;
      return () => {};
    }
    update();
    button.onclick = () => {
      const change = document.fullscreenElement
        ? document.exitFullscreen()
        : target.requestFullscreen();
      change.catch(() => {
        button.title = "Fullscreen unavailable";
      });
    };
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }

  // web/ts/sky.ts
  var illustrative = { lat: 35, lon: 0 };
  var place = illustrative;
  var rad = Math.PI / 180;
  function sidereal(time, longitude) {
    const days = (time - Date.UTC(2000, 0, 1, 12)) / 86400000;
    return (280.46061837 + 360.98564736629 * days + longitude) % 360;
  }
  function horizontal(lat, meridian, ra, dec) {
    const hour = (meridian - ra) * rad;
    const equator = Math.cos(dec * rad) * Math.cos(hour);
    const pole = Math.sin(dec * rad);
    const up = Math.sin(lat * rad) * pole + Math.cos(lat * rad) * equator;
    return [
      Math.cos(dec * rad) * Math.sin(hour),
      Math.sin(lat * rad) * equator - Math.cos(lat * rad) * pole,
      up,
    ];
  }
  function milkyWay() {
    let seed = 1987;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const layer = [];
    for (let i = 0; i < 18500; i++) {
      const l = rand() * Math.PI * 2;
      const b =
        (rand() + rand() + rand() - 1.5) * (0.29 + 0.08 * Math.sin(l * 5)) +
        0.035 * Math.sin(13 * l);
      if (Math.abs(b - 0.03 * Math.sin(22 * l)) < 0.018 && rand() < 0.8)
        continue;
      const x = Math.cos(b) * Math.cos(l),
        y = Math.cos(b) * Math.sin(l),
        z = Math.sin(b);
      const ra = Math.atan2(
        -0.873437 * x - 0.44483 * y - 0.198076 * z,
        -0.054876 * x + 0.494109 * y - 0.867666 * z,
      );
      const dec = Math.asin(-0.483835 * x + 0.746982 * y + 0.455984 * z);
      layer.push(ra / rad, dec / rad, i < 1800 ? -1 : 6 + rand());
    }
    return layer;
  }
  function haze(color) {
    const c = document.createElement("canvas");
    c.height = c.width = 96;
    const ctx = c.getContext("2d");
    if (ctx) {
      const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
      g.addColorStop(0, color);
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 96, 96);
    }
    return c;
  }
  function nightSky(stage) {
    const canvas = document.createElement("canvas");
    canvas.id = "caelum-sky";
    canvas.setAttribute("aria-hidden", "true");
    el("viewport").prepend(canvas);
    const stars = stage.dataset.stars.trim().split(/[,\n]/).map(Number);
    const dust = milkyWay(),
      data = dust.concat(stars);
    const ctx = canvas.getContext("2d");
    const clouds = [haze("#7b90d9"), haze("#ac8ccc"), haze("#f1cbb2")];
    const mist = document.createElement("canvas").getContext("2d");
    const dustEnd = dust.findIndex((v, i) => i % 3 === 2 && v >= 0);
    const glows = Math.floor(dustEnd / 3);
    let sky = [],
      q = home,
      radius = 1,
      cx = 0,
      cy = 0;
    function render(rotation, r, x, y) {
      q = rotation;
      radius = r;
      cx = x;
      cy = y;
      if (!ctx || document.hidden) return;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height || !sky.length) return;
      const scale = Math.min(
        devicePixelRatio,
        2,
        Math.sqrt(2400000 / (width * height)),
      );
      if (
        canvas.width !== Math.floor(width * scale) ||
        canvas.height !== Math.floor(height * scale)
      ) {
        canvas.width = Math.floor(width * scale);
        canvas.height = Math.floor(height * scale);
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      if (mist) {
        const ratio = Math.min(1 / 5, 320 / Math.max(width, height));
        const mw = Math.ceil(width * ratio),
          mh = Math.ceil(height * ratio);
        if (mist.canvas.width !== mw || mist.canvas.height !== mh) {
          mist.canvas.width = mw;
          mist.canvas.height = mh;
        }
        mist.setTransform(mw / width, 0, 0, mh / height, 0, 0);
        mist.clearRect(0, 0, width, height);
        mist.globalCompositeOperation = "lighter";
        for (let i = 0; i < glows; i++) {
          const p = sky[i];
          if (p[2] <= 0) continue;
          const point = projectDirection(p, q, r);
          const px = x + point.x,
            py = y + point.y;
          const size = r * (0.024 + 0.018 * (i % 7));
          if (
            px < -size ||
            px > width + size ||
            py < -size ||
            py > height + size
          )
            continue;
          mist.globalAlpha = Math.min(1, p[2] * 5) * 0.052;
          mist.drawImage(
            clouds[i % 5 === 0 ? 2 : i % 2],
            px - size,
            py - size,
            2 * size,
            2 * size,
          );
        }
        ctx.globalAlpha = 1;
        ctx.drawImage(mist.canvas, 0, 0, width, height);
      }
      for (let i = glows; i < sky.length; i++) {
        const p = sky[i];
        if (p[2] <= 0) continue;
        const point = projectDirection(p, q, r);
        const px = x + point.x,
          py = y + point.y;
        if (px < -100 || px > width + 100 || py < -100 || py > height + 100)
          continue;
        const mag = data[i * 3 + 2],
          extinction = Math.min(1, p[2] * 5);
        const l = Math.min(1, (7.2 - mag) / 7),
          size = 0.52 + 2.6 * l * l;
        ctx.globalAlpha = extinction * (0.17 + 0.81 * l);
        ctx.fillStyle = i % 5 === 0 ? "#ffdec4" : "#dae4ff";
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
        if (l > 0.55) {
          ctx.globalAlpha = 0.34 * l * extinction;
          ctx.drawImage(
            clouds[i % 5 === 0 ? 2 : 0],
            px - size * 4,
            py - size * 4,
            size * 8,
            size * 8,
          );
        }
      }
    }
    const paint = () => {
      if (document.hidden) return;
      const meridian = sidereal(Date.now(), place.lon);
      sky = [];
      for (let i = 0; i < data.length; i += 3)
        sky.push(horizontal(place.lat, meridian, data[i], data[i + 1]));
      render(q, radius, cx, cy);
    };
    const observer = new ResizeObserver(() => render(q, radius, cx, cy));
    observer.observe(canvas);
    paint();
    const timer = window.setInterval(paint, 60000);
    document.addEventListener("visibilitychange", paint);
    const settings = el("sky-settings");
    const lat = field("sky-lat");
    const lon = field("sky-lon");
    const status = el("location-status");
    const locate = button("locate-sky");
    let request = 0;
    function update() {
      lat.value = String(place.lat);
      lon.value = String(place.lon);
      status.textContent = `${place === illustrative ? "Default sky" : "Current sky"}: ${place.lat}°, ${place.lon}°`;
    }
    function cancel() {
      request++;
      locate.disabled = false;
    }
    function apply(next) {
      cancel();
      place = next;
      update();
      paint();
    }
    button("sky-location").onclick = () => {
      update();
      settings.showModal();
    };
    button("close-settings").onclick = () => settings.close();
    settings.onclose = cancel;
    lat.oninput = lon.oninput = () => {
      cancel();
      status.textContent = "";
    };
    settings.querySelector("[data-default]").onclick = () =>
      apply(illustrative);
    button("apply-sky").onclick = () => {
      if (!lat.reportValidity() || !lon.reportValidity()) return;
      apply({
        lat: Math.round(lat.valueAsNumber),
        lon: Math.round(lon.valueAsNumber),
      });
    };
    locate.onclick = () => {
      const token = ++request;
      locate.disabled = true;
      status.textContent = "Finding your sky…";
      function failed() {
        if (token !== request) return;
        cancel();
        status.textContent =
          "Location unavailable. Enter coordinates or keep the current sky.";
      }
      try {
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            if (token !== request || !settings.open || !stage.isConnected)
              return;
            apply({
              lat: Math.round(coords.latitude),
              lon: Math.round(coords.longitude),
            });
          },
          failed,
          { enableHighAccuracy: false, timeout: 1e4 },
        );
      } catch {
        failed();
      }
    };
    return {
      render,
      destroy() {
        cancel();
        settings.close();
        observer.disconnect();
        document.removeEventListener("visibilitychange", paint);
        clearInterval(timer);
        canvas.remove();
      },
    };
  }

  // web/ts/constellation.ts
  var quill = [
    [-0.11, 0.1],
    [-0.54, 0.28],
    [-0.93, 0.61],
    [-0.38, -0.27],
    [0.05, -0.57],
    [0.52, -0.54],
    [0.94, -0.29],
    [0.47, -0.04],
    [0.18, 0.41],
  ];
  var edges = [
    [2, 1],
    [1, 0],
    [1, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [0, 7],
    [7, 6],
    [0, 8],
    [8, 7],
    [3, 0],
  ];
  function formation(portrait) {
    return quill.map(([x, y]) => (portrait ? unit(y, -x, 1) : unit(x, y, 1)));
  }
  function connections(directions) {
    return edges.map(([start, end]) => {
      const a = directions[start],
        b = directions[end];
      return Array.from({ length: 15 }, (_, j) => {
        const k = 14 - j;
        return unit(
          a[0] * k + b[0] * j,
          a[1] * k + b[1] * j,
          a[2] * k + b[2] * j,
        );
      });
    });
  }
  var preference = "verse.caelum.simple";
  var simple = false;
  var traced = false;
  function constellation(openPrompt) {
    const root = el("caelum"),
      stage = el("prompt-sky"),
      viewport = el("viewport");
    const dialog = el("prompt-dialog");
    const view = button("sky-view"),
      reset = button("sky-reset"),
      expand = button("sky-expand");
    const heading = el("prompt-heading");
    const panel = root.querySelector("[data-exercises]");
    const stars = [...stage.querySelectorAll(".prompt-star")];
    const paths = el("star-lines");
    const lines = edges.map(([start, end], i) => {
      const line = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      line.setAttribute("pathLength", "1");
      if (traced) line.style.animation = "none";
      else line.style.animationDelay = `${i * 65}ms`;
      return { line, start, end };
    });
    paths.replaceChildren(...lines.map(({ line }) => line));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const leaveFull = fullscreen(viewport, expand);
    let sky;
    let selected = -1,
      rotation = home,
      zoom = 1,
      portrait = false,
      directions = formation(false);
    let points = directions.map((p) => projectDirection(p, rotation, 1));
    let paths3D = connections(directions);
    let pendingPaint = 0;
    function schedulePaint() {
      if (!pendingPaint) pendingPaint = requestAnimationFrame(paint);
    }
    function placeLabel(index) {
      const star = stars[index];
      const label = star.querySelector(".star-tag");
      const half = label.offsetWidth / 2;
      const camera = aim(directions[index]);
      const projected = directions.map((p) =>
        projectDirection(p, camera, (radius() * 0.83) / zoom),
      );
      const sides = [
        [0, 35],
        [0, -35],
        [half + 25, 0],
        [-half - 25, 0],
      ];
      let best = -Infinity;
      for (const [x, y] of sides) {
        if (Math.abs(x) + half > stage.clientWidth / 2 - 6) continue;
        const distance = (px, py) =>
          Math.hypot(
            Math.max(0, Math.abs(x - px) - half),
            Math.max(0, Math.abs(y - py) - 10),
          );
        let score = 0;
        projected.forEach((p, i) => {
          if (i !== index) score -= Math.max(0, 24 - distance(p.x, p.y)) * 6;
        });
        for (const [a, b] of edges) {
          const p = projected[a],
            q = projected[b];
          for (let j = 1; j < 12; j++) {
            if (
              distance(
                p.x + ((q.x - p.x) * j) / 12,
                p.y + ((q.y - p.y) * j) / 12,
              ) < 3
            )
              score--;
          }
        }
        if (score > best) {
          best = score;
          label.style.setProperty("--dx", `${x}px`);
          label.style.setProperty("--dy", `${y}px`);
        }
      }
    }
    let hover = 0,
      animation = 0,
      opener = null;
    function radius() {
      const { clientWidth: w, clientHeight: h } = stage;
      return (
        zoom *
        (portrait ? Math.min(h * 0.96, w * 1.42) : Math.min(w * 0.96, h * 1.42))
      );
    }
    function paint() {
      cancelAnimationFrame(pendingPaint);
      pendingPaint = 0;
      if (simple) return;
      const { clientWidth: w, clientHeight: h } = stage;
      const r = radius(),
        box = stage.getBoundingClientRect(),
        canvas = viewport.getBoundingClientRect();
      sky?.render(
        rotation,
        r,
        box.left - canvas.left + w / 2,
        box.top - canvas.top + h / 2,
      );
      const project = (p) => projectDirection(p, rotation, r);
      points = directions.map(project);
      points.forEach((p, i) => {
        const star = stars[i];
        star.style.left = `${w / 2 + p.x}px`;
        star.style.top = `${h / 2 + p.y}px`;
        star.dataset.side =
          p.x < 65 - w / 2 ? "left" : p.x > w / 2 - 65 ? "right" : "centre";
        star.toggleAttribute("data-bottom", p.y > h / 2 - 45);
        const margin = Math.min(w / 2 - Math.abs(p.x), h / 2 - Math.abs(p.y));
        star.style.opacity = String(clamp(margin / 20, 0, 1));
        star.style.pointerEvents = margin <= 0 ? "none" : "";
      });
      for (const [i, { line }] of lines.entries()) {
        let d = "";
        for (const [j, direction] of paths3D[i].entries()) {
          const p = project(direction);
          d += `${j ? "L" : "M"}${w / 2 + p.x},${h / 2 + p.y}`;
        }
        line.setAttribute("d", d);
      }
    }
    function illuminate(index) {
      for (const { line, start, end } of lines)
        line.classList.toggle("lit", start === index || end === index);
    }
    function mark(index) {
      stage.removeAttribute("data-moving");
      clearTimeout(hover);
      cancelAnimationFrame(animation);
      animation = 0;
      selected = index;
      stage.toggleAttribute("data-selected", index >= 0);
      el("star-guide").hidden = index >= 0 || simple;
      stars.forEach((star, i) =>
        star.setAttribute("aria-pressed", String(i === index)),
      );
      illuminate(index);
    }
    function select(index, immediate = false) {
      if (index === selected && index >= 0 && !immediate) return;
      mark(index);
      if (index >= 0) placeLabel(index);
      const path = arc(rotation, index < 0 ? home : aim(directions[index]));
      const initialZoom = zoom,
        start = performance.now();
      const duration = clamp(260 + path.angle * 570, 300, 1120);
      stage.setAttribute("data-moving", "");
      function frame(now) {
        const t =
          immediate || reduced.matches
            ? 1
            : clamp((now - start) / duration, 0, 1);
        const progress = t * t * t * (10 + t * (-15 + 6 * t));
        rotation = path.at(progress);
        zoom = initialZoom + ((index < 0 ? 1 : 0.83) - initialZoom) * progress;
        paint();
        if (t < 1) animation = requestAnimationFrame(frame);
        else {
          animation = 0;
          stage.removeAttribute("data-moving");
        }
      }
      frame(start);
    }
    const resize = new ResizeObserver(() => {
      const narrow = stage.clientHeight > stage.clientWidth;
      if (narrow !== portrait) {
        portrait = narrow;
        directions = formation(narrow);
        paths3D = connections(directions);
        select(selected, true);
      } else {
        if (selected >= 0) placeLabel(selected);
        paint();
      }
    });
    function activate(i) {
      select(i, true);
      openPrompt(stars[i].dataset.kind);
      opener = document.activeElement;
      dialog.showModal();
      (button("again").disabled
        ? button("close-prompt")
        : button("again")
      ).focus();
    }
    const arrows = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    function neighbour(i, dx, dy) {
      const origin = points[i];
      let next = i,
        best = Infinity;
      points.forEach(({ x, y }, j) => {
        const u = x - origin.x,
          v = y - origin.y,
          forward = u * dx + v * dy;
        if (forward <= 0) return;
        const score = (u * u + v * v) / forward;
        if (score < best) {
          best = score;
          next = j;
        }
      });
      stars[next].focus({ preventScroll: true });
    }
    stars.forEach((star, i) => {
      star.querySelector(".star-core").style.animationDelay = `${-i * 1.7}s`;
      star.onpointermove = (e) => {
        if (
          e.pointerType !== "mouse" ||
          dialog.open ||
          selected === i ||
          animation
        )
          return;
        illuminate(i);
        clearTimeout(hover);
        hover = window.setTimeout(() => select(i), 270);
      };
      star.onpointerleave = () => {
        clearTimeout(hover);
        illuminate(selected);
      };
      star.onfocus = () => {
        if (star.matches(":focus-visible") && star !== opener) select(i);
      };
      star.onkeydown = (e) => {
        const dir = arrows[e.key];
        if (dir) {
          e.preventDefault();
          neighbour(i, ...dir);
        }
      };
      star.onclick = (e) => {
        if (!e.detail || selected === i) activate(i);
        else select(i);
      };
    });
    reset.onclick = () => select(-1);
    gestures(
      stage,
      (dx, dy) => {
        mark(-1);
        const [x, y, z] = rotate([0, 0, 1], rotation);
        const r = Math.max(1, radius());
        rotation = aim(
          unit(-x - (2 * dx) / r, -y - (2 * dy) / r, Math.max(0.36, z)),
        );
        schedulePaint();
      },
      (factor) => {
        zoom = clamp(zoom * factor, 0.75, 1.55);
        schedulePaint();
      },
      () => select(-1),
    );
    function outside(e) {
      if (simple || root.querySelector("dialog[open]")) return;
      if (
        e.target instanceof Element &&
        !e.target.closest("button,a,#prompt-sky")
      )
        select(-1);
    }
    function escape(e) {
      if (simple || root.querySelector("dialog[open]")) return;
      if (e.key === "Escape" || e.key === "0") select(-1);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    button("close-prompt").onclick = () => dialog.close();
    dialog.onclose = () => {
      if (dialog.open) return;
      if (opener === document.activeElement && opener?.matches(".prompt-star"))
        stars[selected]?.focus({ preventScroll: true });
      opener = null;
    };
    for (const modal of root.querySelectorAll("dialog")) {
      modal.onclick = (e) => {
        if (e.target !== modal) return;
        const b = modal.getBoundingClientRect();
        if (
          e.clientX < b.left ||
          e.clientX > b.right ||
          e.clientY < b.top ||
          e.clientY > b.bottom
        )
          modal.close();
      };
    }
    function renderView(restore = false) {
      root.toggleAttribute("data-sky", !simple);
      stage.hidden =
        reset.hidden =
        button("sky-location").hidden =
        button("close-prompt").hidden =
          simple;
      expand.hidden = simple || !document.fullscreenEnabled;
      view.hidden = false;
      view.setAttribute(
        "aria-label",
        simple ? "Return to sky" : "Use simple view",
      );
      if (simple) {
        resize.disconnect();
        sky?.destroy();
        sky = undefined;
        if (document.fullscreenElement === viewport) document.exitFullscreen();
        el("simple-prompts").append(panel);
        heading.textContent = "Prompt";
      } else {
        traced = true;
        dialog.append(panel);
        sky = nightSky(stage);
        resize.observe(stage);
      }
      const kind = el("prompt-type").value;
      select(
        restore && !simple
          ? stars.findIndex((star) => star.dataset.kind === kind)
          : -1,
        true,
      );
    }
    try {
      simple = localStorage.getItem(preference) === "true";
    } catch {}
    view.onclick = () => {
      simple = !simple;
      try {
        localStorage.setItem(preference, String(simple));
      } catch {}
      renderView(true);
    };
    renderView();
    return {
      sync(kind) {
        if (simple) return;
        heading.textContent = kind;
        if (dialog.open)
          select(
            stars.findIndex((star) => star.dataset.kind === kind),
            true,
          );
      },
      destroy() {
        cancelAnimationFrame(pendingPaint);
        paths.replaceChildren();
        clearTimeout(hover);
        cancelAnimationFrame(animation);
        resize.disconnect();
        sky?.destroy();
        leaveFull();
        if (document.fullscreenElement === viewport) document.exitFullscreen();
        document.removeEventListener("keydown", escape);
        document.removeEventListener("pointerdown", outside);
      },
    };
  }

  // web/ts/caelum.ts
  function session(catalog) {
    const next = exerciseDeck(catalog);
    const histories = new Map();
    return {
      get history() {
        let history = histories.get(this.type);
        if (!history) {
          history = historyOf();
          histories.set(this.type, history);
        }
        return history;
      },
      reset() {
        histories.clear();
        this.type = "Concepts";
      },
      sets: wordSets(),
      type: "Concepts",
      generate(tone) {
        const types = Object.keys(catalog).filter(
          (type) => type !== "Revision",
        );
        const kind =
          this.type === "Surprise me"
            ? types[Math.floor(Math.random() * types.length)]
            : this.type;
        this.history.add({
          tone,
          text: next(kind, tone, this.history.current?.text),
        });
      },
    };
  }
  function bindCaelum(state) {
    const type = el("prompt-type");
    const tone = el("prompt-tone");
    const again = button("again");
    const output = el("prompt");
    const status = el("prompt-status");
    const copy = button("copy-words");
    const sky = constellation(choose);
    let revision = 0;
    function changed() {
      revision++;
      status.textContent = "";
    }
    const style = el("word-style");
    const words = bindWords(state.sets, again, () => {
      style.value = state.sets.style;
      tone.value = state.sets[state.sets.style].draw.tone;
      tone.disabled = again.disabled;
      changed();
    });
    style.onchange = () => words.setStyle(style.value);
    const isSet = () => state.type === "Word sets";
    const text = () => (isSet() ? words.text : state.history.current?.text);
    function render() {
      const { history } = state;
      sky.sync(state.type);
      changed();
      type.value = state.type;
      output.hidden = isSet();
      el("caelum-words").hidden = el("word-choices").hidden = !isSet();
      tone.parentElement.hidden = [
        "Surprise me",
        "Exercises",
        "Revision",
        "Constraints",
      ].includes(state.type);
      copy.hidden = !text();
      button("prompt-back").parentElement.hidden = !text();
      if (isSet()) return words.render();
      tone.disabled = again.disabled = false;
      tone.value = history.current?.tone ?? "Any";
      output.textContent = history.current?.text ?? "Generate a prompt.";
      button("prompt-back").disabled = !history.canMove(-1);
      button("prompt-forward").disabled = !history.canMove(1);
    }
    function generate() {
      if (isSet()) return words.next(tone.value);
      state.generate(tone.value);
      render();
    }
    function move(step) {
      if (isSet()) return words.move(step);
      state.history.move(step);
      render();
    }
    function choose(kind) {
      state.type = kind;
      if (!isSet() && !state.history.current) state.generate("Any");
      render();
    }
    type.onchange = () => choose(type.value);
    tone.onchange = generate;
    again.addEventListener(
      "click",
      (event) => {
        event.stopImmediatePropagation();
        generate();
      },
      true,
    );
    button("prompt-back").onclick = () => move(-1);
    button("prompt-forward").onclick = () => move(1);
    button("prompt-reset").onclick = () => {
      words.reset();
      state.reset();
      render();
    };
    copy.onclick = async () => {
      const token = ++revision;
      const ok = await copyText(text(), output.parentElement);
      if (token === revision)
        status.textContent = ok ? "Copied." : "Could not copy.";
    };
    document.querySelector('[popovertarget="word-options"]').hidden = false;
    render();
    return { text, destroy: sky.destroy };
  }
  function showReference(text) {
    const refs = document.querySelectorAll(
      "[data-editor-root] .prompt-reference",
    );
    refs.forEach((ref) => {
      const field = ref.closest("form").querySelector("textarea");
      const [copy, insert, dismiss] = ref.querySelectorAll("button");
      ref.querySelector("p").textContent = text;
      ref.hidden = false;
      ref.open = !ref.closest("dialog");
      copy.onclick = async () => {
        ref.querySelector("span").textContent = (await copyText(text, ref))
          ? "Copied."
          : "Could not copy.";
      };
      insert.onclick = () => {
        const pos = field.selectionEnd;
        field.setRangeText(text, pos, pos, "end");
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.focus();
      };
      dismiss.onclick = () => {
        refs.forEach((item) => item.remove());
        field.focus();
      };
    });
  }
  function initCaelum() {
    let state;
    let current;
    let mounted = null;
    const pending = new WeakMap();
    function mount() {
      const panel = document.querySelector("[data-exercises]");
      if (panel === mounted) return;
      mounted = panel;
      current?.destroy();
      current = undefined;
      document.getElementById("caelum-sky")?.remove();
      if (!panel) return;
      state ??= session(JSON.parse(panel.dataset.exercises));
      current = bindCaelum(state);
    }
    mount();
    document.addEventListener("htmx:historyRestore", mount);
    document.addEventListener("htmx:beforeRequest", ({ detail }) => {
      if (detail.elt?.id !== "prompt-editor" || !detail.xhr) return;
      const text = current?.text();
      if (text) pending.set(detail.xhr, text);
    });
    document.addEventListener("htmx:afterSwap", ({ detail }) => {
      if (detail.target.id !== "screen") return;
      mount();
      const text = detail.xhr && pending.get(detail.xhr);
      if (text) showReference(text);
    });
  }

  // web/ts/scroll_lock.ts
  function bodyScrollLockCount() {
    return Number(document.body.dataset.verseScrollLocks || "0");
  }
  function lockBodyScroll() {
    document.body.dataset.verseScrollLocks = String(bodyScrollLockCount() + 1);
    document.body.style.overflow = "hidden";
  }
  function unlockBodyScroll() {
    const next = Math.max(0, bodyScrollLockCount() - 1);
    if (next === 0) {
      delete document.body.dataset.verseScrollLocks;
      document.body.style.overflow = "";
      return;
    }
    document.body.dataset.verseScrollLocks = String(next);
  }

  // web/ts/navigation.ts
  initCaelum();
  function activeScreenSwapTarget(event) {
    const screen = document.getElementById("screen");
    const target = event.detail.target;
    if (!screen || target !== screen) {
      return null;
    }
    return screen;
  }
  function restoreScreenTransition(event) {
    const screen = activeScreenSwapTarget(event);
    if (!screen) {
      return;
    }
    requestAnimationFrame(() => {
      screen.classList.remove("opacity-0", "translate-y-2");
    });
  }
  var mobileNavState = {
    open: false,
    lastTrigger: null,
  };
  function mobileNavRoot() {
    return document.getElementById("mobile-nav");
  }
  function mobileNavSheet() {
    const root = mobileNavRoot();
    return root ? root.querySelector("[data-mobile-nav-sheet]") : null;
  }
  function mobileNavToggle() {
    const root = mobileNavRoot();
    return root ? root.querySelector("[data-mobile-nav-toggle]") : null;
  }
  function mobileNavFocusTarget() {
    const sheet = mobileNavSheet();
    if (!sheet) {
      return null;
    }
    return (
      sheet.querySelector("[data-mobile-nav-link][data-active='true']") ||
      sheet.querySelector("[data-mobile-nav-link]")
    );
  }
  function syncMobileNavButton(expanded) {
    const toggle = mobileNavToggle();
    if (!toggle) {
      return;
    }
    toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
  }
  function openMobileNav(node) {
    const sheet = mobileNavSheet();
    if (!sheet || mobileNavState.open) {
      return;
    }
    mobileNavState.open = true;
    mobileNavState.lastTrigger = node ?? mobileNavToggle();
    sheet.hidden = false;
    syncMobileNavButton(true);
    lockBodyScroll();
    const focusTarget = mobileNavFocusTarget();
    if (focusTarget) {
      requestAnimationFrame(() => focusTarget.focus());
    }
  }
  function closeMobileNav() {
    const sheet = mobileNavSheet();
    if (sheet) {
      sheet.hidden = true;
    }
    if (mobileNavState.open) {
      unlockBodyScroll();
    }
    mobileNavState.open = false;
    syncMobileNavButton(false);
    if (mobileNavState.lastTrigger && mobileNavState.lastTrigger.isConnected) {
      const focusTarget = mobileNavState.lastTrigger;
      requestAnimationFrame(() => focusTarget.focus());
    }
    mobileNavState.lastTrigger = null;
  }
  document.body.addEventListener("htmx:beforeRequest", (event) => {
    const screen = activeScreenSwapTarget(event);
    if (!screen) {
      return;
    }
    screen.classList.add("opacity-0", "translate-y-2");
  });
  document.body.addEventListener("htmx:afterSwap", (event) => {
    restoreScreenTransition(event);
    if (activeScreenSwapTarget(event)) {
      closeMobileNav();
    }
  });
  document.body.addEventListener("htmx:afterRequest", restoreScreenTransition);
  document.body.addEventListener("htmx:responseError", restoreScreenTransition);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
      return;
    }
    if (mobileNavState.open) {
      closeMobileNav();
    }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth >= 1024 && mobileNavState.open) {
      closeMobileNav();
    }
  });
  document.addEventListener("click", (event) => {
    const toggle = closestElement(event.target, "[data-mobile-nav-toggle]");
    if (toggle) {
      openMobileNav(toggle);
      return;
    }
    if (closestElement(event.target, "[data-mobile-nav-close]")) {
      closeMobileNav();
    }
  });
})();
