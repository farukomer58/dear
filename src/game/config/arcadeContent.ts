/**
 * Settings and content (word lists, questions, Ottoman texts...) of the arcade games.
 * Kept apart from arcade.ts so the menu list stays readable. Tune difficulty here.
 * Please double-check facts and translations if you change them.
 */
import type { BalloonSettings } from '../scenes/minigames/BalloonGame';
import type { WhackSettings } from '../scenes/minigames/WhackGame';
import type { SnakeSettings } from '../scenes/minigames/SnakeGame';
import type { ShooterSettings } from '../scenes/minigames/ShooterGame';
import type { BreakoutSettings } from '../scenes/minigames/BreakoutGame';
import type { FlapSettings } from '../scenes/minigames/FlapGame';
import type { RunnerSettings } from '../scenes/minigames/RunnerGame';
import type { StackSettings } from '../scenes/minigames/StackGame';
import type { RhythmSettings } from '../scenes/minigames/RhythmGame';
import type { DodgeSettings } from '../scenes/minigames/DodgeGame';
import type { ArcherySettings } from '../scenes/minigames/ArcheryGame';
import type { PongSettings } from '../scenes/minigames/PongGame';
import type { TrafficSettings } from '../scenes/minigames/TrafficGame';
import type { SimonSettings } from '../scenes/minigames/SimonGame';
import type { SchulteSettings } from '../scenes/minigames/SchulteGame';
import type { OddOneSettings } from '../scenes/minigames/OddOneGame';
import type { StroopSettings } from '../scenes/minigames/StroopGame';
import type { MathRushSettings } from '../scenes/minigames/MathRushGame';
import type { MergeSettings } from '../scenes/minigames/MergeGame';
import type { SudokuSettings } from '../scenes/minigames/SudokuGame';
import type { LightsSettings } from '../scenes/minigames/LightsGame';
import type { MinesSettings } from '../scenes/minigames/MinesGame';
import type { PipesSettings } from '../scenes/minigames/PipesGame';
import type { HanoiSettings } from '../scenes/minigames/HanoiGame';
import type { WordGuessSettings } from '../scenes/minigames/WordGuessGame';
import type { HangmanSettings } from '../scenes/minigames/HangmanGame';
import type { AnagramSettings } from '../scenes/minigames/AnagramGame';
import type { WordSearchSettings } from '../scenes/minigames/WordSearchGame';
import type { NonogramSettings } from '../scenes/minigames/NonogramGame';
import type { FloodSettings } from '../scenes/minigames/FloodGame';
import type { CodeBreakerSettings } from '../scenes/minigames/CodeBreakerGame';
import type { ConnectFourSettings } from '../scenes/minigames/ConnectFourGame';
import type { MangalaSettings } from '../scenes/minigames/MangalaGame';
import type { Match3Settings } from '../scenes/minigames/Match3Game';
import type { BlockPuzzleSettings } from '../scenes/minigames/BlockPuzzleGame';
import type { ElifbaSettings } from '../scenes/minigames/ElifbaGame';
import type { MatchPairsSettings } from '../scenes/minigames/MatchPairsGame';
import type { TranslateSettings } from '../scenes/minigames/TranslateGame';
import type { SpellSettings } from '../scenes/minigames/SpellGame';
import type { TimelineSettings } from '../scenes/minigames/TimelineGame';
import type { TrueFalseSettings } from '../scenes/minigames/TrueFalseGame';
import type { QuizSettings } from '../scenes/minigames/QuizGame';
import type { ClockSettings } from '../scenes/minigames/ClockGame';

export const BALLOONS: BalloonSettings = {
    waves: [
        { count: 18, colors: 3, speed: [260, 360], everyMs: 520, targetShare: 0.45 },
        { count: 24, colors: 4, speed: [320, 440], everyMs: 440, targetShare: 0.4 },
        { count: 30, colors: 5, speed: [380, 540], everyMs: 360, targetShare: 0.35 }
    ],
    lives: 4
};

export const WHACK: WhackSettings = {
    lives: 3,
    goldPoints: 3,
    stages: [
        { goal: 12, seconds: 30, upMs: 1150, everyMs: 750, maxUp: 2, friendChance: 0.12, goldChance: 0.08 },
        { goal: 18, seconds: 30, upMs: 900, everyMs: 560, maxUp: 3, friendChance: 0.2, goldChance: 0.08 },
        { goal: 24, seconds: 30, upMs: 700, everyMs: 430, maxUp: 4, friendChance: 0.28, goldChance: 0.1 }
    ]
};

/** Snake grid is 15 x 19 cells; the snake starts on row 16 heading right, keep walls off cells 2–10 of that row. */
export const SNAKE: SnakeSettings = {
    lives: 3,
    minStepMs: 85,
    stages: [
        { apples: 8, stepMs: 190, walls: [] },
        { apples: 10, stepMs: 165, walls: [[3, 4, 9, 1], [3, 12, 9, 1]] },
        { apples: 12, stepMs: 145, walls: [[7, 2, 1, 6], [7, 11, 1, 4], [2, 9, 4, 1], [9, 9, 4, 1], [0, 0, 3, 1], [12, 0, 3, 1]] }
    ]
};

export const SHOOTER: ShooterSettings = {
    lives: 3,
    bossHp: 70,
    powerUpChance: 0.12,
    waves: [
        { rows: 2, cols: 5, hp: 1, fireRate: 0.6, diveRate: 0.2 },
        { rows: 3, cols: 6, hp: 1, fireRate: 0.9, diveRate: 0.35 },
        { rows: 3, cols: 6, hp: 2, fireRate: 1.2, diveRate: 0.5 }
    ]
};

export const BREAKOUT: BreakoutSettings = {
    lives: 3,
    speed: [820, 1250],
    levels: [
        ['11111111', '11111111', '11*11*11', '11111111'],
        ['2.2..2.2', '12122121', '1*1111*1', '.111111.', '..1111..'],
        ['3.3333.3', '22*22*22', '21111112', '2.1111.2', '2*1..1*2', '22222222']
    ]
};

export const FLAP: FlapSettings = {
    lives: 3,
    stages: [
        { gates: 6, gap: 470, speed: 330, spacing: 560 },
        { gates: 8, gap: 420, speed: 380, spacing: 520 },
        { gates: 10, gap: 380, speed: 430, spacing: 500 }
    ]
};

export const RUNNER: RunnerSettings = {
    lives: 3,
    stages: [
        { meters: 150, speed: 560, gap: [650, 1100], kinds: ['low', 'low', 'tall'] },
        { meters: 220, speed: 660, gap: [600, 1000], kinds: ['low', 'tall', 'bird'] },
        { meters: 300, speed: 760, gap: [560, 950], kinds: ['low', 'tall', 'bird', 'bird'] }
    ]
};

export const STACK: StackSettings = {
    floorsPerStage: [8, 8, 9],
    speeds: [480, 640, 800],
    startWidth: 520,
    lives: 3,
    perfectPx: 10
};

export const RHYTHM: RhythmSettings = {
    missDamage: 12,
    hitHeal: 3,
    songs: [
        { bpm: 92, notes: 28, speed: 700, chordChance: 0, halfBeatChance: 0.1 },
        { bpm: 108, notes: 36, speed: 850, chordChance: 0.12, halfBeatChance: 0.2 },
        { bpm: 124, notes: 44, speed: 1000, chordChance: 0.2, halfBeatChance: 0.3 }
    ]
};

export const DODGE: DodgeSettings = {
    lives: 3,
    shieldRate: 0.06,
    stages: [
        { seconds: 20, everyMs: 520, speed: [380, 560], diagonalChance: 0.15 },
        { seconds: 25, everyMs: 400, speed: [450, 650], diagonalChance: 0.3 },
        { seconds: 30, everyMs: 300, speed: [520, 760], diagonalChance: 0.45 }
    ]
};

export const ARCHERY: ArcherySettings = {
    rounds: [
        { arrows: 5, needed: 30, targetX: 880, moveAmp: 0, moveSpeed: 0, wind: 0, guide: 0.45 },
        { arrows: 5, needed: 30, targetX: 920, moveAmp: 180, moveSpeed: 1.4, wind: 0, guide: 0.3 },
        { arrows: 6, needed: 32, targetX: 950, moveAmp: 220, moveSpeed: 1.9, wind: -160, guide: 0.18 }
    ]
};

export const PONG: PongSettings = {
    pointsToWin: 7,
    speed: [800, 1500],
    aiSpeed: [620, 950],
    aiError: 120
};

export const TRAFFIC: TrafficSettings = {
    lives: 3,
    fuelPerSecond: 5,
    fuelRefill: 35,
    stages: [
        { meters: 1500, speed: 700, everyMs: [700, 1100] },
        { meters: 2000, speed: 850, everyMs: [550, 950] },
        { meters: 2500, speed: 1000, everyMs: [450, 800] }
    ]
};

export const SIMON: SimonSettings = {
    goal: 12,
    lives: 3,
    tempo: [[4, 650], [8, 500], [99, 380]],
    shuffleFrom: 8
};

export const SCHULTE: SchulteSettings = {
    penalty: 2,
    stages: [
        { size: 4, reverse: false, seconds: 25, reshuffle: false },
        { size: 5, reverse: false, seconds: 40, reshuffle: false },
        { size: 5, reverse: true, seconds: 45, reshuffle: false },
        { size: 4, reverse: false, seconds: 35, reshuffle: true }
    ]
};

export const ODD_ONE: OddOneSettings = {
    goal: 25,
    seconds: 40,
    bonus: 1,
    penalty: 3,
    difference: [0.2, 0.045],
    gridSize: [2, 8]
};

export const STROOP: StroopSettings = {
    goal: 30,
    seconds: 40,
    bonus: 1,
    penalty: 3,
    shuffleFrom: 10,
    mixFrom: 18
};

export const MENTAL_MATH: MathRushSettings = {
    numerals: 'latin',
    penalty: 3,
    stages: [
        { ops: ['+', '-'], range: [2, 20], count: 8, seconds: 40 },
        { ops: ['+', '-'], range: [10, 99], count: 8, seconds: 55 },
        { ops: ['×', '÷'], range: [2, 12], count: 8, seconds: 55 },
        { ops: ['+', '-', '×'], range: [3, 15], count: 8, seconds: 60, missing: true }
    ]
};

export const TIMES_TABLE: MathRushSettings = {
    numerals: 'latin',
    penalty: 3,
    stages: [
        { ops: ['×'], range: [2, 5], count: 10, seconds: 40 },
        { ops: ['×'], range: [3, 9], count: 10, seconds: 45 },
        { ops: ['×', '÷'], range: [4, 12], count: 10, seconds: 60, missing: true }
    ]
};

/** Ottoman (Arabic-Indic) digits: ٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ = 0–9. The last stage hides the modern digits on the keys. */
export const OTTOMAN_NUMBERS: MathRushSettings = {
    numerals: 'ottoman',
    penalty: 3,
    stages: [
        { ops: ['+'], range: [1, 9], count: 8, seconds: 60, latinHints: true },
        { ops: ['+', '-'], range: [5, 30], count: 8, seconds: 70, latinHints: true },
        { ops: ['+', '-', '×'], range: [2, 12], count: 8, seconds: 75, latinHints: false }
    ]
};

export const MERGE: MergeSettings = {
    target: 512,
    undos: 3
};

export const SUDOKU: SudokuSettings = {
    mistakes: 5,
    stages: [
        { box: [2, 2], holes: 10 },
        { box: [2, 3], holes: 22 },
        { box: [3, 3], holes: 46 }
    ]
};

export const LIGHTS: LightsSettings = {
    stages: [
        { size: 3, presses: 3, spare: 3 },
        { size: 4, presses: 5, spare: 4 },
        { size: 5, presses: 7, spare: 5 }
    ]
};

export const MINES: MinesSettings = {
    lives: 2,
    stages: [
        { cols: 8, rows: 10, mines: 10 },
        { cols: 9, rows: 12, mines: 18 }
    ]
};

export const PIPES: PipesSettings = {
    stages: [
        { cols: 4, rows: 4, seconds: 90 },
        { cols: 5, rows: 6, seconds: 150 },
        { cols: 6, rows: 7, seconds: 240 }
    ]
};

export const HANOI: HanoiSettings = {
    stages: [3, 4, 5],
    spare: 6
};

export const WORD_GUESS: WordGuessSettings = {
    rounds: 3,
    tries: 6,
    lives: 2,
    words: [
        'KALEM', 'KİTAP', 'BALIK', 'ÇİÇEK', 'DENİZ', 'GÜNEŞ', 'HAVUÇ', 'ARABA', 'ASLAN', 'BAHÇE',
        'BULUT', 'ÇANTA', 'DOLAP', 'ELMAS', 'HAYAT', 'İNSAN', 'KAVUN', 'KEMAN', 'KÖPEK', 'LİMON',
        'MASAL', 'MEYVE', 'MUTLU', 'ORMAN', 'PAZAR', 'PEMBE', 'SABAH', 'ŞEKER', 'TABAK', 'TAVUK',
        'YAZAR', 'YEMEK', 'AKŞAM', 'CEVİZ', 'DUVAR', 'EKMEK', 'FENER', 'HALKA', 'KARGA', 'KAŞIK',
        'KUMAŞ', 'LAMBA', 'MERAK', 'NİSAN', 'ÖRDEK', 'PAMUK', 'SİMİT', 'SOFRA', 'TÜRKÜ', 'ZAMAN',
        'ÇORBA', 'DÜNYA', 'KİRAZ', 'NOHUT', 'ŞEHİR', 'TAHTA', 'KAHVE', 'BİBER', 'SOĞAN', 'HAMUR',
        'GÜZEL', 'KUZEY', 'GÜNEY', 'HUZUR', 'SABIR', 'BEYAZ', 'SİYAH', 'YEŞİL', 'SAYGI', 'SEVGİ',
        'AYRAN', 'BAKLA', 'ÇAMUR', 'ÇATAL', 'DÜĞME', 'İKLİM', 'KUMRU', 'MARUL', 'ÖĞLEN', 'RESİM',
        'SEPET', 'YILAN', 'ZEBRA'
    ]
};

export const HANGMAN: HangmanSettings = {
    rounds: 5,
    balloons: 6,
    words: [
        { word: 'Karpuz', category: 'Meyve' }, { word: 'Portakal', category: 'Meyve' }, { word: 'Mandalina', category: 'Meyve' },
        { word: 'Şeftali', category: 'Meyve' }, { word: 'Ananas', category: 'Meyve' },
        { word: 'Zürafa', category: 'Hayvan' }, { word: 'Penguen', category: 'Hayvan' }, { word: 'Kaplumbağa', category: 'Hayvan' },
        { word: 'Sincap', category: 'Hayvan' }, { word: 'Timsah', category: 'Hayvan' }, { word: 'Kelebek', category: 'Hayvan' },
        { word: 'İstanbul', category: 'Şehir' }, { word: 'Trabzon', category: 'Şehir' }, { word: 'Erzurum', category: 'Şehir' },
        { word: 'Diyarbakır', category: 'Şehir' }, { word: 'Edirne', category: 'Şehir' }, { word: 'Gaziantep', category: 'Şehir' },
        { word: 'Öğretmen', category: 'Meslek' }, { word: 'Hemşire', category: 'Meslek' }, { word: 'Mimar', category: 'Meslek' },
        { word: 'Çiftçi', category: 'Meslek' }, { word: 'Astronot', category: 'Meslek' },
        { word: 'Şemsiye', category: 'Eşya' }, { word: 'Buzdolabı', category: 'Eşya' }, { word: 'Bilgisayar', category: 'Eşya' },
        { word: 'Yastık', category: 'Eşya' },
        { word: 'Lahmacun', category: 'Yemek' }, { word: 'Mantı', category: 'Yemek' }, { word: 'Künefe', category: 'Yemek' },
        { word: 'Baklava', category: 'Yemek' },
        { word: 'Voleybol', category: 'Spor' }, { word: 'Basketbol', category: 'Spor' }, { word: 'Güreş', category: 'Spor' },
        { word: 'Okçuluk', category: 'Spor' }
    ]
};

/** Listed from short to long: the game asks easier words first. */
export const ANAGRAM: AnagramSettings = {
    count: 10,
    seconds: 150,
    hintCost: 5,
    words: [
        { word: 'Elma', clue: '🍎' }, { word: 'Kedi', clue: '🐱' }, { word: 'Üzüm', clue: '🍇' }, { word: 'Gemi', clue: '🚢' },
        { word: 'Saat', clue: '⌚' }, { word: 'Armut', clue: '🍐' }, { word: 'Balık', clue: '🐟' }, { word: 'Kitap', clue: '📖' },
        { word: 'Güneş', clue: '☀️' }, { word: 'Kalem', clue: '✏️' }, { word: 'Aslan', clue: '🦁' }, { word: 'Bulut', clue: '☁️' },
        { word: 'Limon', clue: '🍋' }, { word: 'Gitar', clue: '🎸' }, { word: 'Karpuz', clue: '🍉' }, { word: 'Şimşek', clue: '⚡' },
        { word: 'Tavşan', clue: '🐰' }, { word: 'Kaplan', clue: '🐯' }, { word: 'Yıldız', clue: '⭐' }, { word: 'Gözlük', clue: '👓' },
        { word: 'Kamyon', clue: '🚚' }, { word: 'Piyano', clue: '🎹' }, { word: 'Şemsiye', clue: '☂️' }, { word: 'Kelebek', clue: '🦋' },
        { word: 'Domates', clue: '🍅' }, { word: 'Patates', clue: '🥔' }, { word: 'Penguen', clue: '🐧' }, { word: 'Telefon', clue: '📱' },
        { word: 'Anahtar', clue: '🔑' }, { word: 'Bisiklet', clue: '🚲' }, { word: 'Çikolata', clue: '🍫' }, { word: 'Portakal', clue: '🍊' },
        { word: 'Dondurma', clue: '🍦' }, { word: 'Kaplumbağa', clue: '🐢' }
    ]
};

export const WORD_SEARCH: WordSearchSettings = {
    size: 10,
    seconds: 150,
    directions: ['easy', 'diagonal', 'all'],
    puzzles: [
        { theme: 'Meyveler 🍎', words: ['Elma', 'Armut', 'Kiraz', 'Üzüm', 'Çilek', 'Muz', 'Karpuz', 'Erik'] },
        { theme: 'Hayvanlar 🐾', words: ['Aslan', 'Kaplan', 'Zürafa', 'Penguen', 'Tavşan', 'Kedi', 'Köpek', 'Balık'] },
        { theme: 'Osmanlı 🏛️', words: ['Padişah', 'Saray', 'Vezir', 'Yeniçeri', 'Kervan', 'Hamam', 'Lale', 'Divan'] }
    ]
};

export const NONOGRAM: NonogramSettings = {
    pictures: [
        { name: 'Kalp', rows: ['.#.#.', '#####', '#####', '.###.', '..#..'] },
        { name: 'Ev', rows: ['...##...', '..####..', '.######.', '########', '.#....#.', '.#.##.#.', '.#.##.#.', '.######.'] },
        {
            name: 'Lale',
            rows: ['.#..##..#.', '.##.##.##.', '.########.', '.########.', '..######..', '...####...', '....##....', '##..##..##', '.##.##.##.', '..######..']
        }
    ]
};

export const FLOOD: FloodSettings = {
    stages: [
        { size: 8, colors: 4, spare: 1 },
        { size: 10, colors: 5, spare: 1 },
        { size: 12, colors: 6, spare: 1 }
    ]
};

export const CODE_BREAKER: CodeBreakerSettings = {
    stages: [
        { digits: 3, tries: 8 },
        { digits: 4, tries: 10 }
    ]
};

export const CONNECT_FOUR: ConnectFourSettings = {
    aiDepth: [2, 4, 6]
};

export const MANGALA: MangalaSettings = {
    stonesPerPit: 4,
    aiDepth: 3
};

export const MATCH3: Match3Settings = {
    stages: [
        { target: 900, moves: 20, kinds: 5 },
        { target: 1500, moves: 22, kinds: 6 },
        { target: 2200, moves: 24, kinds: 6 }
    ]
};

export const BLOCK_PUZZLE: BlockPuzzleSettings = {
    target: 400
};

// ---------------------------------------------------------------------------
// Osmanlıca (Ottoman Turkish). Spellings follow late-Ottoman usage; please double-check if you edit.
// ---------------------------------------------------------------------------

/** The Ottoman alphabet. `group`: letters that differ only by dots (used as tricky wrong answers). */
export const ELIFBA: ElifbaSettings = {
    perStage: [10, 8, 8],
    lives: 3,
    letters: [
        { char: 'ا', name: 'Elif', sound: 'a, e', group: 'elif', joins: false },
        { char: 'ب', name: 'Be', sound: 'b', group: 'be', joins: true },
        { char: 'پ', name: 'Pe', sound: 'p', group: 'be', joins: true },
        { char: 'ت', name: 'Te', sound: 't', group: 'be', joins: true },
        { char: 'ث', name: 'Se', sound: 's', group: 'be', joins: true },
        { char: 'ج', name: 'Cim', sound: 'c', group: 'cim', joins: true },
        { char: 'چ', name: 'Çim', sound: 'ç', group: 'cim', joins: true },
        { char: 'ح', name: 'Ha', sound: 'h', group: 'cim', joins: true },
        { char: 'خ', name: 'Hı', sound: 'h', group: 'cim', joins: true },
        { char: 'د', name: 'Dal', sound: 'd', group: 'dal', joins: false },
        { char: 'ذ', name: 'Zel', sound: 'z', group: 'dal', joins: false },
        { char: 'ر', name: 'Re', sound: 'r', group: 're', joins: false },
        { char: 'ز', name: 'Ze', sound: 'z', group: 're', joins: false },
        { char: 'ژ', name: 'Je', sound: 'j', group: 're', joins: false },
        { char: 'س', name: 'Sin', sound: 's', group: 'sin', joins: true },
        { char: 'ش', name: 'Şın', sound: 'ş', group: 'sin', joins: true },
        { char: 'ص', name: 'Sad', sound: 's', group: 'sad', joins: true },
        { char: 'ض', name: 'Dad', sound: 'd, z', group: 'sad', joins: true },
        { char: 'ط', name: 'Tı', sound: 't', group: 'ti', joins: true },
        { char: 'ظ', name: 'Zı', sound: 'z', group: 'ti', joins: true },
        { char: 'ع', name: 'Ayın', sound: '‘', group: 'ayin', joins: true },
        { char: 'غ', name: 'Gayın', sound: 'ğ, g', group: 'ayin', joins: true },
        { char: 'ف', name: 'Fe', sound: 'f', group: 'fe', joins: true },
        { char: 'ق', name: 'Kaf', sound: 'k', group: 'fe', joins: true },
        { char: 'ک', name: 'Kef', sound: 'k, g', group: 'kef', joins: true },
        { char: 'گ', name: 'Gef', sound: 'g', group: 'kef', joins: true },
        { char: 'ڭ', name: 'Nef', sound: 'n', group: 'kef', joins: true },
        { char: 'ل', name: 'Lam', sound: 'l', group: 'lam', joins: true },
        { char: 'م', name: 'Mim', sound: 'm', group: 'mim', joins: true },
        { char: 'ن', name: 'Nun', sound: 'n', group: 'be', joins: true },
        { char: 'و', name: 'Vav', sound: 'v, o, ö, u, ü', group: 'vav', joins: false },
        { char: 'ه', name: 'He', sound: 'h, e, a', group: 'he', joins: true },
        { char: 'ی', name: 'Ye', sound: 'y, ı, i', group: 'ye', joins: true }
    ]
};

export const OTTOMAN_WORDS: MatchPairsSettings = {
    goal: 15,
    visible: 5,
    seconds: 120,
    penalty: 4,
    leftFont: 'ottoman',
    leftTitle: 'Osmanlıca',
    rightTitle: 'Türkçe',
    pairs: [
        ['کتاب', 'kitap'], ['قلم', 'kalem'], ['مکتب', 'okul (mektep)'], ['معلم', 'öğretmen'], ['پدر', 'baba (peder)'],
        ['والده', 'anne (valide)'], ['برادر', 'kardeş (birader)'], ['صو', 'su'], ['آتش', 'ateş'], ['گونش', 'güneş'],
        ['آی', 'ay'], ['یلدیز', 'yıldız'], ['آغاج', 'ağaç'], ['چیچک', 'çiçek'], ['قوش', 'kuş'], ['کدی', 'kedi'],
        ['اکمک', 'ekmek'], ['شهر', 'şehir'], ['کوی', 'köy'], ['محبت', 'sevgi'], ['علم', 'bilgi (ilim)'],
        ['دنیا', 'dünya'], ['حیات', 'hayat'], ['زمان', 'zaman'], ['قلب', 'kalp'], ['دوست', 'dost'], ['صباح', 'sabah'],
        ['آقشام', 'akşam'], ['گیجه', 'gece'], ['مکتوب', 'mektup'], ['خانه', 'ev (hane)'], ['کوچک', 'küçük'],
        ['بیوک', 'büyük'], ['گوزل', 'güzel'], ['استانبول', 'İstanbul']
    ]
};

/** Sentences from easy to hard. `answer` is modern Turkish (old words like mekteb → okul are translated). */
export const OTTOMAN_SENTENCES: TranslateSettings = {
    count: 10,
    lives: 3,
    decoys: 4,
    readings: 4,
    items: [
        { ottoman: 'صو حیاتدر', reading: 'Su hayattır', answer: 'Su hayattır' },
        { ottoman: 'کدی سوت ایچدی', reading: 'Kedi süt içti', answer: 'Kedi süt içti' },
        { ottoman: 'اکمک ییورز', reading: 'Ekmek yiyoruz', answer: 'Ekmek yiyoruz' },
        { ottoman: 'بو کتاب گوزلدر', reading: 'Bu kitab güzeldir', answer: 'Bu kitap güzeldir' },
        { ottoman: 'آنه‌م اوده‌در', reading: 'Annem evdedir', answer: 'Annem evdedir' },
        { ottoman: 'مکتبه گیدییورم', reading: 'Mektebe gidiyorum', answer: 'Okula gidiyorum' },
        { ottoman: 'سزی چوق سویورم', reading: 'Sizi çok seviyorum', answer: 'Sizi çok seviyorum' },
        { ottoman: 'دنیا یووارلاقدر', reading: 'Dünya yuvarlaktır', answer: 'Dünya yuvarlaktır' },
        { ottoman: 'پدرم کتاب اوقویور', reading: 'Pederim kitab okuyor', answer: 'Babam kitap okuyor' },
        { ottoman: 'معلم درس ویریور', reading: 'Muallim ders veriyor', answer: 'Öğretmen ders veriyor' },
        { ottoman: 'هوا بو گون چوق صوغوق', reading: 'Hava bu gün çok soğuk', answer: 'Hava bu gün çok soğuk' },
        { ottoman: 'چوجقلر باغچه‌ده اوینایور', reading: 'Çocuklar bahçede oynuyor', answer: 'Çocuklar bahçede oynuyor' },
        { ottoman: 'کوچک قوش آغاجده اوتویور', reading: 'Küçük kuş ağaçta ötüyor', answer: 'Küçük kuş ağaçta ötüyor' },
        { ottoman: 'استانبول گوزل بر شهردر', reading: 'İstanbul güzel bir şehirdir', answer: 'İstanbul güzel bir şehirdir' },
        { ottoman: 'قارداشم ایله بازاره گیتدک', reading: 'Kardaşım ile bazara gittik', answer: 'Kardeşim ile pazara gittik' }
    ]
};

export const OTTOMAN_PROVERBS: TranslateSettings = {
    count: 8,
    lives: 3,
    decoys: 4,
    readings: 3,
    items: [
        { ottoman: 'دوست آجی سویلر', reading: 'Dost acı söyler', answer: 'Dost acı söyler' },
        { ottoman: 'آچ آیی اوینامز', reading: 'Aç ayı oynamaz', answer: 'Aç ayı oynamaz' },
        { ottoman: 'آز اولسون اوز اولسون', reading: 'Az olsun öz olsun', answer: 'Az olsun öz olsun' },
        { ottoman: 'آغاج یاش ایکن اگیلیر', reading: 'Ağaç yaş iken eğilir', answer: 'Ağaç yaşken eğilir' },
        { ottoman: 'طاملایه طاملایه گول اولور', reading: 'Damlaya damlaya göl olur', answer: 'Damlaya damlaya göl olur' },
        { ottoman: 'ایشله‌ین دمیر پاس طوتماز', reading: 'İşleyen demir pas tutmaz', answer: 'İşleyen demir pas tutmaz' },
        { ottoman: 'صاقلا صامانی گلیر زمانی', reading: 'Sakla samanı gelir zamanı', answer: 'Sakla samanı gelir zamanı' },
        { ottoman: 'کسکین سرکه کوپنه ضرر', reading: 'Keskin sirke küpüne zarar', answer: 'Keskin sirke küpüne zarar' },
        { ottoman: 'اوزوم اوزومه باقه باقه قرارر', reading: 'Üzüm üzüme baka baka kararır', answer: 'Üzüm üzüme baka baka kararır' },
        { ottoman: 'صبر ایدن درویش مرادینه ایرمش', reading: 'Sabr eden derviş murâdına ermiş', answer: 'Sabreden derviş muradına ermiş' },
        { ottoman: 'طاتلی دیل ییلانی دلیگندن چیقاریر', reading: 'Tatlı dil yılanı deliğinden çıkarır', answer: 'Tatlı dil yılanı deliğinden çıkarır' },
        { ottoman: 'بیلمه‌مک عیب دگل اوگرنمه‌مک عیبدر', reading: 'Bilmemek ayıb değil, öğrenmemek ayıbdır', answer: 'Bilmemek ayıp değil öğrenmemek ayıptır' }
    ]
};

/** Short words first. `letters` in writing order; the game joins them like the script does. */
export const OTTOMAN_SPELLING: SpellSettings = {
    count: 10,
    lives: 3,
    decoys: 5,
    words: [
        { word: 'su', emoji: '💧', letters: ['ص', 'و'] },
        { word: 'ay', emoji: '🌙', letters: ['آ', 'ی'] },
        { word: 'gül', emoji: '🌹', letters: ['گ', 'ل'] },
        { word: 'kalem', emoji: '✏️', letters: ['ق', 'ل', 'م'] },
        { word: 'kuş', emoji: '🐦', letters: ['ق', 'و', 'ش'] },
        { word: 'kalp', emoji: '❤️', letters: ['ق', 'ل', 'ب'] },
        { word: 'kedi', emoji: '🐱', letters: ['ک', 'د', 'ی'] },
        { word: 'anne', emoji: '👩', letters: ['آ', 'ن', 'ه'] },
        { word: 'şehir', emoji: '🏙️', letters: ['ش', 'ه', 'ر'] },
        { word: 'kitap', emoji: '📖', letters: ['ک', 'ت', 'ا', 'ب'] },
        { word: 'baba', emoji: '👨', letters: ['ب', 'ا', 'ب', 'ا'] },
        { word: 'dost', emoji: '🤝', letters: ['د', 'و', 'س', 'ت'] },
        { word: 'selam', emoji: '👋', letters: ['س', 'ل', 'ا', 'م'] },
        { word: 'çiçek', emoji: '🌸', letters: ['چ', 'ی', 'چ', 'ک'] },
        { word: 'ağaç', emoji: '🌳', letters: ['آ', 'غ', 'ا', 'ج'] },
        { word: 'güneş', emoji: '☀️', letters: ['گ', 'و', 'ن', 'ش'] },
        { word: 'ekmek', emoji: '🍞', letters: ['ا', 'ک', 'م', 'ک'] },
        { word: 'dünya', emoji: '🌍', letters: ['د', 'ن', 'ی', 'ا'] },
        { word: 'elma', emoji: '🍎', letters: ['آ', 'ل', 'م', 'ه'] },
        { word: 'kapı', emoji: '🚪', letters: ['ق', 'ا', 'پ', 'و'] },
        { word: 'balık', emoji: '🐟', letters: ['ب', 'ا', 'ل', 'ق'] },
        { word: 'yıldız', emoji: '⭐', letters: ['ی', 'ل', 'د', 'ی', 'ز'] }
    ]
};

// ---------------------------------------------------------------------------
// Öğren (learning)
// ---------------------------------------------------------------------------

export const ENGLISH_WORDS: MatchPairsSettings = {
    goal: 20,
    visible: 5,
    seconds: 120,
    penalty: 4,
    leftTitle: 'English',
    rightTitle: 'Türkçe',
    pairs: [
        ['apple', 'elma'], ['book', 'kitap'], ['water', 'su'], ['house', 'ev'], ['friend', 'arkadaş'], ['school', 'okul'],
        ['teacher', 'öğretmen'], ['flower', 'çiçek'], ['sun', 'güneş'], ['moon', 'ay'], ['star', 'yıldız'], ['tree', 'ağaç'],
        ['bird', 'kuş'], ['cat', 'kedi'], ['dog', 'köpek'], ['bread', 'ekmek'], ['city', 'şehir'], ['heart', 'kalp'],
        ['world', 'dünya'], ['life', 'hayat'], ['time', 'zaman'], ['morning', 'sabah'], ['evening', 'akşam'], ['night', 'gece'],
        ['beautiful', 'güzel'], ['small', 'küçük'], ['big', 'büyük'], ['happy', 'mutlu'], ['to read', 'okumak'],
        ['to write', 'yazmak'], ['to learn', 'öğrenmek'], ['to remember', 'hatırlamak'], ['to forget', 'unutmak'],
        ['hope', 'umut'], ['patience', 'sabır'], ['gift', 'hediye'], ['window', 'pencere'], ['door', 'kapı'],
        ['sea', 'deniz'], ['mountain', 'dağ'], ['rain', 'yağmur']
    ]
};

export const ESMA: MatchPairsSettings = {
    goal: 15,
    visible: 5,
    seconds: 150,
    penalty: 4,
    leftTitle: 'İsim',
    rightTitle: 'Anlamı',
    pairs: [
        ['Er-Rahmân', 'Herkese merhamet eden'], ['Er-Rahîm', 'Müminlere merhamet eden'], ['El-Melik', 'Mülkün gerçek sahibi'],
        ['El-Kuddûs', 'Her eksiklikten uzak'], ['Es-Selâm', 'Esenlik veren'], ['El-Mü\'min', 'Güven veren'],
        ['El-Azîz', 'Mağlup edilmeyen'], ['El-Hâlık', 'Yaratan'], ['El-Gaffâr', 'Çok bağışlayan'], ['Er-Rezzâk', 'Rızık veren'],
        ['El-Alîm', 'Her şeyi bilen'], ['Es-Semî\'', 'Her şeyi işiten'], ['El-Basîr', 'Her şeyi gören'], ['El-Hakîm', 'Hikmet sahibi'],
        ['El-Vedûd', 'Çok seven'], ['El-Kerîm', 'İkramı bol, cömert'], ['El-Latîf', 'Lütfu bol'], ['El-Hafîz', 'Koruyan'],
        ['El-Vehhâb', 'Karşılıksız veren'], ['Es-Sabûr', 'Çok sabırlı'], ['El-Hayy', 'Diri, ölümsüz'], ['El-Afüvv', 'Affeden'],
        ['Er-Raûf', 'Çok şefkatli'], ['En-Nûr', 'Nur veren'], ['El-Hâdî', 'Doğru yolu gösteren'], ['El-Fettâh', 'Hayır kapılarını açan']
    ]
};

export const OTTOMAN_HISTORY: TimelineSettings = {
    rounds: 3,
    perRound: [4, 5, 6],
    lives: 3,
    events: [
        { text: 'Malazgirt Zaferi', year: 1071 },
        { text: 'Osmanlı Beyliği\'nin kuruluşu', year: 1299 },
        { text: 'Bursa\'nın fethi', year: 1326 },
        { text: 'I. Kosova Savaşı', year: 1389 },
        { text: 'Ankara Savaşı', year: 1402 },
        { text: 'İstanbul\'un fethi', year: 1453 },
        { text: 'Mısır Seferi (Ridaniye)', year: 1517 },
        { text: 'Mohaç Meydan Muharebesi', year: 1526 },
        { text: 'Preveze Deniz Zaferi', year: 1538 },
        { text: 'Süleymaniye Camii tamamlandı', year: 1557 },
        { text: 'Sultanahmet Camii tamamlandı', year: 1616 },
        { text: 'II. Viyana Kuşatması', year: 1683 },
        { text: 'Karlofça Antlaşması', year: 1699 },
        { text: 'İbrahim Müteferrika matbaası', year: 1727 },
        { text: 'Küçük Kaynarca Antlaşması', year: 1774 },
        { text: 'Yeniçeri Ocağı kaldırıldı', year: 1826 },
        { text: 'Tanzimat Fermanı', year: 1839 },
        { text: 'I. Meşrutiyet', year: 1876 },
        { text: 'II. Meşrutiyet', year: 1908 },
        { text: 'Çanakkale Zaferi', year: 1915 },
        { text: 'Saltanatın kaldırılması', year: 1922 }
    ]
};

export const INVENTIONS: TimelineSettings = {
    rounds: 3,
    perRound: [4, 5, 6],
    lives: 3,
    events: [
        { text: 'Gutenberg matbaası', year: 1440 },
        { text: 'Teleskop', year: 1608 },
        { text: 'Barometre', year: 1643 },
        { text: 'Buhar makinesi (Newcomen)', year: 1712 },
        { text: 'Paratoner (Franklin)', year: 1752 },
        { text: 'Elektrik pili (Volta)', year: 1800 },
        { text: 'İlk fotoğraf', year: 1826 },
        { text: 'Telefon (Bell)', year: 1876 },
        { text: 'Ampul (Edison)', year: 1879 },
        { text: 'Benzinli otomobil (Benz)', year: 1886 },
        { text: 'Radyo (Marconi)', year: 1895 },
        { text: 'Uçak (Wright kardeşler)', year: 1903 },
        { text: 'Televizyonun ilk gösterimi', year: 1926 },
        { text: 'Penisilin (Fleming)', year: 1928 },
        { text: 'İlk elektronik bilgisayar (ENIAC)', year: 1945 },
        { text: 'Uzaya çıkan ilk insan', year: 1961 },
        { text: 'Ay\'a ilk adım', year: 1969 },
        { text: 'World Wide Web', year: 1991 },
        { text: 'Dokunmatik akıllı telefon', year: 2007 }
    ]
};

export const TRUE_FALSE: TrueFalseSettings = {
    count: 15,
    lives: 3,
    secondsPerCard: 12,
    statements: [
        { text: 'Dünya, Güneş\'in etrafında döner.', answer: true },
        { text: 'Ay kendi ışığını üretir.', answer: false, note: 'Ay, Güneş\'in ışığını yansıtır.' },
        { text: 'Deniz seviyesinde su 100 °C\'de kaynar.', answer: true },
        { text: 'Örümcekler birer böcektir.', answer: false, note: 'Örümceklerin 8 bacağı var; böcek değil, örümceğimsidir.' },
        { text: 'Yunuslar memelidir.', answer: true, note: 'Yavrularını emzirir, akciğerle nefes alırlar.' },
        { text: 'Yetişkin bir insanda 206 kemik vardır.', answer: true },
        { text: 'Türkiye\'nin başkenti İstanbul\'dur.', answer: false, note: 'Başkent Ankara\'dır.' },
        { text: 'İnsan kalbi dört odacıklıdır.', answer: true },
        { text: 'Işık, sesten daha hızlıdır.', answer: true, note: 'Bu yüzden şimşeği gökgürültüsünden önce görürüz.' },
        { text: 'Penguenler Kuzey Kutbu\'nda yaşar.', answer: false, note: 'Penguenler güney yarımkürede yaşar.' },
        { text: 'Bitkiler fotosentezle oksijen üretir.', answer: true },
        { text: 'Mars\'a "Kızıl Gezegen" denir.', answer: true },
        { text: 'Güneş bir yıldızdır.', answer: true },
        { text: 'Altın sudan hafiftir.', answer: false, note: 'Altın, sudan yaklaşık 19 kat ağırdır.' },
        { text: 'Develer hörgüçlerinde su depolar.', answer: false, note: 'Hörgüçte yağ depolanır.' },
        { text: 'Süleymaniye Camii\'nin mimarı Mimar Sinan\'dır.', answer: true },
        { text: 'İstanbul 1453\'te fethedildi.', answer: true },
        { text: 'Dünyanın en yüksek dağı Everest\'tir.', answer: true },
        { text: 'Ahtapotun üç kalbi vardır.', answer: true },
        { text: 'Domates, bitkibilimde bir meyvedir.', answer: true, note: 'Tohumlarını taşıdığı için.' },
        { text: 'Yarasalar kördür.', answer: false, note: 'Görebilirler; karanlıkta ses yankısıyla da yön bulurlar.' },
        { text: 'Ses uzay boşluğunda yayılmaz.', answer: true },
        { text: 'Türkiye\'nin en yüksek dağı Ağrı Dağı\'dır.', answer: true },
        { text: 'Türkiye\'nin en büyük gölü Van Gölü\'dür.', answer: true },
        { text: 'Pamukkale Antalya\'dadır.', answer: false, note: 'Pamukkale Denizli\'dedir.' },
        { text: 'Kur\'an-ı Kerim\'de 114 sure vardır.', answer: true },
        { text: 'Dünyanın iki doğal uydusu vardır.', answer: false, note: 'Tek doğal uydusu Ay\'dır.' },
        { text: 'Bal, doğru saklanırsa çok uzun yıllar bozulmaz.', answer: true },
        { text: 'Bukalemunlar yalnızca saklanmak için renk değiştirir.', answer: false, note: 'Renk değişimi daha çok ruh hâli ve ısıyla ilgilidir.' },
        { text: 'Kutup ayılarının derisi siyahtır.', answer: true, note: 'Tüyleri ise şeffaftır, beyaz görünür.' }
    ]
};

export const CLOCK: ClockSettings = {
    readCount: 6,
    setCount: 4,
    lives: 3,
    minuteStep: 5
};

/** Builds 4-option questions from [question subject, answer] pairs; wrong options are other answers. */
function choiceQuestions (pairs: [string, string][], ask: (subject: string) => string): QuizSettings['questions']
{
    const answers = [...new Set(pairs.map(([, a]) => a))];
    return pairs.map(([subject, answer]) =>
    {
        const others = answers.filter(a => a !== answer).sort(() => Math.random() - 0.5).slice(0, 3);
        return { q: ask(subject), options: [answer, ...others], answer: 0 };
    });
}

const CAPITAL_PAIRS: [string, string][] = [
    ['Almanya', 'Berlin'], ['Fransa', 'Paris'], ['İtalya', 'Roma'], ['İspanya', 'Madrid'], ['Portekiz', 'Lizbon'],
    ['Yunanistan', 'Atina'], ['Bulgaristan', 'Sofya'], ['Romanya', 'Bükreş'], ['Macaristan', 'Budapeşte'], ['Avusturya', 'Viyana'],
    ['Polonya', 'Varşova'], ['Rusya', 'Moskova'], ['Ukrayna', 'Kiev'], ['Azerbaycan', 'Bakü'], ['Gürcistan', 'Tiflis'],
    ['İran', 'Tahran'], ['Irak', 'Bağdat'], ['Suriye', 'Şam'], ['Mısır', 'Kahire'], ['Suudi Arabistan', 'Riyad'],
    ['Japonya', 'Tokyo'], ['Çin', 'Pekin'], ['Güney Kore', 'Seul'], ['Hindistan', 'Yeni Delhi'], ['Pakistan', 'İslamabad'],
    ['Endonezya', 'Cakarta'], ['Malezya', 'Kuala Lumpur'], ['Kazakistan', 'Astana'], ['Özbekistan', 'Taşkent'], ['Kırgızistan', 'Bişkek'],
    ['Türkmenistan', 'Aşkabat'], ['Kanada', 'Ottava'], ['ABD', 'Washington'], ['Meksika', 'Meksiko'], ['Brezilya', 'Brasilia'],
    ['Arjantin', 'Buenos Aires'], ['Avustralya', 'Kanberra'], ['Birleşik Krallık', 'Londra'], ['Hollanda', 'Amsterdam'], ['Belçika', 'Brüksel'],
    ['İsveç', 'Stockholm'], ['Norveç', 'Oslo'], ['Finlandiya', 'Helsinki'], ['Bosna-Hersek', 'Saraybosna'], ['Arnavutluk', 'Tiran'],
    ['Kuzey Makedonya', 'Üsküp'], ['Fas', 'Rabat'], ['Katar', 'Doha'], ['Ürdün', 'Amman'], ['Lübnan', 'Beyrut'],
    ['Afganistan', 'Kabil'], ['KKTC', 'Lefkoşa'], ['Türkiye', 'Ankara']
];

export const CAPITALS: QuizSettings = {
    questionCount: 12,
    correctToWin: 9,
    secondsPerQuestion: 12,
    fiftyFifty: true,
    extraTime: 8,
    streakFrom: 3,
    questions: choiceQuestions(CAPITAL_PAIRS, country => `🌍 ${country}\nBaşkenti hangisi?`)
};

const PROVINCES = [
    'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Amasya', 'Ankara', 'Antalya', 'Artvin', 'Aydın', 'Balıkesir',
    'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli',
    'Diyarbakır', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkari',
    'Hatay', 'Isparta', 'Mersin', 'İstanbul', 'İzmir', 'Kars', 'Kastamonu', 'Kayseri', 'Kırklareli', 'Kırşehir',
    'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Kahramanmaraş', 'Mardin', 'Muğla', 'Muş', 'Nevşehir',
    'Niğde', 'Ordu', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas', 'Tekirdağ', 'Tokat',
    'Trabzon', 'Tunceli', 'Şanlıurfa', 'Uşak', 'Van', 'Yozgat', 'Zonguldak', 'Aksaray', 'Bayburt', 'Karaman',
    'Kırıkkale', 'Batman', 'Şırnak', 'Bartın', 'Ardahan', 'Iğdır', 'Yalova', 'Karabük', 'Kilis', 'Osmaniye', 'Düzce'
];
const plate = (i: number) => String(i + 1).padStart(2, '0');

/**
 * Plate codes 01–67 follow the old alphabetical order of the provinces (İçel → Mersin, Maraş → Kahramanmaraş,
 * Urfa → Şanlıurfa); 68–81 were added later. So in this list, index + 1 = plate code.
 */
export const PLATES: QuizSettings = {
    questionCount: 12,
    correctToWin: 9,
    secondsPerQuestion: 12,
    fiftyFifty: true,
    extraTime: 8,
    streakFrom: 3,
    questions: [
        ...choiceQuestions(PROVINCES.map((p, i) => [plate(i), p]), code => `🚗 Plaka kodu ${code}\nHangi il?`),
        ...choiceQuestions(PROVINCES.map((p, i) => [p, plate(i)]), name => `🚗 ${name}\nPlaka kodu kaç?`)
    ]
};
