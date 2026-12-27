(() => {
  // web/ts/dom.ts
  function closestElement(target, selector) {
    return target instanceof Element ? target.closest(selector) : null;
  }

  // web/ts/activity_tools.ts
  var el = (id) => document.getElementById(id);
  var button = (id) => el(id);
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

  // web/ts/caelum.ts
  function session(catalog) {
    const next = exerciseDeck(catalog);
    const history = historyOf();
    return {
      history,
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
        history.add({
          type: this.type,
          tone,
          text: next(kind, tone, history.current?.text),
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
    const { history } = state;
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
    const text = () => (isSet() ? words.text : history.current?.text);
    function render() {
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
      history.move(step);
      state.type = history.current.type;
      render();
    }
    type.onchange = () => {
      state.type = type.value;
      if (isSet()) return render();
      tone.value = "Any";
      generate();
    };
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
      state.type = "Concepts";
      history.clear();
      render();
    };
    copy.onclick = async () => {
      const token = ++revision;
      const ok = await copyText(text());
      if (token === revision)
        status.textContent = ok ? "Copied." : "Could not copy.";
    };
    document.querySelector('[popovertarget="word-options"]').hidden = false;
    render();
    return text;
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
    const pending = new WeakMap();
    function mount() {
      const panel = document.querySelector("[data-exercises]");
      current = undefined;
      if (!panel) return;
      state ??= session(JSON.parse(panel.dataset.exercises));
      current = bindCaelum(state);
    }
    mount();
    document.addEventListener("htmx:beforeRequest", ({ detail }) => {
      if (detail.elt?.id !== "prompt-editor" || !detail.xhr) return;
      const text = current?.();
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
