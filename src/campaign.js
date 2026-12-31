export const volumes=[
["The Runaway Trophy",10,"Catch the cup before it crowns itself."],
["After Hours",12,"Trace a missing trophy through the docks."],
["Most Wanted",13,"Clear your name. Beat the badge."],
["Kingdom Come",14,"Take the karts through Duchess’s castle."],
["Legends Never Brake",15,"Bring the first champion back for one last race."],
].map(([title,prize,hook])=>({title,prize,hook}))
// These course IDs are used for the dialogue sets. Street events own their physics.
export const continuation=[
  {
    "title": "The empty case",
    "track": 7,
    "cast": [
      10,
      12
    ],
    "stop": "Dockyard",
    "discipline": "sprint",
    "target": 1,
    "stat": "cleanRun",
    "count": 1,
    "goal": "Clear every gate without a crash",
    "intro": [
      [
        0,
        "I pulled the batteries myself. So who drove off with our trophy?",
        3
      ],
      [
        1,
        "Black van. Dented door. Nearly flattened my toolbox.",
        2
      ],
      [
        0,
        "Diesel, I need something faster than a kart.",
        1
      ],
      [
        1,
        "Take your pick. Follow the lights through the docks.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "You’re letting me borrow this?",
        3
      ],
      [
        1,
        "I’m coming with you. That was my good toolbox.",
        1
      ]
    ]
  },
  {
    "title": "Tail lights",
    "track": 2,
    "cast": [
      10,
      12
    ],
    "stop": "East Loop",
    "discipline": "highway",
    "target": 650,
    "stat": "near",
    "count": 3,
    "goal": "Make 3 close passes",
    "intro": [
      [
        0,
        "I can see the van! Left lane, under the bridge.",
        4
      ],
      [
        1,
        "Keep your eyes on the traffic. One scratch and we’re walking.",
        1
      ]
    ],
    "outro": [
      [
        0,
        "Lost him at the fork.",
        1
      ],
      [
        1,
        "You caught his plate. Wait. That’s MY plate.",
        2
      ]
    ]
  },
  {
    "title": "Wrong plates",
    "track": 1,
    "cast": [
      10,
      13
    ],
    "stop": "Neon Quay",
    "discipline": "pursuit",
    "target": 1,
    "stat": "hits",
    "count": 1,
    "goal": "Score a takedown",
    "intro": [
      [
        0,
        "Officer, someone copied our plates!",
        4
      ],
      [
        1,
        "And I suppose the trophy drove away by itself?",
        3
      ],
      [
        0,
        "Actually, the first time… yeah.",
        1
      ]
    ],
    "outro": [
      [
        0,
        "Is he still behind us?",
        3
      ],
      [
        1,
        "I can hear you on the scanner, you know.",
        1
      ]
    ]
  },
  {
    "title": "Last flight",
    "track": 11,
    "cast": [
      10,
      12
    ],
    "stop": "Airstrip",
    "discipline": "drag",
    "target": 0,
    "stat": "perfect",
    "count": 2,
    "goal": "Nail 2 perfect shifts",
    "intro": [
      [
        1,
        "The night crew knows where the van went.",
        2
      ],
      [
        0,
        "Let me guess. They’ll tell us if we win a race.",
        1
      ],
      [
        1,
        "They’ll tell us for free. The race is for my toolbox.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "There’s a ferry pass in here. Pier nine.",
        1
      ],
      [
        1,
        "And my ten millimeter socket! I’ve been looking for that for years.",
        4
      ]
    ]
  },
  {
    "title": "Pier nine",
    "track": 1,
    "cast": [
      10,
      12
    ],
    "stop": "Ferry Run",
    "discipline": "sprint",
    "target": 2,
    "stat": "cleanRun",
    "count": 1,
    "goal": "Keep the paint clean",
    "intro": [
      [
        0,
        "Last boat leaves in a minute. Can we make it?",
        3
      ],
      [
        1,
        "I know a shortcut. You might want to fold the mirrors in.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "There’s the van. Empty. They left a little velvet pillow.",
        2
      ],
      [
        1,
        "That crest is from the castle. I used to service their drawbridge.",
        1
      ]
    ]
  },
  {
    "title": "All units",
    "track": 1,
    "cast": [
      12,
      13
    ],
    "stop": "West Port",
    "discipline": "pursuit",
    "target": 2,
    "stat": "near",
    "count": 3,
    "goal": "Make 3 close passes",
    "intro": [
      [
        0,
        "Rex, pull up the photo from the toll booth.",
        2
      ],
      [
        1,
        "It’s your plate, Diesel. What am I missing?",
        3
      ],
      [
        0,
        "The driver. You think my ears fit in that van?",
        3
      ]
    ],
    "outro": [
      [
        0,
        "Zoom in. See the crown on the jacket?",
        3
      ],
      [
        1,
        "I owe you an apology. And apparently a new mirror.",
        2
      ]
    ]
  },
  {
    "title": "Check the tape",
    "track": 7,
    "cast": [
      10,
      13
    ],
    "stop": "Hangar 6",
    "discipline": "drag",
    "target": 1,
    "stat": "perfect",
    "count": 3,
    "goal": "Nail 3 perfect shifts",
    "intro": [
      [
        0,
        "Run that camera back. The cup’s on a luggage cart!",
        4
      ],
      [
        1,
        "Follow that baggage tractor to the runway. I’ll clear the strip.",
        2
      ]
    ],
    "outro": [
      [
        1,
        "Royal courier service. Why would a duchess steal a trophy?",
        3
      ],
      [
        0,
        "Let’s ask her. She’s two exits ahead.",
        1
      ]
    ]
  },
  {
    "title": "Crown express",
    "track": 2,
    "cast": [
      10,
      12
    ],
    "stop": "Northbound",
    "discipline": "highway",
    "target": 1150,
    "stat": "near",
    "count": 5,
    "goal": "Make 5 close passes",
    "intro": [
      [
        0,
        "I see the crest! It’s a delivery truck.",
        4
      ],
      [
        1,
        "Get close enough to read the shipping label. Then back off.",
        1
      ]
    ],
    "outro": [
      [
        0,
        "It says, return to the original winner.",
        1
      ],
      [
        1,
        "I thought Atlas retired. Why does he want the cup back?",
        3
      ]
    ]
  },
  {
    "title": "Crossed wires",
    "track": 1,
    "cast": [
      10,
      13
    ],
    "stop": "The Narrows",
    "discipline": "pursuit",
    "target": 3,
    "stat": "hits",
    "count": 3,
    "goal": "Score 3 takedowns",
    "intro": [
      [
        0,
        "Rex! Didn’t you call off the chase?",
        3
      ],
      [
        1,
        "I did. The ferry’s blocking my radio. Shake them at the warehouses.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "Got the cup off the truck! Your patrol cars are pretty slow, by the way.",
        4
      ],
      [
        1,
        "Slow? Meet me on the closed course. I’ll give you a run for your money.",
        1
      ]
    ]
  },
  {
    "title": "Off the clock",
    "track": 1,
    "cast": [
      10,
      13
    ],
    "stop": "The Duel",
    "discipline": "duel",
    "target": 1,
    "stat": "margin",
    "count": 1,
    "goal": "Win by a full second",
    "intro": [
      [
        0,
        "No siren, no shortcuts. Just us.",
        2
      ],
      [
        1,
        "You’re on. Loser carries the trophy all the way up the castle steps.",
        1
      ]
    ],
    "outro": [
      [
        0,
        "Want a hand with the cup, officer?",
        3
      ],
      [
        1,
        "I’m fine. How many more steps?",
        3
      ],
      [
        0,
        "We haven’t made it to the stairs yet.",
        1
      ]
    ]
  },
  {
    "title": "The invitation",
    "track": 3,
    "cast": [
      10,
      14
    ],
    "stop": "Castle Gate",
    "discipline": "kart",
    "target": 1,
    "stat": "slides",
    "count": 4,
    "goal": "Release 4 drift boosts",
    "intro": [
      [
        0,
        "Next time you borrow our trophy, leave a note.",
        1
      ],
      [
        1,
        "I did! It was tucked under the batteries.",
        4
      ],
      [
        0,
        "Oh. We should probably call Orbit.",
        1
      ]
    ],
    "outro": [
      [
        0,
        "Why send it to Atlas?",
        3
      ],
      [
        1,
        "His name is missing from the cup. Come and see.",
        1
      ]
    ]
  },
  {
    "title": "Heads up",
    "track": 9,
    "cast": [
      13,
      14
    ],
    "stop": "Boulder Run",
    "discipline": "kart",
    "target": 2,
    "stat": "clean",
    "count": 3,
    "goal": "Time 3 clean drift exits",
    "intro": [
      [
        0,
        "Any reason the hillside’s moving?",
        3
      ],
      [
        1,
        "The castle’s defenses. The stones roll on a timer.",
        1
      ],
      [
        0,
        "A timer would have been a nice thing to mention sooner.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "Found an old starting grid under the moss.",
        1
      ],
      [
        1,
        "That was his favorite corner. He took it on two wheels.",
        2
      ]
    ]
  },
  {
    "title": "The clock tower",
    "track": 7,
    "cast": [
      12,
      14
    ],
    "stop": "Pendulum Row",
    "discipline": "kart",
    "target": 2,
    "stat": "pads",
    "count": 5,
    "goal": "Hit 5 boost strips",
    "intro": [
      [
        0,
        "Duchess, the clock hands are on the road.",
        1
      ],
      [
        1,
        "Grandfather wanted the drivers to know their lap times.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "I can fix the clock.",
        2
      ],
      [
        1,
        "Please do. Lunch has been at midnight for a week.",
        1
      ]
    ]
  },
  {
    "title": "Mind the moat",
    "track": 10,
    "cast": [
      14,
      10
    ],
    "stop": "Drawbridge",
    "discipline": "kart",
    "target": 2,
    "stat": "tricks",
    "count": 2,
    "goal": "Land 2 tricks",
    "intro": [
      [
        0,
        "The bridge is rising. Stay in the middle!",
        4
      ],
      [
        1,
        "What happens if I miss?",
        3
      ],
      [
        0,
        "You’ll meet the carp. They’re very friendly.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "I found a nameplate down by the water.",
        1
      ],
      [
        1,
        "Atlas. First champion. I knew he won that race.",
        2
      ]
    ]
  },
  {
    "title": "A royal favor",
    "track": 3,
    "cast": [
      10,
      14
    ],
    "stop": "Crown Keep",
    "discipline": "kart",
    "target": 3,
    "stat": "rival",
    "count": 1,
    "goal": "Beat Duchess to the line",
    "intro": [
      [
        0,
        "So who took his name off the cup?",
        3
      ],
      [
        1,
        "He did. He gave up his win to help the last driver home.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "We’re putting it back.",
        2
      ],
      [
        1,
        "Then you’ll need to catch him first. I’m coming with you.",
        1
      ]
    ]
  },
  {
    "title": "Out of retirement",
    "track": 0,
    "cast": [
      14,
      15
    ],
    "stop": "Old Summit",
    "discipline": "kart",
    "target": 1,
    "stat": "clean",
    "count": 4,
    "goal": "Time 4 clean drift exits",
    "intro": [
      [
        0,
        "You kept your old kart.",
        2
      ],
      [
        1,
        "I use it to get the paper.",
        1
      ],
      [
        0,
        "The paper’s two blocks away.",
        2
      ],
      [
        1,
        "I take the long way.",
        1
      ]
    ],
    "outro": [
      [
        0,
        "Race with us one more time, Atlas.",
        1
      ],
      [
        1,
        "One condition. We take my route.",
        2
      ]
    ]
  },
  {
    "title": "Glass channel",
    "track": 8,
    "cast": [
      10,
      15
    ],
    "stop": "Glass Run",
    "discipline": "kart",
    "target": 2,
    "stat": "surfs",
    "count": 2,
    "goal": "Catch 2 wakes or line boosts",
    "intro": [
      [
        0,
        "Is it true you stopped a lap from the finish?",
        3
      ],
      [
        1,
        "A kid had a broken axle. Everybody else was too busy winning.",
        2
      ]
    ],
    "outro": [
      [
        0,
        "Did he make it home?",
        3
      ],
      [
        1,
        "He opened a garage. Big fellow. Excellent with drawbridges.",
        1
      ]
    ]
  },
  {
    "title": "Old friends",
    "track": 5,
    "cast": [
      12,
      15
    ],
    "stop": "Ashfall",
    "discipline": "kart",
    "target": 3,
    "stat": "rival",
    "count": 1,
    "goal": "Finish ahead of Atlas",
    "intro": [
      [
        0,
        "You still owe me that rematch, big guy.",
        2
      ],
      [
        1,
        "You still owe me a ten millimeter socket.",
        1
      ]
    ],
    "outro": [
      [
        0,
        "You remember the socket?",
        3
      ],
      [
        1,
        "I remember you pushing that kart the last mile yourself.",
        2
      ]
    ]
  },
  {
    "title": "The long way",
    "track": 11,
    "cast": [
      14,
      15
    ],
    "stop": "Cloud Circuit",
    "discipline": "kart",
    "target": 3,
    "stat": "tricks",
    "count": 3,
    "goal": "Land 3 tricks",
    "intro": [
      [
        0,
        "You can see the stadium from here.",
        1
      ],
      [
        1,
        "Is that whole crowd waiting for us?",
        3
      ],
      [
        0,
        "They’ve been waiting twenty years for this finish.",
        1
      ]
    ],
    "outro": [
      [
        1,
        "I’d forgotten what that sounds like.",
        2
      ],
      [
        0,
        "They’re chanting your name. Try waving.",
        1
      ]
    ]
  },
  {
    "title": "One more lap",
    "track": 1,
    "cast": [
      10,
      15
    ],
    "stop": "Trophy Island",
    "discipline": "kart",
    "target": 4,
    "stat": "rival",
    "count": 1,
    "goal": "Beat Atlas on Trophy Island",
    "intro": [
      [
        0,
        "We put your name back on the trophy.",
        2
      ],
      [
        1,
        "You know, I think there’s room for one more name.",
        1
      ],
      [
        0,
        "You’ll have to catch me first.",
        2
      ]
    ],
    "outro": [
      [
        1,
        "Everybody made it home this time.",
        1
      ],
      [
        0,
        "And the trophy’s still here. You took the batteries out, right?",
        3
      ],
      [
        1,
        "Of course. Why?",
        3
      ],
      [
        0,
        "It just started the engine.",
        2
      ]
    ]
  }
]
export const airstrip=[
 ['Flight school','Miso','Stick the launch'],
 ['Second wind','Diesel','Time your upshifts'],
 ['Blue lights','Rex','Save nitro for third'],
 ['Royal flush','Duchess','Hit the green twice'],
 ['Last call','Atlas','Win the final set'],
]
export const isStreetRace=e=>!!e?.discipline && e.discipline!=='kart'
export const volumeOf=i=>Math.floor(i/5)
export const stampName=i=>(volumeOf(i)+1)+' · '+(i%5+1)+'/5'
