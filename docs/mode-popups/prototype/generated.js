// Made from code/mode-rules.ts and code/layout.ts by a script, so the prototype shows exactly what the app will.
const MODE_RULES = {
  "daily": {
    "steps": [
      "Pick the right car from four",
      "30 seconds a car",
      "One try a day"
    ],
    "points": [
      {
        "label": "Right car",
        "value": "+700"
      },
      {
        "label": "Fast answer",
        "value": "up to +100"
      },
      {
        "label": "Daily multiplier",
        "value": "×1.7"
      },
      {
        "label": "Special cars",
        "value": "+1,000"
      }
    ],
    "tip": "Equal scores are ranked by time left, so a quick answer can win you the day.",
    "reward": {
      "title": "Your deck",
      "text": "Keep two of the cars you get right for your deck."
    }
  },
  "easy": {
    "steps": [
      "Pick the right car from four",
      "15 seconds a car",
      "Play as often as you like"
    ],
    "points": [
      {
        "label": "Right car",
        "value": "+700"
      },
      {
        "label": "Fast answer",
        "value": "up to +100"
      },
      {
        "label": "Rookie multiplier",
        "value": "×1.0"
      },
      {
        "label": "Tricky photos",
        "value": "up to +1,000"
      }
    ],
    "tip": "Look for the badge first. It’s usually the quickest giveaway.",
    "reward": {
      "title": "Top scores",
      "text": "Your best game goes on the leaderboard."
    }
  },
  "standard": {
    "steps": [
      "Type the make, model and year",
      "30 seconds a car",
      "Suggestions appear as you type"
    ],
    "points": [
      {
        "label": "Right make",
        "value": "+300"
      },
      {
        "label": "Right model",
        "value": "+400"
      },
      {
        "label": "Close on the year",
        "value": "up to +200"
      },
      {
        "label": "Fast answer",
        "value": "up to +100"
      },
      {
        "label": "Standard multiplier",
        "value": "×1.7"
      },
      {
        "label": "Tricky photos",
        "value": "up to +1,000"
      }
    ],
    "tip": "Always put a year in. Two years out still earns 120.",
    "reward": {
      "title": "Top scores",
      "text": "Your best game goes on the leaderboard."
    }
  },
  "hardcore": {
    "steps": [
      "The photo slowly clears",
      "Type the make, model and year",
      "45 seconds a car"
    ],
    "points": [
      {
        "label": "Right make",
        "value": "+300"
      },
      {
        "label": "Right model",
        "value": "+400"
      },
      {
        "label": "Close on the year",
        "value": "up to +200"
      },
      {
        "label": "Fast answer",
        "value": "up to +100"
      },
      {
        "label": "Early multiplier",
        "value": "up to ×4.0"
      },
      {
        "label": "Tricky photos",
        "value": "up to +1,000"
      }
    ],
    "tip": "Answer before the photo first changes and you get the full ×4.0.",
    "reward": {
      "title": "Top scores",
      "text": "Your best game goes on the leaderboard."
    }
  },
  "time_attack": {
    "steps": [
      "30 seconds for the whole game",
      "Pick the right car from four",
      "Wrong answers cost nothing"
    ],
    "points": [
      {
        "label": "Right car",
        "value": "+1"
      },
      {
        "label": "Wrong car",
        "value": "no penalty"
      }
    ],
    "tip": "Not sure? Guess and move on. The seconds are worth more than the miss.",
    "reward": {
      "title": "Top scores",
      "text": "Your best run goes on the leaderboard."
    }
  },
  "higher_lower": {
    "steps": [
      "Tap the older car",
      "15 seconds a pair",
      "One miss ends the game"
    ],
    "points": [
      {
        "label": "First right pick",
        "value": "+100"
      },
      {
        "label": "Second in a row",
        "value": "+200"
      },
      {
        "label": "Third in a row",
        "value": "+300"
      },
      {
        "label": "Each one after",
        "value": "+100 more"
      }
    ],
    "tip": "The two cars are always at least 3 years apart.",
    "reward": {
      "title": "Top scores",
      "text": "Your longest streak goes on the leaderboard."
    }
  }
};


const CARD_COUNT = 4;
const CARD_RATIO = 1.36;
const SPREAD_MIN_WIDTH = 960;
const SPREAD_GAP = 22;
const LARGEST_CARD = { pile: 300, spread: 262 };
const SMALLEST_CARD = 180;
const EDGE = 6;

const PILE             = [
  { x: 0, y: 9, rotate: -1, scale: 1 },
  { x: 5, y: 3, rotate: 2.5, scale: 1 },
  { x: 8, y: -4, rotate: -2.5, scale: 1 },
  { x: 10, y: -10, rotate: 4, scale: 1 },
];
const SPREAD_TURNS = [-3, 1.5, -1.5, 3];
const ASIDE = { scale: 0.8, rotate: 9, lift: -14 };

function getRuleCardLayout(width        , height        )                 {
  const isSpread = width >= SPREAD_MIN_WIDTH;
  const largest = isSpread ? LARGEST_CARD.spread : LARGEST_CARD.pile;
  for (let cardWidth = largest; cardWidth > SMALLEST_CARD; cardWidth--) {
    const layout = build(cardWidth, isSpread);
    if (layout.poses.every((pose) => fits(pose, layout, width, height))) return layout;
  }
  return build(SMALLEST_CARD, isSpread);
}

/** Beside the pile, on the way to the back of it. `direction` is -1 for left and 1 for right. */
function getAsidePose(layout                , width        , direction        )           {
  const pose = { x: 0, y: ASIDE.lift, rotate: ASIDE.rotate * direction, scale: ASIDE.scale };
  return { ...pose, x: direction * getSidewaysRoom(pose, layout, width) };
}

/** The front card under a finger: it follows, but stops at the edge of the screen. */
function getDragPose(layout                , width        , dragX        )           {
  const front = layout.poses[0];
  const pose = { ...front, rotate: Math.max(-6, Math.min(6, dragX / 20)) };
  const room = getSidewaysRoom(pose, layout, width);
  return { ...pose, x: Math.max(-room, Math.min(room, dragX)) };
}

function getCorners({ x, y, rotate, scale }          , { cardWidth, cardHeight }                ) {
  const angle = (rotate * Math.PI) / 180;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, end]) => {
    const across = (side * cardWidth * scale) / 2;
    const down = (end * cardHeight * scale) / 2;
    return { x: x + across * Math.cos(angle) - down * Math.sin(angle), y: y + across * Math.sin(angle) + down * Math.cos(angle) };
  });
}

function build(cardWidth        , isSpread         )                 {
  const poses = isSpread
    ? SPREAD_TURNS.map((rotate, i) => ({ x: (i - (CARD_COUNT - 1) / 2) * (cardWidth + SPREAD_GAP), y: 0, rotate, scale: 1 }))
    : PILE;
  return { cardWidth, cardHeight: Math.round(cardWidth * CARD_RATIO), isSpread, poses };
}

function fits(pose          , layout                , width        , height        )          {
  return getCorners(pose, layout).every(({ x, y }) => Math.abs(x) <= width / 2 - EDGE && Math.abs(y) <= height / 2 - EDGE);
}

function getSidewaysRoom(pose          , layout                , width        )         {
  const reach = Math.max(...getCorners({ ...pose, x: 0 }, layout).map(({ x }) => Math.abs(x)));
  return Math.max(0, width / 2 - EDGE - reach);
}
