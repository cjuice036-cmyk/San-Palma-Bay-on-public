export type NpcDialogueCategory =
  | 'chat'
  | 'greet'
  | 'carjack'
  | 'police'
  | 'panic'
  | 'hurt'
  | 'honk'
  | 'loud_noise'
  | 'argue'
  | 'rain_chat'
  | 'good_reply'
  | 'insult_angry'
  | 'fight_threat'
  | 'gun_draw'
  | 'police_insult_warn'
  | 'recover'
  | 'robber_secret'
  | 'robber_threat'
  | 'robber_grab'
  | 'robber_flee'
  | 'cashier_fear'
  | 'hero_praise'
  | 'chest_pain';

export type NpcVoiceTone = 'calm' | 'panicked' | 'police' | 'angry' | 'gangster';
export type NpcGender = 'male' | 'female';

export interface ActiveNpcSpeech {
  speakerId: number;
  speakerName: string;
  text: string;
  tone: NpcVoiceTone;
  worldX: number;
  worldY: number;
  worldZ: number;
  visible: boolean;
  durationSec: number;
  startedAt: number;
  fallbackAt: number;
  expiresAt: number;
  utteranceActive: boolean;
  voiceProfile?: 'marc' | 'miggy' | 'zach';
}

export interface ProjectedSpeechBubble {
  id: number;
  speakerName: string;
  text: string;
  tone: NpcVoiceTone;
  screenX: number; // 0..100 viewport %
  screenY: number; // 0..100 viewport %
  opacity: number;
}

const MALE_FIRST_NAMES = [
  'Marco',
  'Dante',
  'Rico',
  'Trevor',
  'Vance',
  'Leo',
  'Carlos',
  'Julian',
];

const FEMALE_FIRST_NAMES = [
  'Elena',
  'Sofia',
  'Maya',
  'Chloe',
  'Nadia',
  'Carmen',
  'Valerie',
  'Tessa',
];

export function getNpcSpeakerName(
  id: number,
  isPolice: boolean,
  gender: NpcGender = 'male',
): string {
  if (isPolice) {
    return `Officer ${(Math.abs(id) % 9) + 1}`;
  }
  const pool = gender === 'female' ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES;
  return pool[Math.abs(id) % pool.length];
}

const DIALOGUE_POOLS: Record<NpcDialogueCategory, string[]> = {
  chat: [
    'Sun is blazing out on Ocean Beach today.',
    'Watch the curbs—suspension shops make a fortune here.',
    'Did you see that red Banshee GT tear down the avenue?',
    'Coffee on the pier costs way too much, man.',
    'I swear everyone in San Palma drives like a fucking maniac.',
    'Great day to go for a swim out by the dock.',
    'Palm Boulevard traffic never sleeps.',
    'Looking for trouble, or just taking in the view?',
  ],
  greet: [
    'Hey! Good to see a friendly face around San Palma.',
    'What is up? Stay cool out there.',
    'You look like you run half this boardwalk!',
    'Careful around the cops—they have zero chill today.',
    'If you take my advice, hit the pier ramp at full throttle.',
    'Enjoying San Palma Bay? Best coast in the state!',
    'Yo, nice outfit. Keep out of trouble, alright?',
  ],
  carjack: [
    'Hey!! Get the fuck out of MY car, asshole!!',
    'Shit!! Somebody stop this motherfucker!!',
    'Are you fucking kidding me?! That is MY ride!!',
    'Asshole!! Watch the paint job!!',
    'Seriously?! Somebody call the cops on this fucker!!',
  ],
  police: [
    'SPPD! Pull the vehicle over right now!',
    'All units: suspect fleeing in San Palma Bay!',
    'Stop right there! Hands where I can see them!',
    'Freeze! Drop the weapon or we open fire!',
    'Officer on foot—engaging suspect now!',
    'You just made a huge mistake, pal!',
    'Cut the engine and step out of the vehicle!',
  ],
  panic: [
    'Oh shit!! Watch where you are driving, asshole!!',
    'Fuck!! Get off the sidewalk, you crazy bastard!!',
    'Shit, shit, shit!! Run!!',
    'What the fuck?! This maniac is out of control!!',
    'Look out!! Fucking lunatic!!',
  ],
  hurt: [
    'Fuck!! Ow, what did I ever do to you?!',
    'Shit!! My back!! You hit me, asshole!!',
    'Hey!! Somebody stop this fucking psycho!!',
    'Argh! Fuck, that hurt like hell!!',
  ],
  honk: [
    'Fuck off with that horn, asshole!!',
    'Shut the fuck up!! I am walking here!!',
    'Hey, quit leaning on the damn horn, asshole!',
    'Shit! Scared the hell out of me, jerkoff!',
    'Beep at somebody else, fuckhead!!',
  ],
  loud_noise: [
    'Fuck!! That exhaust is loud as shit!!',
    'Jesus—what the fuck was that noise?!',
    'Shit!! Slow down, asshole!!',
    'Asshole!! Trying to blow my eardrums out?!',
    'Fuck me, listen to those tires screaming!!',
    'What the hell—keep that loud shit off this block, asshole!',
  ],
  argue: [
    'Watch where the fuck you are walking, asshole!',
    'Open your fucking eyes before you bump into me!',
    'Fuck off and stay out of my space!',
    'Shit—watch it, man!',
    'You got a problem, asshole?! Keep moving!',
  ],
  rain_chat: [
    'Thank god I brought my umbrella for this downpour.',
    'Shit, this rain came out of nowhere!',
    'Storm clouds rolled right off the bay—stay dry!',
    'Forgot how slick these sidewalks get when it pours.',
  ],
  good_reply: [
    'Hey, appreciate that! Have a great day out here!',
    'Thanks, friend! Stay safe around San Palma.',
    'Much respect! Always nice meeting cool folks on the block.',
    'Haha, thanks! You are alright by me!',
    'Good looking out—take care of yourself!',
  ],
  insult_angry: [
    'Who the fuck do you think you are talking to, asshole?!',
    'Fuck you!! Say that shit to my face again!!',
    'Kiss my ass, motherfucker!! Mind your own business!!',
    'What the fuck is your problem, prick?! Keep walking!!',
    'Go fuck yourself, psycho!! Get out of my face!!',
  ],
  fight_threat: [
    'Oh, you want a piece of me?! Let’s throw hands right now!!',
    'Talk that shit one more time and I am knocking you out cold!!',
    'Alright, fucker!! Put your hands up, I am putting you to sleep!!',
    'You just picked the wrong person to run your mouth to!!',
    'I am gonna beat your ass into the pavement, asshole!!',
  ],
  gun_draw: [
    'Talk shit to ME?! Say hello to my piece, motherfucker!!',
    'You picked the WRONG day to fuck with me!! Eat lead!!',
    'Run your mouth now, asshole!! Let’s see how tough you are!!',
    'Stay right there!! Nobody talks to me like that and walks away!!',
  ],
  police_insult_warn: [
    'Watch your fucking mouth, citizen! One more word and you are in cuffs!',
    'Keep talking shit to a police officer and see where that gets you!',
    'Step back and shut your mouth before I arrest you right now!',
  ],
  recover: [
    'Ugh... fuck this city. I am calling my lawyer.',
    'Stay the fuck away from me, asshole!',
    'Shit... I am getting the hell out of here...',
    'What the fuck is wrong with people in this town?!',
  ],
  robber_secret: [
    'Just heading into the shop for a quick snack.',
    'Nice afternoon in San Palma. Nothing going on here.',
    'Just running a normal errand—catch you later.',
    'Great weather by the bay. Just browsing downtown.',
  ],
  robber_threat: [
    'EVERYBODY FREEZE! Empty the register into the bag NOW!',
    'Open that cash drawer, cashier! Move slow or I shoot!',
    'Hand over all the money in the till RIGHT NOW!!',
    'Put the cash and valuables on the counter—don’t test me!',
  ],
  robber_grab: [
    'Grabbing the cash and clearing the counter!',
    'Stuffing the loot in the bag—nobody move a muscle!',
    'Clean out the goods too—we are taking everything!',
  ],
  robber_flee: [
    'Got the money! Stay back or I open fire!',
    'Out of my way! Nobody follow me!',
    'Too easy! Time to disappear!',
  ],
  cashier_fear: [
    'Please don’t shoot! I am opening the register right now!',
    'Take all the money—just leave us alone!!',
    'Help! Somebody call SPPD, we are being robbed!',
  ],
  hero_praise: [
    'You stopped the robber!! Thank you so much!',
    'Whoa, you saved the store! Take that bounty!',
    'My hero! That thief almost cleaned us out!',
  ],
  chest_pain: [
    'Ughh... my chest...!!',
    'Ah!! Right in the heart... I can’t breathe...!',
    'Help... my chest hurts so bad...',
    'Ugh... need a medic... my heart...!',
  ],
};

export function pickNpcDialogue(
  category: NpcDialogueCategory,
  lastText?: string,
): string {
  const pool = DIALOGUE_POOLS[category];
  if (pool.length === 1) return pool[0];
  let idx = Math.floor(Math.random() * pool.length);
  if (pool[idx] === lastText) {
    idx = (idx + 1) % pool.length;
  }
  return pool[idx];
}

export interface ConversationScriptEntry {
  kind: 'chat' | 'rain' | 'argue';
  tone: NpcVoiceTone;
  lines: string[];
}

const CONVERSATION_SCRIPTS: ConversationScriptEntry[] = [
  {
    kind: 'chat',
    tone: 'calm',
    lines: [
      'Hey! How is your afternoon going?',
      'Not bad! Just heading down toward the boardwalk.',
      'Nice—save a shady bench by the pier!',
    ],
  },
  {
    kind: 'chat',
    tone: 'calm',
    lines: [
      'Did you see that red sports car tear past earlier?',
      'Yeah! Almost clipped the curb right next to me.',
      'Drivers in San Palma are out of their fucking minds today.',
    ],
  },
  {
    kind: 'chat',
    tone: 'calm',
    lines: [
      'This coastal heat is wild today, man.',
      'Tell me about it. Grabbing an iced drink on Palm Ave.',
      'Smart move—catch you later!',
    ],
  },
  {
    kind: 'chat',
    tone: 'calm',
    lines: [
      'Hear those sirens? SPPD has been busy since noon.',
      'Probably another joyrider boosting cars downtown.',
      'Just another Tuesday in San Palma Bay.',
    ],
  },
  {
    kind: 'chat',
    tone: 'calm',
    lines: [
      'Nice kicks! Where did you pick those up?',
      'Little shop two blocks east of Central.',
      'Gonna have to check that place out.',
    ],
  },
  {
    kind: 'chat',
    tone: 'calm',
    lines: [
      'Careful crossing the boulevard—traffic never slows down.',
      'No kidding, assholes run red lights every five minutes.',
    ],
  },
  {
    kind: 'rain',
    tone: 'calm',
    lines: [
      'Shit, this rain really picked up out of nowhere!',
      'Right? Glad I had my umbrella stashed in my bag.',
      'Hopefully it clears up before tonight.',
    ],
  },
  {
    kind: 'rain',
    tone: 'calm',
    lines: [
      'Watch the puddles by the curb—cars splash everywhere.',
      'Ugh, already soaked from the knees down.',
      'Stay dry out there, catch you later!',
    ],
  },
  {
    kind: 'argue',
    tone: 'angry',
    lines: [
      'Hey! Watch where the fuck you are walking, asshole!',
      'Me?! Open your fucking eyes and get out of my way!',
      'Screw you, man—keep walking!',
    ],
  },
  {
    kind: 'argue',
    tone: 'angry',
    lines: [
      'Shit! You almost knocked my phone out of my hand!',
      'Then stop blocking the whole damn sidewalk, asshole!',
      'Fuck off before I lose my patience!',
    ],
  },
  {
    kind: 'argue',
    tone: 'angry',
    lines: [
      'You got a problem, asshole?! You walked right into me!',
      'Yeah, my problem is idiots staring at the sky!',
      'Whatever—fuck you and have a nice day!',
    ],
  },
];

export function pickNpcConversationScript(
  lastIdx?: number,
  isRaining = false,
): {
  index: number;
  lines: string[];
  tone: NpcVoiceTone;
  kind: 'chat' | 'rain' | 'argue';
} {
  const candidates: number[] = [];
  for (let i = 0; i < CONVERSATION_SCRIPTS.length; i++) {
    const entry = CONVERSATION_SCRIPTS[i];
    if (!isRaining && entry.kind === 'rain') continue;
    if (isRaining && entry.kind === 'rain') {
      // Weight rain conversations higher during wet weather
      candidates.push(i, i, i);
    } else {
      candidates.push(i);
    }
  }
  let index = candidates[Math.floor(Math.random() * candidates.length)];
  if (index === lastIdx && candidates.length > 1) {
    index = (index + 1) % CONVERSATION_SCRIPTS.length;
    if (!isRaining && CONVERSATION_SCRIPTS[index].kind === 'rain') {
      index = 0;
    }
  }
  const picked = CONVERSATION_SCRIPTS[index];
  return {
    index,
    lines: picked.lines,
    tone: picked.tone,
    kind: picked.kind,
  };
}

export const PROTAGONIST_GANGSTER_LINES: Record<
  'marc' | 'miggy' | 'zach',
  {
    switchLines: string[];
    talkLines: string[];
    goodTalkLines: string[];
    shitTalkLines: string[];
    actionLines: string[];
    callReply: string;
  }
> = {
  marc: {
    switchLines: [
      'Coast is mine. Stay sharp.',
      'Back in control. Nobody moves on my block.',
      'Eyes open. We run Ocean Beach.',
    ],
    talkLines: [
      'Keep your head on a swivel. City is crawling with snakes.',
      'You need something handled, say the word and it is done.',
      'We do not back down for nobody out here.',
    ],
    goodTalkLines: [
      'Yo, what is good? Stay safe out here on Ocean Beach.',
      'Looking sharp today. Keep it cool on the boulevard.',
      'Respect. Watch out for crazy drivers out there.',
    ],
    shitTalkLines: [
      'Get the fuck out of my face before I drop you, asshole.',
      'Who dressed your dumb ass this morning? Keep moving.',
      'You look like straight trash, idiot. Get off my block.',
    ],
    actionLines: [
      'Out of the ride. Now.',
      'Wrong street, wrong day.',
      'My whip now. Beat it.',
    ],
    callReply: 'Locked in on Ocean Beach. Call the play and I handle the rest.',
  },
  miggy: {
    switchLines: [
      'Eastside is locked down. Who are we dropping?',
      'Heavy hitter on deck. Point me at the problem.',
      'Cold steel, no mercy. Let us work.',
    ],
    talkLines: [
      'Step wrong in Eastside Industrial and you do not walk out.',
      'Built for war, brother. Just give me a target.',
      'Talk is cheap. Lead does the talking.',
    ],
    goodTalkLines: [
      'Hey, you doing alright? Watch your step out here.',
      'Much respect. Stay out of trouble around Eastside.',
      'Good afternoon. Keep your head up out there.',
    ],
    shitTalkLines: [
      'What the fuck are you staring at, clown?',
      'Keep running your mouth and I will fold your ass right here, asshole.',
      'You smell like cheap beer and bad luck, bitch. Beat it.',
    ],
    actionLines: [
      'Step out before I drag you out.',
      'Move, fool. This car is mine.',
      'Should have stayed off my side of town.',
    ],
    callReply: 'Holding down Eastside Industrial. Need muscle, I am already loaded.',
  },
  zach: {
    switchLines: [
      'Uptown skyline is clear. Give me a target.',
      'Cold blood, clean shots. Let us move.',
      'I see everything from up here. Ready when you are.',
    ],
    talkLines: [
      'One clean shot is all it takes. Stay out of my crosshairs.',
      'Uptown looks quiet, but everybody up here has a price.',
      'Watch the corners. I never miss twice.',
    ],
    goodTalkLines: [
      'Hey, how is your day going? Nice breeze off the bay.',
      'Stay sharp out there. Hope San Palma is treating you well.',
      'Peace, friend. Enjoy the sunshine down on the coast.',
    ],
    shitTalkLines: [
      'Move your ugly ass off my sidewalk, idiot.',
      'Talk to me wrong and you will not walk home today, fucker.',
      'Nobody asked for your bullshit. Get lost, asshole.',
    ],
    actionLines: [
      'Keys. Now. Do not make this messy.',
      'Out of the seat before I count to one.',
      'Should have kept driving.',
    ],
    callReply: 'Watching Uptown Skyline. Switch to me when you want cold precision.',
  },
};

export function pickProtagonistLine(
  id: 'marc' | 'miggy' | 'zach',
  kind: 'switchLines' | 'talkLines' | 'goodTalkLines' | 'shitTalkLines' | 'actionLines',
): string {
  const list = PROTAGONIST_GANGSTER_LINES[id][kind];
  return list[Math.floor(Math.random() * list.length)];
}
