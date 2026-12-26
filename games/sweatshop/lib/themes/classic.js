// The classic theme: Toy Sweatshop, a grimy factory run by the awful Mr. Skimp. christmas.js has the
// same keys, and the same number of lines in every list, so both themes play alike.
const SHIFTS = ['Monday', 'Wednesday', 'Friday'];
// Said by the rules, to phones
const SAY = {
  full: 'The factory is full (8 workers)',
  open: 'The factory is already open',
  few: (n) => `You need at least ${n} workers`,
  left: (kid) => `${kid} gave up waiting and left! That one's getting a rock.`,
};

// Christmas toys → what the classic list has in their place
const SWAPS = {
  'A candy cane sword': 'A pickle sword',
  'A snowman in sunglasses': 'A scarecrow in sunglasses',
  'An evil Christmas tree': 'An evil vending machine',
  'A rocket sled': 'A rocket wheelbarrow',
  'A snowman with six-pack abs': 'A garden gnome with six-pack abs',
  'An angry snowflake': 'An angry stop sign',
  'A gingerbread man with an axe': 'A garden gnome with an axe',
  'A reindeer on a motorcycle': 'A lobster on a motorcycle',
  'A drunk candy cane': 'A drunk traffic cone',
  'A vampire snowman': 'A vampire toaster',
  'A snowman on fire': 'A cactus on fire',
  'A present with teeth': 'A suitcase with teeth',
  'A nutcracker with a baguette': 'A knight with a baguette',
  'A snowman on a surfboard': 'A sumo wrestler on a surfboard',
  'A pirate snowman': 'A pirate octopus',
  'A zombie snowman': 'A zombie clown',
  'A robot snowman': 'A robot grandma',
  'A chair made of candy canes': 'A chair made of bananas',
  'A gingerbread house on wheels': 'A haunted house on wheels',
  'A gingerbread man on a skateboard': 'A scarecrow on a skateboard',
  'A gingerbread man missing his head': 'A knight missing his head',
  'A Christmas tree on wheels': 'A palm tree on wheels',
  'A Christmas tree with legs': 'A traffic cone with legs',
  'A Christmas stocking with teeth': 'A sock with teeth',
  'A present with an eyeball': 'A donut with an eyeball',
  'A wreath with fangs': 'A car tire with fangs',
  'A sled with a cannon': 'A wheelbarrow with a cannon',
  'A sled pulled by a chicken': 'A shopping cart pulled by a chicken',
  'A reindeer with a light bulb nose': 'An elephant with a trumpet nose',
  'A reindeer with an eyepatch': 'A parrot with an eyepatch',
  'A reindeer in a bathtub': 'A gorilla in a bathtub',
  'A snowman with a chainsaw': 'A garden gnome with a chainsaw',
  'A snowman holding his own head': 'A robot holding his own head',
  'A snowman in a bikini': 'A gorilla in a bikini',
};

// The gallery: a kid at the counter, then the worker who packed the toy
const ASK = ['I ordered {a toy}!', 'All I asked for was {a toy}!', "Dear factory, I want {a toy}. That's it. That's the order.", 'I saved up ALL year for {a toy}!', 'One thing. I ordered ONE thing. {A toy}!', 'Where is my toy? I paid for {a toy}!', 'My brother got a puppy. I just want {a toy}!'];
const DELIVER = ['Well of course! Here is your {tag}!', 'Order up! One {tag}!', 'Fresh off the line, your very own {tag}!', "Sign here, please! It's {a tag}!", 'Three of us worked on this. One {tag}!', 'Exactly what you ordered! {A tag}!', 'Ta-da! {A tag}! No refunds!'];
// {!} marks the word the drawing pops out on, when there's no caption to do it on
const DELIVER_BLANK = ["Here is your... uh... {!}thing!", "Order up! It's... {!}honestly, the label fell off!", 'One {!}mystery object, as requested!'];

// text: what's shown and said. act: a stage direction, shown in the bubble but not said aloud
const REACT = {
  great: ["Holy shit, it's PERFECT.", 'Mr. Skimp, I love you.', { act: 'cries happy tears' }, 'This is the best day of my entire life.', "I'm never letting go of this. I will be buried with it.", 'These people deserve a RAISE.', "Oh my god. Oh my GOD. OH MY GOD.", "I'm gonna need a minute. This is beautiful.", 'Suck it, Brayden! Look what I got!', 'I take back everything I said about factories.', "It's exactly how I drew it in my dreams.", "I'm naming my firstborn after whoever made this."],
  okay: ["...I mean, it's close?", "My mum's gonna say it's the thought that counts.", "I'll take it, I guess.", 'Is this... the knockoff version?', "Hm. I'll grow into it.", 'Not what I ordered, but I respect the hustle.', 'Did you guys run out of time, or...?', 'Close enough. I have low standards.', "I'll tell people it's art.", "Sure. Fine. It's a toy. Whatever.", "It's giving... clearance bin.", 'I can fix him.'],
  bad: ['What the fuck is this?', 'I ordered {a toy}, not a crime scene.', "I'm telling my therapist about this.", { act: 'throws it into the furnace' }, 'Whoever runs this place has lost his fucking mind.', "I'm switching to video games.", 'Is this a threat?', 'I would have preferred the rock.', 'Did a raccoon make this?', "Put it back. Put it BACK.", 'Who hurt you?', "I'm calling the police.", 'My dog has made better things on the carpet.', 'Wow. I hate it. Thank you.', 'What the hell did I ever do to you?'],
};
// Kids who ran out of patience and got a rock
const COAL = ['A rock? I paid for a TOY.', 'Great fucking service, thanks.', "I'm calling my lawyer.", '...Cool. Cool cool cool.', 'I waited in that line ALL DAY.', "Next time I'm ordering from Craig in the parking lot.", 'I tipped you in COOKIES, you prick.', 'This is going on the internet.', 'So this is how villains are made.', 'I hope your workers unionize.', 'I sold my hamster for this?', "It's fine. I'm fine. *sob*", 'Can I at least throw it?', 'One star. Would not queue again.', 'Tell the workers I said get bent.', 'My piggy bank died for this.', 'Even my dad showed up. MY DAD.', 'Great. A rock. A dirty rock.'];

// Said at the counter during a shift. Never a hint about the toy: the painter and packer are watching.
const GRUMPY = ['Hellooo?!', 'Ahem.', 'Is anyone working?', 'Any day now.', "I'm aging here.", 'My mum is parked outside!', 'Tick tock, people.', 'Do you work here?', 'I can SEE you, you know.', "I've got a bedtime!", 'Excuse me??', 'This is ridiculous.'];
const FURIOUS = ['Hurry the fuck up!', 'WHERE IS IT?!', "I'm gonna lose my shit!", 'I WANT TO SPEAK TO THE MANAGER!', "I'M LITERALLY DYING!", 'MOVE YOUR SORRY ASSES!', "THAT'S IT, I'M LEAVING!", 'WORST. FACTORY. EVER.', "I'M TELLING MY MUM!", 'ARE YOU SHITTING ME?!', 'I WILL SCREAM!', 'YOU HAD ALL WEEK!'];
const HAPPY_EXIT = ['Finally!', 'Woo!', 'Yesss!', 'About time!', 'Gimme gimme!'];
const COAL_EXIT = ['Screw this!', "I'm out!", 'Unbelievable!', 'You suck!', 'Bah!'];

// Mr. Skimp, after each shift
const BOSS = {
  none: ["Not one rock! I'm so proud I nearly bought you lunch.", "Now THAT'S a factory! Everyone gets one free breath of outside air."],
  few: ['Hmm. A few kids are crying, but they already paid.', "Not bad. I've already forgotten the sad ones.", 'Good hustle. Some rocks went out, but rocks are cheap.'],
  some: ["I've seen better work from the vending machine.", 'Hmm. I had to go outside and find more rocks.', "That's a lot of angry phone calls, people."],
  junk: ['Everyone got a toy. Have you SEEN the toys?', "No, no, it's fine. We'll just tell them it's modern art.", 'Quality control took one look and quit.', "Quick work, team. Now let's talk about the word 'quality'."],
  lots: ["We'll talk about this at your performance review.", "That's coming out of your pay. All of it.", "We ran out of rocks. ROCKS. They're on the GROUND."],
};
const GRADES = [
  [.85, 'Employees of the Century', "I'm retiring. The factory is yours. Don't touch my chair."],
  [.7, 'Certified Toy Geniuses', "I'd give you a raise, but I spent it on my boat."],
  [.55, 'Pretty Damn Good Workers', 'Most of the children are happy. Legally, that counts.'],
  [.4, 'Adequate Workers', "You did a job. It was... a job."],
  [.25, 'Unpaid Interns', "You're all scrubbing the toilet until spring. Yes, the toilet. We have one."],
  [.1, 'Workplace Hazards', 'I got a call from the safety inspector. He was crying.'],
  [0, 'A Cry for Help', "I'm not angry. I'm just calling your parents."],
  [-Infinity, "You're All Fired", 'Get out. Leave the hats.'],
];

module.exports = { SHIFTS, SAY, SWAPS, ASK, DELIVER, DELIVER_BLANK, REACT, COAL, GRUMPY, FURIOUS, HAPPY_EXIT, COAL_EXIT, BOSS, GRADES };
