/**
 * The local prompt collection behind Daily Challenges and random draws.
 */

import type { Challenge, Difficulty } from '../types'

export const CHALLENGES: Challenge[] = [
  // ── Creatures ──────────────────────────────────────────────────────
  { id: 'dragon', prompt: 'Draw a dragon', difficulty: 'medium', category: 'Creatures', hint: 'Wings, scales, and a fire that is clearly yours.' },
  { id: 'dragon-2', prompt: 'Draw a dragon taking a nap', difficulty: 'easy', category: 'Creatures', hint: 'One curled-up body is enough.' },
  { id: 'dragon-3', prompt: 'Draw a dragon made entirely of storm clouds', difficulty: 'hard', category: 'Creatures', hint: 'Lightning is your brush.' },
  { id: 'dragon-4', prompt: 'Draw a dragon the size of a house cat', difficulty: 'medium', category: 'Creatures', hint: 'Tiny dragon, huge attitude.' },
  { id: 'phoenix', prompt: 'Draw a phoenix rising', difficulty: 'hard', category: 'Creatures', hint: 'Every feather is a different flame.' },
  { id: 'griffin', prompt: 'Draw a griffin', difficulty: 'medium', category: 'Creatures', hint: 'Eagle front, lion back — make the join work.' },
  { id: 'unicorn', prompt: 'Draw a unicorn with a grumpy face', difficulty: 'easy', category: 'Creatures', hint: 'The horn is easy. The attitude is the drawing.' },
  { id: 'kraken', prompt: 'Draw a kraken beneath the waves', difficulty: 'hard', category: 'Creatures', hint: 'Suggest the water instead of drawing all of it.' },
  { id: 'forest-spirit', prompt: 'Draw a forest spirit', difficulty: 'medium', category: 'Creatures', hint: 'Moss, antlers, a little bit of mischief.' },
  { id: 'owl', prompt: 'Draw an owl wearing spectacles', difficulty: 'easy', category: 'Creatures', hint: 'Round body, enormous eyes.' },
  { id: 'octopus', prompt: 'Draw an octopus playing a violin', difficulty: 'hard', category: 'Creatures', hint: 'Eight arms — make each one do something.' },
  { id: 'giant-turtle', prompt: 'Draw a turtle carrying a house', difficulty: 'medium', category: 'Creatures', hint: 'The shell is a building now.' },
  { id: 'whale', prompt: 'Draw a whale swimming above the clouds', difficulty: 'medium', category: 'Creatures', hint: 'Scale is up. Everything else follows.' },
  { id: 'moth', prompt: 'Draw a giant moth with a lantern', difficulty: 'medium', category: 'Creatures', hint: 'Fuzzy edges, patterned wings.' },

  // ── Vehicles ───────────────────────────────────────────────────────
  { id: 'futuristic-vehicle', prompt: 'Draw a futuristic vehicle', difficulty: 'medium', category: 'Vehicles', hint: 'Clean lines, impossible engineering.' },
  { id: 'suspension-bridge', prompt: 'Draw a suspension bridge in a storm', difficulty: 'hard', category: 'Vehicles', hint: 'Rain is just a few good lines.' },
  { id: 'steam-train', prompt: 'Draw a steam locomotive', difficulty: 'medium', category: 'Vehicles', hint: 'Smoke, gears, iron.' },
  { id: 'hot-air-balloon', prompt: 'Draw a hot-air balloon over farmland', difficulty: 'easy', category: 'Vehicles', hint: 'A shape and a stripe pattern.' },
  { id: 'spaceship', prompt: 'Draw a spaceship', difficulty: 'medium', category: 'Vehicles', hint: 'Windows are the personality.' },
  { id: 'motorbike', prompt: 'Draw a motorcycle', difficulty: 'hard', category: 'Vehicles', hint: 'Circles and triangles — but make it beautiful.' },
  { id: 'submarine', prompt: 'Draw a submarine in deep water', difficulty: 'medium', category: 'Vehicles', hint: 'Light from above, dark below.' },
  { id: 'sleigh', prompt: 'Draw a sleigh being pulled through a blizzard', difficulty: 'hard', category: 'Vehicles', hint: 'Movement in every line.' },
  { id: 'rover', prompt: 'Draw a Mars rover', difficulty: 'medium', category: 'Vehicles', hint: 'Boxy, six wheels, a camera mast.' },

  // ── Places ─────────────────────────────────────────────────────────
  { id: 'dream-house', prompt: 'Draw your dream house', difficulty: 'easy', category: 'Places', hint: 'Windows are where a house becomes yours.' },
  { id: 'treehouse', prompt: 'Draw a treehouse', difficulty: 'easy', category: 'Places', hint: 'Branches are the architecture.' },
  { id: 'castle', prompt: 'Draw a castle on a cliff', difficulty: 'medium', category: 'Places', hint: 'Scale comes from the people below.' },
  { id: 'lighthouse', prompt: 'Draw a lighthouse in a storm', difficulty: 'medium', category: 'Places', hint: 'One bright beam cuts everything.' },
  { id: 'library', prompt: 'Draw a library with impossibly tall shelves', difficulty: 'hard', category: 'Places', hint: 'One-point perspective does the work.' },
  { id: 'cafe', prompt: 'Draw a cosy café on a rainy street', difficulty: 'medium', category: 'Places', hint: 'Warm window light against a wet street.' },
  { id: 'observatory', prompt: 'Draw an observatory under the stars', difficulty: 'medium', category: 'Places', hint: 'The dome is the whole story.' },
  { id: 'market', prompt: 'Draw a bustling night market', difficulty: 'hard', category: 'Places', hint: 'Crowd, light, steam.' },

  // ── Planets & nature ───────────────────────────────────────────────
  { id: 'imaginary-planet', prompt: 'Draw an imaginary planet', difficulty: 'medium', category: 'Worlds', hint: 'Two or three impossible rules of nature.' },
  { id: 'ringed-planet', prompt: 'Draw a planet with rings', difficulty: 'easy', category: 'Worlds', hint: 'Simple shape, dramatic lighting.' },
  { id: 'forest', prompt: 'Draw a forest with light coming through', difficulty: 'medium', category: 'Worlds', hint: 'Vertical trunks, diagonal light.' },
  { id: 'volcano', prompt: 'Draw a volcano erupting at night', difficulty: 'medium', category: 'Worlds', hint: 'Glow only where it matters.' },
  { id: 'waterfall', prompt: 'Draw a waterfall in a canyon', difficulty: 'medium', category: 'Worlds', hint: 'Mist hides the hard edges.' },
  { id: 'desert-oasis', prompt: 'Draw a desert oasis from above', difficulty: 'hard', category: 'Worlds', hint: 'Bird’s eye view.' },
  { id: 'coral-reef', prompt: 'Draw a coral reef from below', difficulty: 'hard', category: 'Worlds', hint: 'Look up, through the surface.' },

  // ── Characters & aliens ────────────────────────────────────────────
  { id: 'alien', prompt: 'Draw an alien', difficulty: 'medium', category: 'Characters', hint: 'Two eyes? Three? Draw it like you mean it.' },
  { id: 'alien-welcoming-committee', prompt: 'Draw the first alien visitors', difficulty: 'medium', category: 'Characters', hint: 'Two very different diplomats.' },
  { id: 'wizard', prompt: 'Draw a wizard mid-spell', difficulty: 'easy', category: 'Characters', hint: 'The hat is only half the drawing.' },
  { id: 'astronaut', prompt: 'Draw an astronaut', difficulty: 'easy', category: 'Characters', hint: 'Reflective visor, bulky suit.' },
  { id: 'knight', prompt: 'Draw a knight in battered armour', difficulty: 'medium', category: 'Characters', hint: 'Every dent tells a story.' },
  { id: 'detective', prompt: 'Draw a detective in a fedora', difficulty: 'easy', category: 'Characters', hint: 'One strong light source.' },
  { id: 'robot-friend', prompt: 'Draw your robot friend', difficulty: 'easy', category: 'Characters', hint: 'Give it one obvious quirk.' },
  { id: 'robot', prompt: 'Draw a robot', difficulty: 'easy', category: 'Characters', hint: 'Boxes, circles, and personality.' },
  { id: 'superhero', prompt: 'Draw a superhero landing', difficulty: 'medium', category: 'Characters', hint: 'Wind and dust sell the impact.' },
  { id: 'cat-knight', prompt: 'Draw a cat in full knight armour', difficulty: 'medium', category: 'Characters', hint: 'The cat is the hard part.' },
  { id: 'porcelain-doll', prompt: 'Draw a porcelain doll', difficulty: 'hard', category: 'Characters', hint: 'Cracks are the story.' },

  // ── Objects & concepts ─────────────────────────────────────────────
  { id: 'music-box', prompt: 'Draw a music box', difficulty: 'medium', category: 'Objects', hint: 'Little things, lovingly.' },
  { id: 'treasure-chest', prompt: 'Draw a treasure chest', difficulty: 'easy', category: 'Objects', hint: 'Focus on the hinge and the lock.' },
  { id: 'kitchen', prompt: 'Draw a cluttered kitchen', difficulty: 'hard', category: 'Objects', hint: 'Clutter is a composition problem.' },
  { id: 'teacup', prompt: 'Draw a teacup with steam', difficulty: 'easy', category: 'Objects', hint: 'Three curling lines do the steam.' },
  { id: 'time-machine', prompt: 'Draw a time machine', difficulty: 'medium', category: 'Objects', hint: 'Make the dials do the storytelling.' },
  { id: 'wedding-cake', prompt: 'Draw a cake for a very strange wedding', difficulty: 'hard', category: 'Objects', hint: 'Three tiers of personality.' },
  { id: 'broken-chair', prompt: 'Draw a broken chair', difficulty: 'medium', category: 'Objects', hint: 'The break is the composition.' },
  { id: 'street-food-stall', prompt: 'Draw a street food stall at night', difficulty: 'medium', category: 'Objects', hint: 'Steam and string lights.' },
  { id: 'winding-key', prompt: 'Draw a wind-up key', difficulty: 'easy', category: 'Objects', hint: 'One object, three angles.' },

  // ── Abstract ───────────────────────────────────────────────────────
  { id: 'the-sound-of-music', prompt: 'Draw the sound of music', difficulty: 'hard', category: 'Abstract', hint: 'Turn the noise into shapes.' },
  { id: 'my-favourite-season', prompt: 'Draw your favourite season', difficulty: 'medium', category: 'Abstract', hint: 'Colour tells the story.' },
  { id: 'a-dream', prompt: 'Draw a dream you remember', difficulty: 'medium', category: 'Abstract', hint: 'Do not explain it. Just draw it.' },
  { id: 'the-future', prompt: 'Draw the future as you imagine it', difficulty: 'hard', category: 'Abstract', hint: 'One clear idea beats ten vague ones.' },
  { id: 'home', prompt: 'Draw what home means to you', difficulty: 'medium', category: 'Abstract', hint: 'A place, a person, or a feeling.' },
  { id: 'an-impossible-machine', prompt: 'Draw a machine that does something impossible', difficulty: 'hard', category: 'Abstract', hint: 'Diagram it, but honestly.' },
]

export const CHALLENGES_BY_ID = CHALLENGES.reduce<Record<string, Challenge>>((acc, c) => {
  acc[c.id] = c
  return acc
}, {})

export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard']

export const DIFFICULTY_META: Record<Difficulty, { label: string; minutes: number; color: string; blurb: string }> = {
  easy: { label: 'Easy', minutes: 5, color: '#16a34a', blurb: 'A quick five-minute sketch.' },
  medium: { label: 'Medium', minutes: 10, color: '#d97706', blurb: 'Ten minutes to make it count.' },
  hard: { label: 'Hard', minutes: 20, color: '#dc2626', blurb: 'Twenty minutes. Commit to it.' },
}

export const CATEGORIES = Array.from(new Set(CHALLENGES.map((c) => c.category))).sort()
