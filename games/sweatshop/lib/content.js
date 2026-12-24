// Everything the game says, and the built-in toys. Toys follow one rule: one recognisable thing plus
// one simple twist, drawable with a finger in 20 seconds.
const TOYS = `A fish that walks
A helicopter backpack
A cat with a jetpack
A dinosaur that's also a toaster
A snake on a skateboard
A shark in a tutu
A pizza trampoline
A rubber duck boat
A banana phone
A donut crown
A toilet race car
A unicorn with a mohawk
A candy cane sword
A burrito sleeping bag
A pirate ship bed
A rocket shopping cart
A pet rock with a mustache
A flying car
A snowman in sunglasses
A robot dog
A pogo stick for a frog
A ghost teddy bear
A two-headed goldfish
A hot dog with wings
A tree with legs
A bicycle with square wheels
A cloud that rains candy
A volcano lunchbox
An evil Christmas tree
A rocket sled
A snail with a racing stripe
A shoe phone
A worm in a top hat
A crab with chainsaws
A sock puppet dragon
A bathtub with wheels
A pineapple house
A cowboy hat for a dog
A chainsaw guitar
An octopus with sneakers
A toilet with a crown
A penguin on roller skates
A cactus that gives hugs
A spider with a bow tie
A sandwich with teeth
A whale with an umbrella
A bee with a machine gun
A giraffe in a scarf
A skateboard with a sail
A pig with a parachute
A chicken in cowboy boots
A mermaid cat
A carrot rocket
A snowman with six-pack abs
A clock with arms and legs
An egg with a beard
A bomb shaped like a heart
A turtle with a cannon
A hamburger hat
A knife with googly eyes
A duck with abs
A moon with a face
A sword made of fire
A teapot with spider legs
An ice cream cone with eyes
A lamp with a mustache
A bear on a unicycle
A bunny with fangs
A taco boat
A cat with laser eyes
A sad balloon
A fire-breathing chicken
A snake wearing a tie
A drum with teeth
A pumpkin on wheels
A pirate penguin
A ladder with shoes
A cow on the moon
A boxing glove on a spring
A haunted toaster
A pencil sword
A horse with a snorkel
A dog in a dress
A fork with wings
A zombie teddy bear
A submarine with a smile
A trombone snake
A ninja potato
A toothbrush with muscles
A mushroom umbrella
A bat with an eyepatch
A watermelon helmet
A pizza with legs
A robot with a flower
A hedgehog with candles
A cupcake with a fuse
A scarf that's also a snake
A tank that shoots hearts
A fish in a wheelchair
A sun with sunglasses
A broccoli afro wig
A flamingo with a gun
A car with chicken legs
A tooth with a top hat
A mop with a face
A squid in a bucket
An angry snowflake
A couch with wheels
A pizza guitar
A sheep with lightning bolts
A frog wearing a crown
A baby with a beard
A lollipop hammer
A swan with a jet engine
A hot dog submarine
An elephant on a balloon
A burger with a sword
A window with eyelashes
A light bulb with a cape
A gingerbread man with an axe
A reindeer on a motorcycle
A cheese wheel with wheels
An anchor with a smile
A drunk candy cane
A mouse with a fishing rod
A lobster in oven mitts
A plunger with a bow
A bone with a halo
A coffee cup with a tail
A vampire snowman
A pineapple grenade
A skull with a bow
A caterpillar train
An apple with a knife in it
A seal with a mullet
A rat with a crown
A yo-yo with spikes
A kite shaped like a butt
A cat stuck in a donut
A snowman on fire
A present with teeth
A whoopee cushion throne
An owl with headphones
A bowling ball with hair
A cloud with a baseball bat
A scooter with antlers
A slice of cake in handcuffs
A llama in rain boots
A clown fish with a clown nose
A trash can with a halo
A pretzel bicycle
A bird with human legs
A banana with a peg leg
A nutcracker with a baguette`.split('\n');

const KID_NAMES = 'Tyler Brittany Kevin Madison Dougie Gerald Tiffany Brayden Agnes Chad Mildred Kyle Beatrice Trevor Destiny Norman Ashleigh Bartholomew Crystal Duncan Ethel Fergus Gwen Hunter Ingrid Jaxon Keisha Lars Mabel Nigel Olive Percy Quinn Rosie Stanleigh Tabitha Ulric Violet Wendell Ximena Yusuf Zelda Amir Priya Mei Diego Fatima Kofi Anya Raj Bronson Cheryl Dwight Edna Floyd'.split(' ');

const ASK = ['I wanted {a toy}!', 'All I asked for was {a toy}!', "Dear Santa, I want {a toy}. That's it. That's the letter.", "I've been good ALL year for {a toy}!", 'One thing. I asked for ONE thing. {A toy}!', 'Where is my toy? I ordered {a toy}!', 'My brother got a puppy. I just want {a toy}!'];
const DELIVER = ['Well of course! Here is your {tag}!', 'Coming right up! One {tag}!', 'Fresh off the line, your very own {tag}!', "Merry Christmas! It's {a tag}!", 'We worked very hard on this. One {tag}!', 'Exactly what you asked for! {A tag}!', 'Ta-da! {A tag}! No refunds!'];
// {!} marks the word the drawing pops out on, when there's no caption to do it on
const DELIVER_BLANK = ["Here is your... uh... {!}thing!", "Merry Christmas! It's... {!}honestly, nobody knows!", 'One {!}mystery object, as requested!'];

// text: what's shown and said. act: a stage direction, shown in the bubble but not said aloud
const REACT = {
  great: ["Holy shit, it's PERFECT.", 'Santa, I love you.', { act: 'cries happy tears' }, 'This is the best day of my entire life.', "I'm never letting go of this. I will be buried with it.", 'The elves are REAL and they are GENIUSES.', "Oh my god. Oh my GOD. OH MY GOD.", "I'm gonna need a minute. This is beautiful.", 'Suck it, Brayden! Look what I got!', 'I take back everything I said about elves.', "It's exactly how I drew it in my dreams.", "I'm naming my firstborn after whoever made this."],
  okay: ["...I mean, it's close?", "My mum's gonna say it's the thought that counts.", "I'll take it, I guess.", 'Is this... the knockoff version?', "Hm. I'll grow into it.", 'Not what I asked for, but I respect the hustle.', 'Did you guys run out of time, or...?', 'Close enough. I have low standards.', "I'll tell people it's art.", "Sure. Fine. It's Christmas. Whatever.", "It's giving... clearance bin.", 'I can fix him.'],
  bad: ['What the fuck is this?', 'I asked for {a toy}, not a crime scene.', "I'm telling my therapist about this.", { act: 'throws it into the fireplace' }, "Santa's lost his fucking mind.", "I'm switching to the Easter Bunny.", 'Is this a threat?', 'I would have preferred the coal.', 'Did a raccoon make this?', "Put it back. Put it BACK.", 'Who hurt you?', "I'm calling the police.", 'My dog has made better things on the carpet.', 'Wow. I hate it. Thank you.', 'What the hell did I ever do to you?'],
};
const COAL = ['Coal? I was GOOD this year.', 'Merry fucking Christmas, I guess.', "I'm calling my lawyer.", '...Cool. Cool cool cool.', 'I waited by the fireplace ALL NIGHT.', "Next year I'm writing to Krampus.", 'I left you COOKIES, you prick.', 'This is going on the internet.', 'So this is how villains are made.', 'I hope your reindeer unionize.', 'I shaved my hamster for this?', "It's fine. I'm fine. *sob*", 'Can I at least burn it?', 'One star. Would not believe again.', 'Tell the elves I said get bent.', 'My stocking had more hope in it.', 'Even my dad remembered. MY DAD.', 'Great. A rock. A dirty rock.'];

// Said at the counter during a shift. Never a hint about the toy: the painter and wrapper are watching.
const GRUMPY = ['Hellooo?!', 'Ahem.', 'Is anyone working?', 'Any day now.', "I'm aging here.", 'My mum is parked outside!', 'Tick tock, elves.', 'Do you work here?', 'I can SEE you, you know.', "I've got a bedtime!", 'Excuse me??', 'This is ridiculous.'];
const FURIOUS = ['Hurry the fuck up!', 'WHERE IS IT?!', "I'm gonna lose my shit!", 'I WANT TO SPEAK TO SANTA!', "I'M LITERALLY DYING!", 'MOVE YOUR TINY LEGS!', "THAT'S IT, I'M LEAVING!", 'WORST. CHRISTMAS. EVER.', "I'M TELLING MY MUM!", 'ARE YOU SHITTING ME?!', 'I WILL SCREAM!', 'YOU HAD ALL YEAR!'];
const HAPPY_EXIT = ['Finally!', 'Woo!', 'Yesss!', 'About time!', 'Gimme gimme!'];
const COAL_EXIT = ['Screw this!', "I'm out!", 'Unbelievable!', 'You suck!', 'Bah!'];

const SANTA = {
  none: ['Ho ho ho! Not one lump of coal! Beautiful work, elves!', "Now THAT'S a workshop! Somebody get these elves a cookie."],
  few: ['Ho ho... hmm. A few kids are crying, but only a few.', "Not bad, elves. I've already forgotten the sad ones.", 'Good hustle. Some coal went out, but coal builds character.'],
  some: ["I've seen better work from the reindeer.", 'Ho. Ho. Hmm. I had to buy more coal.', "That's a lot of angry letters, elves."],
  junk: ['Everyone got a toy. Have you SEEN the toys?', "No, no, it's fine. We'll just tell them it's modern art.", 'I checked it twice. It was still garbage.', "Quick work, elves. Now let's talk about the word 'quality'."],
  lots: ["We'll talk about this at your performance review.", '...Ho. Ho. Ho.', "The coal mine sent me a thank-you card. That's not good."],
};
const GRADES = [
  [.85, 'Employees of the Century', "I'm retiring. The workshop is yours. Don't touch my chair."],
  [.7, 'Certified Toy Geniuses', "I'd give you a raise, but I don't pay you."],
  [.55, 'Pretty Damn Good Elves', 'Most of the children are happy. Legally, that counts.'],
  [.4, 'Adequate Elves', "You did a job. It was... a job."],
  [.25, 'Interns', "I'm putting you all on gift-wrap duty until Easter."],
  [.1, 'Workplace Hazards', 'I got a call from the UN about this.'],
  [0, 'A Cry for Help', "I'm not angry. I'm just calling your parents."],
  [-Infinity, 'You Ruined Christmas', 'Get out. Leave the hats.'],
];

const ARTICLE = /^(a|an|the|some|my|your|his|her|their|our|one|two|three)\s+/i;
const lower1 = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const upper1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// "A shark" → "a shark"; "shark in a tutu" → "a shark in a tutu"
const withArticle = (s) => {
  s = s.trim().replace(/[.!?]+$/, '');
  if (ARTICLE.test(s)) return lower1(s);
  return (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
};
const bare = (s) => s.trim().replace(/[.!?]+$/, '').replace(/^(a|an|the)\s+/i, '');
// Fills {a toy} {A toy} {tag} {a tag} {A tag}. A function replacer, so "$&" in a player's text stays literal
const fill = (line, { toy = '', tag = '' }) => line.replace(/\{(a toy|A toy|tag|a tag|A tag)\}/g, (_, k) => ({
  'a toy': () => withArticle(toy), 'A toy': () => upper1(withArticle(toy)),
  tag: () => bare(tag), 'a tag': () => withArticle(tag), 'A tag': () => upper1(withArticle(tag)),
}[k]()));

module.exports = { TOYS, KID_NAMES, ASK, DELIVER, DELIVER_BLANK, REACT, COAL, GRUMPY, FURIOUS, HAPPY_EXIT, COAL_EXIT, SANTA, GRADES, fill, withArticle, bare };
