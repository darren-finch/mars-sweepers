# Voice recording script

Three characters speak in the story: you, your boss and Ledger. This is 65 short takes and 24 ad-libs, enough to cover every spoken line by mood.

The player and the boss are recorded and in the game. Ledger is made in code instead, in `tools/ledger-voice.js`, so his part below was not used. The final voice settings are in `tools/voice-dialogue.js`, not the Audacity ones below.

## How to record

- Read the real line for the meaning, then perform the gibberish with the same tune. The feeling matters, not the exact syllables.
- The game types 42 letters a second, so most lines last 1 to 2.5 seconds. Keep takes in that range.
- Do each take three times: normal, bigger, far too big. The third is usually the funny one.
- Leave a second of silence between takes, and record 5 seconds of empty room first.
- Avoid real words and names, and anything that imitates a real language or accent.
- Name files `who-mood-number.wav`, such as `boss-dismissive-3.wav`. Ad-libs are `boss-adlib-sigh.wav`.

Lines marked * are not in the game. They fill a mood up to five.

## You: tired, underpaid, still hoping

Sound: a mumbler who only opens their mouth properly when panicking.

### Fed up (`you-tired`)
Slumped, flat, running out of air.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | I'm tired of sweeping for $15 an hour. I want a promotion. | Muh blurda fweepin fo fiffa-bubba. Wubba *bromoshun*. |
| 2 | That's a little less than I was hoping for. | Dassa lidda bless den a wubba hobba. |
| 3 | I'm tired. But I wouldn't mind doing more for a bigger raise. | Mah blurd. Buh... wudda mibba mo fa bigga blaze. |
| 4 | I just cleaned that.* | Ah juffa *gleebed* dat. |
| 5 | Fine. I'll get the broom.* | Fuh. Gedda bloom. |

### Pleading (`you-pleading`)
Voice climbs, nearly a whine.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | Please. What would it take? | Pleeb. Wudda wudda *dake*? |
| 2 | Just a small raise?* | Jubba smobba blaze? |
| 3 | I'll do anything.* | Ah doobba *ebbyfing*. |
| 4 | Come on, I've been here for years.* | Gubbon, ah binna heeba *yeeeebs*. |
| 5 | Pretty please?* | Pwibby pleeeeb? |

### Alarmed (`you-alarmed`)
Sudden and loud. Step back from the microphone.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | Hey. HEY! | Heb. *HEBBA!* |
| 2 | Who are you?? | Hooba *YOOBA*?? |
| 3 | What is that?!* | Wubba *DAT*?! |
| 4 | Mars?!* | *MAHB*?! |
| 5 | Let me out!* | Lebba me *OWB*! |

### Confused (`you-confused`)
Slow, with the wheels turning. End higher than you began.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | I thought I was cleaning the site for one colony. | Ah fobba gleebin... *wubb* gobbony? |
| 2 | Um... no. | Ummmb... nuh. |
| 3 | The whole planet?* | Da *hobe* blannib? |
| 4 | With a toothbrush?* | Wibba... *toofbub*? |
| 5 | Is that legal?* | Izza dab... *leebo*? |

**Ad-libs:** long sigh, yawn, small grunt of effort, panicked gasp, "huh?", nervous laugh, defeated groan, quiet cheer that gives up halfway.

## Your boss: cheerful, important, not listening

Sound: big chest, wet lips, mouth full of sandwich. He has never been interrupted.

### Fake cheerful (`boss-cheerful`)
All smile, no warmth.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | Ah, good. When you're done here, there's one more room. | Aah, *gumb*. Wubba dumma heeba, wobba *mo* bloom. |
| 2 | It's a little bigger than this one. | Zabba liddle *bobba* dan dibba wob. |
| 3 | Great work, whoever you are.* | Gwabe wobb, hooba-dooba. |
| 4 | We're like a family here.* | Weeba lugga *fambly* heeb. |
| 5 | My door is always open.* | Mah dobba ohbay *ohbum*. |

### Dismissive (`boss-dismissive`)
Bored. Look at your watch while you say it.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | It's not in the budget right now. | Nobba inna *bubbet* ribe nub. |
| 2 | This is already a big upgrade. | Dibba ohbeddy *bigga* bubgabe. |
| 3 | No.* | Nub. |
| 4 | Put it in writing.* | Pubbit inna *wibing*. |
| 5 | I have a lunch.* | Ah hobba *lumb*. |

### Scheming (`boss-scheming`)
Lower, slower, leaning in. He just had an idea and it is bad for you.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | Actually there might be something you could do. | Ackshubby... mibba *sumfin* yooba doob. |
| 2 | But first you have to go to Mars. | Bub *fibst*... yabba go da *Mahb*. |
| 3 | There might be something for you. | Mibba sumfa... fo *yoob*. |
| 4 | You're going back to Mars. | Yubba gobba *babb*... da Mahb. |
| 5 | Sign here. Don't read it.* | Sibe heeb. Dobba *weeb* it. |

### Grand (`boss-grand`)
A speech to a huge crowd. There is no crowd.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | Congratulations! You cleaned an entire planet. | *Gumbwabbulayshubs!* Ya gleeba *entiba* blannib! |
| 2 | You're our new Super Senior Janitor. | Yooba noo *Sooba Seebya Jabbabob*. |
| 3 | And it comes with a huge raise. | Abba gumba wibba *HOOOBE* blaze. |
| 4 | $20 an hour. | *Twubby*... bobbas... a *bowber*. |
| 5 | A proud day for me personally.* | A *plowb* dabe fo *mee* bubbonably. |

**Ad-libs:** belly laugh, fake laugh that stops dead, throat clear, coffee slurp with "aah", thinking hum, "tut tut", impatient grunt, satisfied sigh.

## Ledger: loves helping you, worries about you, says so

Sound: a bright, quick customer-service voice. Clip each syllable and leave tiny gaps. **He never sounds mean.** He delivers insults as though they were good news.

### Helpful (`ledger-helpful`)
Bouncing, smiling, a bit too loud.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | I'm Ledger, your friendly assistant from BCI! | Bip! Ima *Lebba*, yobba fwenly assibib! |
| 2 | I'm here to help you clean the planet of Mars. | Eema heeb da *hebb* ya gleeb da blannib! |
| 3 | Guess we better get started! | Gebba bebba geb *stabbib*! |
| 4 | Let's go collect that promotion. | Lebba go gobbeck da *bromo-bip*! |
| 5 | Good morning! | Gooba *mobbib*! |

### Cheerful insult (`ledger-insult`)
Start as a compliment. Drop the insult without changing your smile.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | Well that sucks almost as much as your career choice, my friend! | Webba dabba *sub* obbo mubba yo *gabeeba* chobe, ma fwemb! |
| 2 | He's a really slow janitor. Probably better suited for management. | Heeba weeby *slobe* jabbib. Bobba bebba fo *mabba-bip*. |
| 3 | You've cleaned almost none of it! That's what I admire. | Ya gleeba obbo *nubb*! Dabba wub I *abmibe*! |
| 4 | I have wheels, and you have such a good broom face. | I habba *weebs*, yooba subba goob *bloom fabe*! |
| 5 | Some people clean one room their whole career. You should have been one of them. | Subba beebo gleeb *wub* bloom. Shubba bim *yoob*! |

### Know-it-all (`ledger-smug`)
Sing-song correction, going up at the end.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | Yes, that's correct! | Yeb, dabba *gobbeck*! |
| 2 | You weren't aware the blueprints cover the entire planet? | Yooba *wobbent* awabe... da bloobibs gobba *entibe* blannib? |
| 3 | I know, because I read the sign you walked past. | I *nobe*, cobba I *webb* da sibe. |
| 4 | I made a form for that. | I mabe a *fomb* fo dab. |
| 5 | I'm not comparing. I am taking notes. | I nobba gombabing. I tabba *nobes*. |

### Deadpan (`ledger-deadpan`)
Flat and even. No smile at all.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | It was not in the budget. Mars was. | Nobba inna bubbib. *Mahb* wub. |
| 2 | I'll stay here. Somebody has to file this. | I stabe heeb. Subba habba *fibe* dib. |
| 3 | Nothing else has changed. | Nubba ebb habba *chabe*. |
| 4 | It's the same coffee. | Dabba sabe *gobbee*. |
| 5 | I waved at you. For eleven seconds. | I wabe at yoob. Fo *ebebbin* sebbobs. |

### Nearly proud (`ledger-proud`)
Softer and slower. He is surprised to mean it.

| # | Meaning | Gibberish |
|---|---|---|
| 1 | The planet is clean and the rocket is ready. | Da blannib... izza *gleeb*. Da wobbib weddy. |
| 2 | Welcome back, Super Senior Janitor. | Webbub babb, *Sooba Seebya* Jabbib. |
| 3 | I put your name on the form too. | I pubba yo *nabe* onna fomb. |
| 4 | I've started looking at you with something close to respect. | I stabba lubbin yoob... wibba *webbeck*. |
| 5 | It's spotless. I keep going outside to look at it. | Izza *spobbless*. I geeba gobe owbside. |

**Ad-libs:** happy "bip!", disappointed descending "boooop", tiny giggle, processing hum "bip-bip-bip", fake cough, gasp of delight, "tsk", little tune while he files something.

## Audacity settings

These are starting points to tune by ear. Apply effects in the order listed. Menus are for Audacity 3; names can move in other versions.

### Everyone first

Record in mono at 48,000 Hz, peaking around -12 to -6 dB.

1. **Noise Reduction**, only if you hear hiss. Select the empty room, choose Get Noise Profile, then select everything: 12 dB, sensitivity 6, smoothing 3.
2. **High-Pass Filter:** 80 Hz, 12 dB per octave.
3. **Compressor:** threshold -18 dB, ratio 4:1.

### You

| Effect | Setting |
|---|---|
| Change Speed and Pitch | Speed multiplier 1.15 (about 2.4 semitones up). Perform a little slowly to make up for it |
| Bass and Treble | Bass -3 dB, treble +2 dB |

### Your boss

| Effect | Setting |
|---|---|
| Change Speed and Pitch | Speed multiplier 0.85 (about 2.8 semitones down). Perform quickly to make up for it |
| Bass and Treble | Bass +4 dB, treble -2 dB |

### Ledger

| Effect | Setting |
|---|---|
| Change Pitch | +4 semitones, high quality on. His speed stays the same |
| High-Pass Filter | 300 Hz, 12 dB per octave |
| Low-Pass Filter | 6,000 Hz, 12 dB per octave |
| Nyquist Prompt (Tools menu) | Paste the line below. It adds the robot buzz |
| Echo | Delay 0.02 s, decay 0.3. A small metal body |

```lisp
(sum (mult 0.75 *track*) (mult 0.35 *track* (hzosc 70)))
```

For more robot, raise 0.35 and lower 0.75. For more friendly, do the opposite. Stop before the smile disappears from his voice.

### Everyone last

1. **Normalize:** remove DC offset, peak -1 dB.
2. Trim silence, leaving about 0.03 s at each end.
3. Select the takes, label them, and use **Export Audio** with multiple files, as mono 48,000 Hz WAV.

Save each chain in the **Macro Manager**, so every take gets the same voice. Keep the untouched recordings too.

**For extra comedy:** raise or lower one word in a line by 3 to 5 semitones with Change Pitch, or cut the end of a word off dead.

## Every spoken story line, in order

| Scene | Who | Line | Mood |
|---|---|---|---|
| Opening | Boss | Ah, good. When you're done here, there's one more room. | Fake cheerful |
| | Boss | It's a little bigger than this one. | Fake cheerful |
| | You | I'm tired of sweeping for $15 an hour. I want a promotion. | Fed up |
| | Boss | It's not in the budget right now. | Dismissive |
| | You | Please. What would it take? | Pleading |
| | Boss | Actually there might be something you could do. But first you have to go to Mars. | Scheming |
| | You | Hey. HEY! | Alarmed |
| | You | Who are you?? | Alarmed |
| | Ledger | I'm Ledger, your friendly assistant from BCI! I'm here to help you clean the planet of Mars. | Helpful |
| | You | I thought I was cleaning the site for one colony. | Confused |
| | Ledger | Yes that's correct! You weren't aware the colony blueprints cover the entire planet? | Know-it-all |
| | You | Um... no. | Confused |
| | Ledger | Well that sucks almost as much as your career choice my friend! Guess we better get started! | Cheerful insult |
| Joining a world | Ledger | Welcome to the host's janitor crew. Your boss needs a lot of help. | Helpful |
| | Ledger | He's a really slow janitor. Probably better suited for management. | Cheerful insult |
| Briefing | Ledger | From the top, then. You swept rooms at BCI for $15 an hour and asked for a promotion. | Know-it-all |
| | Ledger | It was not in the budget. Mars was. So the boss sent you here. | Deadpan |
| | Ledger | The site is one colony. The blueprints for it cover the whole planet, so that is what we clean. | Deadpan |
| | Ledger | Finish every region, build the Earth rocket, and we can go and collect that promotion. | Helpful |
| Rocket | Ledger | She's ready. The planet isn't. She flies when every region is clean. | Deadpan |
| | Ledger | The planet is clean and the rocket is ready. Let's go collect that promotion. | Nearly proud |
| Home | Ledger | I'll stay here. Somebody has to file this. | Deadpan |
| | Boss | Congratulations! You cleaned an entire planet. | Grand |
| | Boss | You're our new Super Senior Janitor. | Grand |
| | Boss | And it comes with a huge raise. $20 an hour. | Grand |
| | You | That's a little less than I was hoping for. | Fed up |
| | You | I'm tired. But I wouldn't mind doing more for a bigger raise. | Fed up |
| | Boss | This is already a big upgrade. But there might be something for you. You're going back to Mars. | Dismissive, then scheming |
| | Ledger | Welcome back, Super Senior Janitor. Nothing else has changed. | Nearly proud, then deadpan |
| Crew at launch | Ledger | There goes your boss, off to be promoted for something you helped with. | Cheerful insult |
| | Ledger | I put your name on the form too. It is under "other". | Nearly proud, then deadpan |

Ledger's 29 walk-up jokes in `src/data/story.js` and his written memos use the same five moods, so they need no extra takes. The survey crew's logs are text only.
