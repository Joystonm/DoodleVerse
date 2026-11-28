/**
 * The twenty AI transformation styles.
 *
 * Each entry carries a detailed, style-specific instruction block. These are
 * sent to the image API verbatim alongside the user's actual drawing, which is
 * uploaded as an image reference so the model can see the subject rather than
 * guess at it from text.
 */

import type { AiStyle, AiStyleId } from '../types'

export const AI_STYLES: AiStyle[] = [
  {
    id: 'cartoon3d',
    name: '3D Cartoon',
    short: 'Pixar-style 3D',
    description: 'Turns your sketch into a friendly, tactile 3D character render.',
    gradient: ['#ffb36b', '#ff5f8f'],
    icon: 'Box',
    prompt:
      'Re-imagine the provided drawing as a high-end 3D animated-film character render. Give the subject soft, appealing rounded forms with believable subsurface scattering, plush materials and slightly exaggerated proportions. Use warm three-point studio lighting with a gentle key light, soft fill and a bright rim, glossy catchlights in the eyes, and a shallow depth-of-field studio backdrop. Keep the palette saturated and friendly, with soft ambient occlusion in the creases and smooth skin shading.',
  },
  {
    id: 'anime',
    name: 'Anime',
    short: 'Cel-shaded anime',
    description: 'Crisp line art, cel shading and expressive anime styling.',
    gradient: ['#7dd3fc', '#c084fc'],
    icon: 'Sparkles',
    prompt:
      'Render the provided drawing as a premium modern anime key visual. Keep clean confident ink line art with confident weight variation, flat cel-shaded colour blocks and a single hard shadow shape, plus a rim light along the silhouette. Give the character large expressive eyes with detailed iris gradients and crisp highlights, stylised hair with distinct clumps and glossy banded highlights. Add painterly background depth, floating light particles and subtle speed-line energy. Animate-film colour grading, vivid and emotive.',
  },
  {
    id: 'fantasy',
    name: 'Fantasy Illustration',
    short: 'Epic fantasy art',
    description: 'Sweeping painted fantasy book art with dramatic light.',
    gradient: ['#facc15', '#7c3aed'],
    icon: 'Castle',
    prompt:
      'Translate the provided drawing into a sweeping epic fantasy book illustration. Surround the subject with an atmospheric, believable world: layered mountain silhouettes, drifting mist banks, distant architecture and a sky full of turning clouds. Light the scene with a strong warm key from behind the subject creating a rim of gold, and a cool bounce fill from the front. Use rich painterly detail — every texture readable, atmospheric perspective pushing background forms toward the horizon colour, and volumetric shafts of light. Finish like a gallery-quality painted plate.',
  },
  {
    id: 'watercolorPainting',
    name: 'Watercolor Painting',
    short: 'Loose watercolour',
    description: 'Transparent washes, blooms and soft pigment edges.',
    gradient: ['#a5b4fc', '#fbcfe8'],
    icon: 'Droplets',
    prompt:
      'Paint the provided drawing as a traditional watercolour on cotton paper. Build the image from transparent layered washes: wet-on-wet blooms and backruns where colours meet, granulating pigment settling into cold-press tooth, and soft irregular edges with a few areas of hard drybrush detail. Leave white paper as the highlights, use only a few harmonious pigments, and let colours bleed slightly beyond the original outlines. Include visible paper texture, subtle blooms and the occasional accidental splatter.',
  },
  {
    id: 'oilPainting',
    name: 'Oil Painting',
    short: 'Impasto oils',
    description: 'Thick impasto brushwork with rich glazed colour.',
    gradient: ['#d97706', '#78350f'],
    icon: 'Paintbrush',
    prompt:
      'Render the provided drawing as a museum-quality oil painting on stretched canvas. Use confident impasto brushwork with visible directional strokes, thick loaded highlights and darker transparent glazes in the shadows. Build up the surface so you can almost feel the paint: heavy palette-knife texture in the foreground, smoother blending in the distance. Illuminate the subject with a warm low key light and deep, luminous shadow colour. Keep the colour rich and earthy, with a subtle varnish sheen.',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    short: 'Neon future',
    description: 'Rain, neon signage and chromatic aberration.',
    gradient: ['#22d3ee', '#f472b6'],
    icon: 'Zap',
    prompt:
      'Reimagine the provided drawing as a neon-drenched cyberpunk scene. Drench the frame in magenta and cyan light with strong chromatic aberration on the edges, wet reflective ground, steam and rain haze catching the light. Add holographic signage, LED strips and distant megacity towers receding into fog behind the subject. Keep the subject fully readable in the foreground, lit by coloured rim light and neon spill, with lens flare and bloom around the brightest sources. Gritty, high-contrast, film-grain finish.',
  },
  {
    id: 'pixelArt',
    name: 'Pixel Art',
    short: '16-bit sprite',
    description: 'Crisp pixel clusters on a tight, limited palette.',
    gradient: ['#4ade80', '#1e3a8a'],
    icon: 'Grid3x3',
    prompt:
      'Convert the provided drawing into detailed 16-bit pixel art. Work on a strict pixel grid with no anti-aliasing: every edge is a staircase of single pixels, and every cluster is deliberately placed. Limit the palette to roughly 16-24 colours with deliberate hue ramps and hand-picked dithering to blend between them. Use classic JRPG sprite conventions — strong readable silhouettes, a clear light direction, clustered highlights and deep two-tone shadows. Keep the original composition and proportions exactly.',
  },
  {
    id: 'photorealistic',
    name: 'Realistic Photography',
    short: 'Photoreal',
    description: 'Photorealistic render with true material and light.',
    gradient: ['#94a3b8', '#334155'],
    icon: 'Camera',
    prompt:
      'Render the provided drawing as a photorealistic photograph. Physically accurate materials — real skin texture with pores, individual hair strands, fabric weave, subtle dust and wear. Use a natural, believable light setup: soft key light with gentle falloff, natural colour science, realistic skin tones and true-to-life reflections. Shoot it as a long lens portrait, 85mm, f/2, with creamy background separation and shallow depth of field. High dynamic range, fine grain, no illustration artefacts.',
  },
  {
    id: 'comicBook',
    name: 'Comic Book',
    short: 'Bold comics',
    description: 'Heavy inks, flat colour and halftone dots.',
    gradient: ['#ef4444', '#facc15'],
    icon: 'MessageSquare',
    prompt:
      'Render the provided drawing as a classic American comic-book panel. Use heavy confident black ink outlines with varied line weight, flat saturated colour fills, and Ben-Day dot halftone shading in the darker areas and background. Add dynamic action: foreshortening, motion streaks, radiating impact lines and a dramatic low camera angle. Include a punchy speech balloon and an onomatopoeia sound effect if the composition allows, in bold hand-lettered comic type. Slight print misregistration for authenticity.',
  },
  {
    id: 'clay',
    name: 'Clay Animation',
    short: 'Claymation',
    description: 'Modelled polymer clay with soft studio lighting.',
    gradient: ['#fdba74', '#a16207'],
    icon: 'Hand',
    prompt:
      'Turn the provided drawing into a stop-motion claymation character. The subject should look physically modelled from coloured polymer clay: soft rounded forms, visible fingerprints and tool marks, slightly uneven surfaces and imperfect edges. Light it on a miniature set with soft diffused studio lights, warm key and gentle shadow falloff, and a shallow depth of field that makes the set feel small and hand-built. Matte materials, gentle colour grading, charming and tactile.',
  },
  {
    id: 'paperCut',
    name: 'Paper Cut Art',
    short: 'Layered cut paper',
    description: 'Flat layered cardstock shapes with real shadows.',
    gradient: ['#fca5a5', '#fdba74'],
    icon: 'Layers',
    prompt:
      'Recreate the provided drawing as a layered paper-cut diorama. Build it from flat cut cardstock shapes stacked in depth, each layer offset with a soft realistic drop shadow so the depth reads clearly. Use a limited harmonious palette of matte coloured papers, crisp cut edges, and subtle paper grain texture. Keep the shapes bold and graphic, with the original silhouette clearly readable, and light the whole scene from the upper left so shadows fall consistently.',
  },
  {
    id: 'lowPoly',
    name: 'Low Poly',
    short: 'Faceted 3D',
    description: 'Angular triangular facets with flat shading.',
    gradient: ['#67e8f9', '#818cf8'],
    icon: 'Triangle',
    prompt:
      'Render the provided drawing as a low-poly 3D scene. Break every surface into clearly visible triangular facets with flat shading and hard edges between them, so the form reads as a faceted mesh. Keep the palette clean and slightly pastel, with a soft gradient sky, a simple ground plane and long soft shadows. The silhouette must stay true to the original drawing — this is angular and geometric, not smooth and organic.',
  },
  {
    id: 'vintage',
    name: 'Vintage Illustration',
    short: '1890s chromolitho',
    description: 'Engraved antique plate with muted inks.',
    gradient: ['#d6c1a5', '#8a6a45'],
    icon: 'Landmark',
    prompt:
      'Reproduce the provided drawing as a late-19th-century chromolithograph plate. Use fine engraved linework and hatching, flat spot colours with slight misregistration and paper bleed, and a restrained palette of ochre, muted teal, brick red and ink black on aged cream stock. Add engraved cross-hatching for shadow, a decorative border, and the flat, formal composition typical of period illustration plates. Slight foxing and wear on the paper.',
  },
  {
    id: 'pencilSketch',
    name: 'Pencil Sketch',
    short: 'Graphite on paper',
    description: 'Expressive graphite with hatching and smudging.',
    gradient: ['#d1d5db', '#6b7280'],
    icon: 'PenTool',
    prompt:
      'Render the provided drawing as a master graphite pencil sketch on slightly toned drawing paper. Use confident varied line weight, cross-hatching and scribbled tonal masses for shadow, with soft smudged and kneaded-eraser highlights lifting the form back out of the shading. Let the construction lines breathe — the drawing should feel hand-made, with visible wrist movement, a few confident corrections and the full range of graphite values from 2H to 6B. Keep the original line work and proportions recognisable.',
  },
  {
    id: 'storybook',
    name: 'Storybook Illustration',
    short: 'Whimsical gouache',
    description: 'Warm, hand-painted children’s book art.',
    gradient: ['#86efac', '#fef08a'],
    icon: 'BookOpen',
    prompt:
      'Illustrate the provided drawing as a beloved children’s storybook page. Use warm gouache and watercolour washes with a slightly textured, hand-painted finish; soft rounded shapes, friendly stylised forms and a gentle storybook palette of creams, sage, dusty rose and warm gold. Light the scene as if from a window — warm, gentle, optimistic — with a simple storybook background that supports without distracting. Hand-lettered warmth, nostalgic and full of charm.',
  },
  {
    id: 'retro80s',
    name: 'Retro 80s',
    short: 'Airbrush eighties',
    description: 'Neon gradients, chrome and VHS grain.',
    gradient: ['#f472b6', '#22d3ee'],
    icon: 'Disc',
    prompt:
      'Style the provided drawing as an 1980s airbrush poster. Use hot magenta, cyan and electric violet gradients, chrome highlights, and long soft airbrushed shadow shapes with visible overspray edges. Add a striped sun, a horizon grid, VHS scanline noise and slight colour bleed for authenticity. Give the subject bold 80s styling with sharp highlights, and place it in a flat graphic poster composition with dramatic retro lighting.',
  },
  {
    id: 'gothic',
    name: 'Gothic Art',
    short: 'Dark chiaroscuro',
    description: 'Sombre cathedral gloom and heavy shadow.',
    gradient: ['#475569', '#0f172a'],
    icon: 'Moon',
    prompt:
      'Paint the provided drawing in the style of gothic art. Use strong chiaroscuro — a single cold light source carving the subject out of deep shadow. Keep the palette desaturated and sombre: bone white, ash grey, oxblood and tarnished gold. Surround the subject with gothic architectural hints — arches, candle stands, drifting incense — fading into darkness. Add heavy textured shadow, fine engraving-like detail in the lit areas, and an atmosphere of melancholy and dread.',
  },
  {
    id: 'isometric',
    name: 'Isometric Game Art',
    short: 'Isometric diorama',
    description: 'Clean 2:1 isometric vector game art.',
    gradient: ['#5eead4', '#6366f1'],
    icon: 'Gamepad2',
    prompt:
      'Render the provided drawing as isometric video-game art. Use a true 2:1 dimetric projection with clean vector shapes, confident flat fills, subtle gradients on each face to separate the planes, and soft ambient occlusion where forms meet the ground. Keep the palette bright, readable and cohesive, like a modern strategy or puzzle game. Place the subject on a small floating diorama base with simple supporting props, keeping the original composition and pose intact.',
  },
  {
    id: 'surreal',
    name: 'Dreamlike Surrealism',
    short: 'Soft-focus dreams',
    description: 'Impossible scale and melting, floating forms.',
    gradient: ['#a78bfa', '#f0abfc'],
    icon: 'Cloud',
    prompt:
      'Transform the provided drawing into a dreamlike surrealist painting. Keep the subject clearly readable in the foreground, but surround it with impossible scale relationships, floating architectural fragments, melting geometry and a horizon that bends into the sky. Use soft focus falloff, hazy atmospheric perspective and an iridescent pastel palette with impossible shadow directions. Include fine hairline cracks and floating dust motes for texture, and a poetic, unsettling calm.',
  },
  {
    id: 'cinematic',
    name: 'Cinematic Concept Art',
    short: 'Film-still concept',
    description: 'Anamorphic film still with dramatic key light.',
    gradient: ['#0ea5e9', '#f59e0b'],
    icon: 'Clapperboard',
    prompt:
      'Render the provided drawing as a cinematic concept-art film still. Use an anamorphic lens — horizontal blue anamorphic flares, oval bokeh and a shallow depth of field — plus volumetric fog catching a hard directional key light. Grade the image teal and orange with deep shadow crush and protected skin tones, add fine film grain, subtle gate weave and a soft vignette. Frame it like a moment from a big-budget film, with the subject crisply lit and the environment falling away into atmospheric depth.',
  },
]

export const STYLE_BY_ID: Record<AiStyleId, AiStyle> = AI_STYLES.reduce(
  (acc, s) => {
    acc[s.id] = s
    return acc
  },
  {} as Record<AiStyleId, AiStyle>,
)

export function getStyle(id: AiStyleId): AiStyle {
  return STYLE_BY_ID[id] ?? AI_STYLES[0]
}

/**
 * Build the final prompt sent to the image API.
 *
 * The prompt is deliberately explicit that an image is attached and that the
 * subject must be preserved — this is what keeps a dragon looking like the
 * user's dragon and not a generic dragon.
 */
export function buildTransformPrompt(style: AiStyle, opts: { themeName?: string } = {}): string {
  const source = opts.themeName
    ? `The attached image is a rough hand drawing made on a ${opts.themeName} surface — treat the visible brushwork, line weight and paper tone as artistic evidence of the creator's intent, not as noise to remove.`
    : 'The attached image is a rough hand drawing — treat the visible brushwork and line weight as artistic evidence of the creator’s intent, not as noise to remove.'

  return [
    source,
    '',
    `ART DIRECTION — ${style.name.toUpperCase()}: ${style.prompt}`,
    '',
    'SUBJECT FIDELITY (highest priority): Preserve the original subject exactly as drawn. Keep the identical silhouette, pose, gesture, proportions, scale relationships, camera angle and composition. Keep every recognisable feature, marking, proportion quirk and structural detail that the artist chose. Do not add limbs, remove parts, change the viewpoint, or substitute a generic version of the subject. Apply the art direction as a re-render of THIS drawing, not as a new illustration of a similar idea.',
    '',
    'OUTPUT: A single finished, high-quality artwork of the drawn subject. No borders, no frames, no watermarks, no signatures, no captions, no panels, no text of any kind. The artwork should fill the frame cleanly.',
  ].join('\n')
}

/** A short, plain-language description of the transform for UI summaries. */
export function styleSummary(style: AiStyle): string {
  return `${style.name} — ${style.description}`
}
