# Sticky Fingers: game spec

**Status:** built, waiting for a playtest. **Slug:** `sticky-fingers`. **By:** Spencer.
**Players:** 1–6 plus bots, best at 4. **Length:** about 5 minutes per round, 20 minutes at 4 players (an estimate; check it in playtests).
**Tagline:** One burglar, a dark museum, and guards who can only see what they shine a light on.

Read the repo's `CLAUDE.md` first; its rules apply. Items marked **[default]** are the spec author's choices, not Spencer's: change them if playtesting says so. Everything else was agreed with Spencer; ask before changing it.

## The idea
One player is the burglar. Their phone shows the whole museum and every guard in it. Everyone else is a guard on the TV, which shows a museum from above in the dark, lit only by their flashlights. Everyone moves live with a joystick. The burglar has jobs to finish and a way out to reach; the guards have to find them, chase them and tackle them. There are no guns. Everyone gets a turn as the burglar, and the best heist wins.

**What must feel right**
1. **The guards have to talk.** The game never tells them how the heist is going. They find out by looking, then telling each other.
2. **Hide, get spotted, run.** Long quiet stretches break into sudden chases, and slipping round a corner really does lose a guard.
3. **Camping never works**, for either side.
4. **Anyone can play it.** One stick and two or three buttons.

## Seeing in the dark
This is the core of the game, so build it first.
- The TV shows the floor plan dimly at all times. Everything else is hidden unless a flashlight touches it. Walls and closed doors block light.
- The burglar appears on the TV only while a light is on them.
- **Objects show the state they were last seen in.** When a fuse box is cut or a painting taken, *nothing changes on the TV* until a guard's light falls on it. Then it updates: sparks from a dead box, a pale empty rectangle on the wall. "This one's gone! They're near the café!"
- **No progress bar, no counter, no sound, no hint** for a finished job. Don't even show how long ago something was last checked. Keeping track is the guards' job.
- The server enforces this. The TV never receives the burglar's position while unlit, or a job's true state before it's seen. The TV gets only the last-seen version.

**Other clues, on the TV:**
- **Noise:** running leaves ripples where the burglar was. Sneaking is silent.
- **Heartbeat:** a guard's marker pulses when the burglar is within about 5 tiles, light or not. It gives no direction.

## The heist
Before each round, positions are drawn at random from many fixed candidate spots on the map. Everyone can see where all of them are.

1. **Cut 2 fuse boxes.** The display cases are electrified until two are cut. Any two will do.
2. **Steal 3 pieces of art.** Any three.
3. **Get out.** When the last job is done, **the alarm goes off**: red lights, klaxon, and every exit opens. The guards now know it's the endgame, though not which exit. It's a mad dash.

| | How many appear | Time to do |
|---|---|---|
| Fuse boxes | 4, or guards + 1 if that's more | Hold for 3 seconds |
| Art | 6, or guards + 2 if that's more | Hold for 4 seconds |
| Exits | guards + 1, spread around the walls | Hold for 2 seconds, after the alarm only |

Counts scale so that **there are always more spots than guards**; one guard per spot can never cover everything. Interrupted jobs keep their progress. A half-finished job looks untouched **[default]**.

A round lasts at most **4 minutes [default]**. The TV shows the clock. If it runs out, the heist fails and the burglar keeps the points for what they finished.

## The burglar
- **Move:** push the stick a little to sneak, fully to run. Running is the same speed as a guard's normal speed, and makes noise.
- **Three lives.** When caught, they vanish in a puff of smoke and reappear from the vent furthest from the guards. For 3 seconds they can't be caught and move 40% faster **[default numbers]**. Finished jobs stay finished. Losing the third life ends the round.
- The TV doesn't show which vent they came from.
- **The sack:** from *behind* a guard, within one tile, pull a sack over their head. The guard stumbles about with their light out until a teammate touches them, or for 10 seconds. It makes noise, needs 15 seconds before it can be used again, and a freed guard can't be sacked for 5 seconds. Knocking out guards isn't an objective and scores nothing: it's for escapes and for fun.

**One tool, chosen before the round:**

| Tool | What it does |
|---|---|
| **Smoke Bomb** (2 uses) | A cloud that blocks light for 5 seconds |
| **Decoy** (3 uses) | Fake running noise that moves off in the direction you throw it |
| **Statue** | Stand on an empty plinth and pose. You look like any other statue, even in a light |

**Statue is the star tool, so make it sing.** Guards in the light see a normal statue, with one tiny wobble every few seconds. The real clue is remembering that the plinth was empty. The guards get no chase boost and no heartbeat from it. A guard may tackle any statue: tackle a real one and it topples, everyone hears, and they sit there embarrassed for 2 seconds. To the TV, the burglar must arrive as an ordinary statue, or the data gives it away.

## The guards
- All guards move at the same speed.
- **Wind-up flashlight:** it charges as you walk and fades when you stand still: full to nothing in about 6 seconds, and back in about 2 **[default]**. Standing guard is standing in the dark.
- The light points where you're heading. Hold the **Light** button to lock its direction while you move.
- **The chase boost:** while *your own* light is on the burglar, you run **30% faster**. Break line of sight and the guard drops back to normal half a second later. That's how the burglar escapes: corners, doors and smoke.
- **Tackle:** a short lunge of about 1.5 tiles. Hit the burglar and they lose a life. Miss and you're on the floor for a second, so timing matters. Simply touching the burglar does nothing.

**One tool each, chosen before the round, no duplicates [default]:**

| Tool | What it does |
|---|---|
| **Big Beam** | A longer, narrower light. Spot them, and get the boost, from further away |
| **Taser** | A tackle at range (about 4 tiles), then 20 seconds to recharge. **Hits whoever is in the way**: a guard is stunned for 3 seconds, twitching |
| **Dog** | Trots beside you. When you cross the burglar's trail from the last 10 seconds, it strains the way they went |
| **Motion Sensor** | Put it down, pick it up again. It beeps and flashes on the TV when the burglar passes, but not for guards |
| **Keys** | Lock the nearest door for 15 seconds. Nobody can use it, though the burglar can pick it in 4 noisy seconds. Only one door can be locked at a time in the whole museum |

Guards choose together with the choices visible, so they can plan. 20 seconds to pick, then at random.

## Winning
Everyone plays the burglar once, in random order.

| Heist points **[default numbers]** | |
|---|---|
| Each fuse box | 1 |
| Each piece of art | 2 |
| Escaping | 3 |
| Each life left, if you escaped | 1 |

The best heist wins the game. Ties go to whoever made more catches as a guard, then to the faster heist. That gives guards a personal reason to stop everyone else.

**After each round, the replay:** the TV plays the whole heist in about 15 seconds with the lights on, showing the burglar's route and every time a guard walked right past them **[default]**. This is the moment people shout at each other, so give it room. The VIP taps Next.

**Ending:** a "Wanted" poster for the winner, the ranking, and awards such as Most Statues Tackled, Own Goal (tasered a friend) and Closest Shave. Phones show Play again and `PARTY.backButton()`.

## Maps
Build two, both museums, each fitting the TV in one view with no scrolling (about 40×22 tiles).
1. **The Old Museum:** grand symmetrical halls, columns, side galleries and lots of doors. Easy to lose someone round a corner.
2. **The Modern Museum:** open plan, odd angles, big installations, and **glass walls that let light through but not people**. You get seen from further away, but not reached.

Rules for any map:
- It's a data file: walls, doors, glass, plinths and candidate spots for fuse boxes, art, exits, vents and starts. New maps need no code.
- At least 8 fuse spots, 12 art spots, 8 exits and 8 vents.
- Every room has at least two ways out. No dead ends longer than a few tiles. Loops everywhere.
- Locking any one door must never cut off part of the map.
- Some plinths start empty, some hold statues.

The VIP picks a map, or random. One game uses one map throughout, so every burglar gets the same museum, but the spots change each round.

## Controls

**Guard's phone.** Guards watch the TV, so it must work without looking.
- The entire left half is a floating joystick: it appears wherever your thumb lands.
- The right side has one big **Tackle** button, a **Tool** button and a smaller **Light** button. Generous touch areas; nothing else to press by accident.
- Your colour and name, light charge and tool recharge.

**Burglar's phone.** The museum fills the screen and follows the burglar, with the same controls **semi-transparent on top**.
- They see every guard, flashlight cone, tool on the floor, job and true state. Arrows at the edges point to guards, and a small overview shows the full map.
- Buttons: **Do job** (appears when near one), **Sack** (lights up when it would work) and **Tool**.
- Best in landscape, but portrait must work too. Prevent zooming, scrolling and text selection, and handle a phone turned mid-round.
- Before the round, tell the burglar to turn their screen away. It's an honour rule.

**Make the phone controls good enough that nobody wants a controller.** Test with real thumbs: dead zone, full-speed threshold, a stick that drifts with the thumb, and several touches at once.

**Game controllers** also work for guards, with `pads.js`: left stick, A tackle, X tool, right trigger light. The burglar always uses a phone, because the TV is public. So let someone who joined on their phone also claim a controller by pressing A, and use whichever moves **[default]**. A controller with no phone plays as a guard only. Set `"controllers": true`.

## Bots
Bots are essential: they make the game playable and testable with any number of people.
- **Always at least three guards.** Bots fill the gaps: one human burglar faces three bots, and two people get two bot guards.
- **Modes (VIP):** *Take turns* (default) or *Team up*, where a bot is the burglar and every person is a guard. Team up is a single round that the guards win by using up the burglar's lives or the clock.
- **Easy, Normal and Mean.**
- **Bots play fair.** A guard bot knows only what the TV shows, and a burglar bot only what the burglar's phone shows. Give each the same filtered view a person would get.
- Guard bots patrol the spots seen least recently, investigate ripples, split up, chase, cut off escapes, tackle and free sacked friends. When they find something, they say so in a speech bubble ("Fuse box is dead!"), because they can't talk.
- Burglar bots choose jobs away from guards, sneak when close, break line of sight, use their tool, and mix up their choices.
- If a player disconnects, a bot takes over until they're back.

## How it runs
- The **server runs the simulation** at 30 steps a second. Phones send only stick and button state. The TV and burglar's phone receive separate filtered snapshots about 20 times a second and smooth between them.
- This is a deliberate choice over running the simulation in the TV page, which `CLAUDE.md` suggests for fast games: here the TV must not know where the burglar is.
- Measure lag on the live site early, over Wi-Fi. If the burglar's own movement feels slow, predict it on their phone and correct it from the server.
- Keep the simulation a pure module with a seeded random generator and no timers, so tests and bots can run it at any speed.
- Stop the loop in the lobby and when the room closes.

## Look and sound
- Stylish cartoon heist: deep blues, warm yellow light cones, chunky characters seen from above with readable hats. Guards have strong colours *and* different hats. The burglar has a striped top and a sack that fills with loot.
- The art on the walls is original and funny. Don't parody recognisable modern works.
- Tiptoe jazz while it's quiet, double-time when someone's spotted, full panic after the alarm. The music may only react to what the guards can already see, or it gives the burglar away.
- The TV must never play a sound for a hidden action.
- Phones can't be relied on to vibrate, so it's only ever an extra.

## Teaching it
Before the first round, a skippable 30-second explanation shows light, last-seen objects, the chase boost and tackling. The first burglar gets their three jobs explained on their phone. Hints during the first round are short and one at a time.

## Tests
Cover at least:
- **Leaks:** with the burglar unlit, nothing sent to the TV or guards contains their position, a job's true state, their vent, or which statue is them.
- Last-seen state updates only when light reaches the object, and stays afterwards.
- Light: walls, doors, smoke and glass; Big Beam range; fading and charging.
- The heist: electrified cases, any-order jobs, kept progress, alarm at the last job, exits closed before it, more spots than guards for every guard count.
- Boost only from your own light, tackle hit and miss, lives, safe time, vent choice, end on the third catch.
- Sack only from behind, freeing, and its cooldowns. Taser hitting a friend. One locked door at most.
- Statues in a light, and tackling a real one.
- Scoring, ties, everyone playing burglar once, and all bot counts from 1 to 6 players.
- Every map: reachability with any single door locked, enough candidate spots, two ways out of each room.
- Bad input (stick beyond its range, floods of messages), a reconnect as burglar mid-round, a bot taking over, and two independent rooms.

**Simulation:** play hundreds of bot-only rounds for each map, guard count and tool. Aim for the burglar to escape in 35–50% of Normal rounds, with an average round of 3–4 minutes and no tool far better than the rest. Report the numbers in the PR. Bots aren't people, so keep every tuning number in one file for changes after playtests.

## Building it in pieces
1. Simulation, light and one plain map, with a debug page showing everything.
2. TV and phone pages with real controls. **Play this with people before going further:** is hide and chase fun with no tools?
3. Bots and the balance simulation.
4. Tools, sack, statues, both finished maps.
5. Replay, art, sound, tutorial, cover.

## Not in this version
Guns, casinos or mansions, two burglars, and a map editor. A plan-your-route shooter was discussed and left for another day.
