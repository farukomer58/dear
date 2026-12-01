/**
 * ASSET MANIFEST: every image in the game is listed here by texture key.
 *
 * HOW TO REPLACE A PLACEHOLDER WITH YOUR OWN IMAGE
 * 1. Put the file in `public/assets/` (PNG with transparency, or JPG for backgrounds).
 * 2. Set `file` for that key, e.g. `teacher: { file: 'teacher.png', width: 360, height: 520 }`.
 * 3. Reload. The image is drawn at `width` x `height` (game units, the screen is 1080 x 1920),
 *    so export your art at that size or at least the same aspect ratio.
 *    `.svg` files are supported too: they are rasterised at `width` x `height`.
 *
 * Leave `file` empty to keep the generated placeholder (see systems/placeholders.ts).
 * If a file fails to load, the game falls back to the placeholder automatically.
 *
 * Adding a new image: add a key here AND a placeholder drawer in systems/placeholders.ts
 * (TypeScript will remind you), then use the key in a scene: `this.add.image(x, y, 'my-key')`.
 */
export interface AssetEntry
{
    file?: string;
    width: number;
    height: number;
}

export const ASSETS = {
    // Backgrounds (full screen, portrait)
    'classroom':     { file: '', width: 1080, height: 1920 },
    'board-bg':      { file: '', width: 1080, height: 1920 },

    // Characters
    'teacher':       { file: '', width: 360, height: 540 },
    'student-1':     { file: '', width: 250, height: 280 },
    'student-2':     { file: '', width: 250, height: 280 },
    'student-3':     { file: '', width: 250, height: 280 },

    // Shared: clue icon in the classroom HUD
    'clue':          { file: '', width: 160, height: 160 },

    // Memory challenge
    'card-back':     { file: '', width: 210, height: 210 },
    'card-front':    { file: '', width: 210, height: 210 },
    'face-apple':    { file: '', width: 130, height: 130 },
    'face-books':    { file: '', width: 130, height: 130 },
    'face-pencil':   { file: '', width: 130, height: 130 },
    'face-globe':    { file: '', width: 130, height: 130 },
    'face-backpack': { file: '', width: 130, height: 130 },
    'face-flask':    { file: '', width: 130, height: 130 },
    'face-ruler':    { file: '', width: 130, height: 130 },
    'face-palette':  { file: '', width: 130, height: 130 },

    // Tap rush challenge (stars and bombs are thrown up, slice the stars)
    'coin':          { file: '', width: 200, height: 200 },
    'bomb':          { file: '', width: 190, height: 190 },

    // Catch challenge
    'bucket':        { file: '', width: 300, height: 210 },
    'item-pray':     { file: '', width: 130, height: 130 },
    'item-kind-words': { file: '', width: 130, height: 130 },
    'item-respect':  { file: '', width: 130, height: 130 },
    'item-sport':    { file: '', width: 130, height: 130 },
    'item-read':     { file: '', width: 130, height: 130 },
    'item-hike':     { file: '', width: 130, height: 130 },
    'item-family':   { file: '', width: 130, height: 130 },
    'item-smoke':    { file: '', width: 130, height: 130 },
    'item-alcohol':  { file: '', width: 130, height: 130 },
    'item-drugs':    { file: '', width: 130, height: 130 },
    'item-gamble':   { file: '', width: 130, height: 130 },
    'item-fight':    { file: '', width: 130, height: 130 },
    'item-steal':    { file: '', width: 130, height: 130 },
    'item-lie':      { file: '', width: 130, height: 130 },
    'item-cheat':    { file: '', width: 130, height: 130 },
    'item-gossip':   { file: '', width: 130, height: 130 },

    // Road crossing challenge. Vehicles and animals should face LEFT (they are mirrored when driving right).
    'crossing-player': { file: '', width: 110, height: 110 },
    'crossing-goal': { file: '', width: 120, height: 110 },
    'baby-bottle':   { file: '', width: 80, height: 80 },
    'car-red':       { file: '', width: 190, height: 105 },
    'car-taxi':      { file: '', width: 190, height: 105 },
    'car-suv':       { file: '', width: 210, height: 110 },
    'truck':         { file: '', width: 300, height: 115 },
    'motorbike':     { file: '', width: 150, height: 100 },
    'bicycle':       { file: '', width: 140, height: 100 },
    'scooter':       { file: '', width: 120, height: 100 },
    'dog':           { file: '', width: 130, height: 100 },

    // Slide puzzle: square photo, cut into tiles in game. Any square image works.
    'puzzle-image':  { file: '', width: 960, height: 960 },

    // Proverb rebus
    'hands':         { file: 'hands.svg', width: 360, height: 280 },
    'speaker':       { file: '', width: 200, height: 200 },

    // Surprise screen
    'surprise-bg':   { file: '', width: 1080, height: 1920 },
    'flower-1':      { file: '', width: 200, height: 200 },
    'flower-2':      { file: '', width: 200, height: 200 },
    'flower-3':      { file: '', width: 200, height: 200 },
    'petal':         { file: '', width: 48, height: 36 }
} satisfies Record<string, AssetEntry>;

export type AssetKey = keyof typeof ASSETS;
