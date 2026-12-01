import type { AssetKey } from './assets';
import { STORY, type LevelDef } from './story';
import * as C from './arcadeContent';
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
import type { ClockSettings } from '../scenes/minigames/ClockGame';

/**
 * OYUN SALONU (arcade): every minigame of the game in one menu, playable any time and in any order.
 * Arcade wins are counted (✓ in the menu) but never award poem clues; the story lessons stay as they are.
 *
 * - Reorder `ARCADE_GAMES` to change the menu order ("Sonraki oyun" follows this order too).
 * - Each entry's `settings` tunes its difficulty; big word/question lists live in arcadeContent.ts.
 * - Story lessons appear here through `fromStory()`, with the same settings as in story.ts.
 * - Several entries may share one scene with different settings (e.g. the quiz or matching games).
 */
export type CategoryId = 'story' | 'action' | 'puzzle' | 'brain' | 'learn' | 'ottoman';

export const CATEGORIES: { id: CategoryId | 'all'; label: string }[] = [
    { id: 'all', label: 'Hepsi' },
    { id: 'story', label: 'Dersler' },
    { id: 'action', label: 'Aksiyon' },
    { id: 'puzzle', label: 'Bulmaca' },
    { id: 'brain', label: 'Zekâ' },
    { id: 'learn', label: 'Öğren' },
    { id: 'ottoman', label: 'Osmanlıca' }
];

interface ArcadeBase
{
    /** Unique id, also used in the save and the `?game=` URL shortcut. */
    id: string;
    title: string;
    /** Icon on the menu card. */
    emoji: string;
    category: CategoryId;
    howToPlay: string;
    background?: AssetKey;
}

/** Story lessons keep their own scene + settings pairing. */
type StoryScene = LevelDef extends infer L ? L extends LevelDef ? { scene: L['scene']; settings: L['settings'] } : never : never;

export type ArcadeDef = ArcadeBase & (
    | StoryScene
    | { scene: 'BalloonGame'; settings: BalloonSettings }
    | { scene: 'WhackGame'; settings: WhackSettings }
    | { scene: 'SnakeGame'; settings: SnakeSettings }
    | { scene: 'ShooterGame'; settings: ShooterSettings }
    | { scene: 'BreakoutGame'; settings: BreakoutSettings }
    | { scene: 'FlapGame'; settings: FlapSettings }
    | { scene: 'RunnerGame'; settings: RunnerSettings }
    | { scene: 'StackGame'; settings: StackSettings }
    | { scene: 'RhythmGame'; settings: RhythmSettings }
    | { scene: 'DodgeGame'; settings: DodgeSettings }
    | { scene: 'ArcheryGame'; settings: ArcherySettings }
    | { scene: 'PongGame'; settings: PongSettings }
    | { scene: 'TrafficGame'; settings: TrafficSettings }
    | { scene: 'SimonGame'; settings: SimonSettings }
    | { scene: 'SchulteGame'; settings: SchulteSettings }
    | { scene: 'OddOneGame'; settings: OddOneSettings }
    | { scene: 'StroopGame'; settings: StroopSettings }
    | { scene: 'MathRushGame'; settings: MathRushSettings }
    | { scene: 'MergeGame'; settings: MergeSettings }
    | { scene: 'SudokuGame'; settings: SudokuSettings }
    | { scene: 'LightsGame'; settings: LightsSettings }
    | { scene: 'MinesGame'; settings: MinesSettings }
    | { scene: 'PipesGame'; settings: PipesSettings }
    | { scene: 'HanoiGame'; settings: HanoiSettings }
    | { scene: 'WordGuessGame'; settings: WordGuessSettings }
    | { scene: 'HangmanGame'; settings: HangmanSettings }
    | { scene: 'AnagramGame'; settings: AnagramSettings }
    | { scene: 'WordSearchGame'; settings: WordSearchSettings }
    | { scene: 'NonogramGame'; settings: NonogramSettings }
    | { scene: 'FloodGame'; settings: FloodSettings }
    | { scene: 'CodeBreakerGame'; settings: CodeBreakerSettings }
    | { scene: 'ConnectFourGame'; settings: ConnectFourSettings }
    | { scene: 'MangalaGame'; settings: MangalaSettings }
    | { scene: 'Match3Game'; settings: Match3Settings }
    | { scene: 'BlockPuzzleGame'; settings: BlockPuzzleSettings }
    | { scene: 'ElifbaGame'; settings: ElifbaSettings }
    | { scene: 'MatchPairsGame'; settings: MatchPairsSettings }
    | { scene: 'TranslateGame'; settings: TranslateSettings }
    | { scene: 'SpellGame'; settings: SpellSettings }
    | { scene: 'TimelineGame'; settings: TimelineSettings }
    | { scene: 'TrueFalseGame'; settings: TrueFalseSettings }
    | { scene: 'ClockGame'; settings: ClockSettings }
);

function fromStory (levelId: string, emoji: string): ArcadeDef
{
    const level = STORY.levels.find(l => l.id === levelId);
    if (!level) throw new Error(`[arcade] No story level "${levelId}"`);
    return {
        id: `story-${level.id}`, title: level.title, emoji, category: 'story', howToPlay: level.howToPlay,
        background: level.background, scene: level.scene, settings: level.settings
    } as ArcadeDef;
}

export const ARCADE_GAMES: ArcadeDef[] = [
    // --- The story lessons -------------------------------------------------
    fromStory('memory', '🃏'),
    fromStory('tap-rush', '⭐'),
    fromStory('healthy-choices', '🧺'),
    fromStory('crossing', '🚸'),
    fromStory('slide-puzzle', '🧩'),
    fromStory('recipe', '🍳'),
    fromStory('quiz', '📿'),
    fromStory('proverb', '🤝'),

    // --- Action ------------------------------------------------------------
    {
        id: 'balloons', scene: 'BalloonGame', title: 'Balon Patlat', emoji: '🎈', category: 'action',
        howToPlay: 'Sadece istenen renkteki balonları patlat! Renk her dalgada değişir, yanlış balon can götürür. 3 dalgayı geç.',
        settings: C.BALLOONS
    },
    {
        id: 'whack', scene: 'WhackGame', title: 'Köstebek Avı', emoji: '🔨', category: 'action',
        howToPlay: 'Deliklerden çıkan köstebeklere vur! Altın köstebek 3 puan. Tavşana sakın vurma, can gider. 3 seviye, her biri daha hızlı.',
        settings: C.WHACK
    },
    {
        id: 'snake', scene: 'SnakeGame', title: 'Yılan', emoji: '🐍', category: 'action',
        howToPlay: 'Parmağını kaydırarak yılanı yönlendir ve elmaları ye. Duvarlara ve kendi kuyruğuna çarpma! 3 seviye.',
        settings: C.SNAKE
    },
    {
        id: 'shooter', scene: 'ShooterGame', title: 'Uzay Devriyesi', emoji: '🚀', category: 'action',
        howToPlay: 'Parmağını sürükleyerek gemiyi uçur, gemi kendisi ateş eder. 3 dalga uzaylıyı ve sonunda büyük UFO\'yu yen! 💠 çift atış verir.',
        settings: C.SHOOTER
    },
    {
        id: 'breakout', scene: 'BreakoutGame', title: 'Tuğla Kır', emoji: '🧱', category: 'action',
        howToPlay: 'Raketi sürükle, topu sektir ve bütün tuğlaları kır. Mor tuğlalar birkaç vuruş ister, sarılar raketi büyütür. 3 seviye.',
        settings: C.BREAKOUT
    },
    {
        id: 'flap', scene: 'FlapGame', title: 'Martı Uçuşu', emoji: '🕊️', category: 'action',
        howToPlay: 'Dokundukça martı kanat çırpar. Minarelerin arasındaki boşluktan geç, denize ve kulelere çarpma! 3 seviye.',
        settings: C.FLAP
    },
    {
        id: 'runner', scene: 'RunnerGame', title: 'Engelli Koşu', emoji: '🏃', category: 'action',
        howToPlay: 'Dokun: zıpla. Havadayken tekrar dokun: çift zıpla. Kartalların altından koş, üstüne zıplama! 🪙 topla, bitiş çizgisine ulaş.',
        settings: C.RUNNER
    },
    {
        id: 'stack', scene: 'StackGame', title: 'Kule Yap', emoji: '🏗️', category: 'action',
        howToPlay: 'Kayan bloğu tam alttakinin üstüne bırakmak için dokun. Taşan kısım kesilir! Üst üste 3 kusursuz bırakış bloğu büyütür.',
        settings: C.STACK
    },
    {
        id: 'rhythm', scene: 'RhythmGame', title: 'Ritim Tutmaca', emoji: '🎵', category: 'action',
        howToPlay: 'Notalar çizgiye geldiği anda o sütuna dokun. Kaçan nota enerjini düşürür. 3 şarkı, her biri daha hızlı!',
        settings: C.RHYTHM
    },
    {
        id: 'dodge', scene: 'DodgeGame', title: 'Meteor Yağmuru', emoji: '☄️', category: 'action',
        howToPlay: 'Parmağını ekranın herhangi bir yerinde sürükle, astronot aynı yöne gider. Meteorlardan kaç, süre bitene kadar dayan! 🛡️ bir darbeyi durdurur.',
        settings: C.DODGE
    },
    {
        id: 'archery', scene: 'ArcheryGame', title: 'Okçuluk', emoji: '🏹', category: 'action',
        howToPlay: 'Ekranda parmağını geriye çek: yön ve güç ayarlanır. Bırakınca ok uçar. Merkez 10 puan! Sonraki turlarda hedef hareket eder ve rüzgâr eser.',
        settings: C.ARCHERY
    },
    {
        id: 'pong', scene: 'PongGame', title: 'Masa Tenisi', emoji: '🏓', category: 'action',
        howToPlay: 'Alttaki raketi sürükle. Topun rakete değdiği yer gidiş açısını belirler. Bilgisayardan önce 7 sayıya ulaş!',
        settings: C.PONG
    },
    {
        id: 'traffic', scene: 'TrafficGame', title: 'Otoyol', emoji: '🚗', category: 'action',
        howToPlay: 'Ekranın soluna ya da sağına dokunarak şerit değiştir. Arabalara çarpma, benzinin bitmeden ⛽ topla. 3 etap!',
        settings: C.TRAFFIC
    },

    // --- Puzzles -----------------------------------------------------------
    {
        id: 'merge', scene: 'MergeGame', title: 'Sayı Birleştir', emoji: '➕', category: 'puzzle',
        howToPlay: 'Kaydırınca bütün kareler o yöne kayar, aynı sayılar birleşip ikiye katlanır. 512 karesini yap! 3 geri alma hakkın var.',
        settings: C.MERGE
    },
    {
        id: 'sudoku', scene: 'SudokuGame', title: 'Sudoku', emoji: '🔳', category: 'puzzle',
        howToPlay: 'Bir kare seç, sonra rakama dokun. Her satır, sütun ve kutuda her rakam bir kez olmalı. 4×4, 6×6 ve 9×9! En fazla 5 hata.',
        settings: C.SUDOKU
    },
    {
        id: 'lights', scene: 'LightsGame', title: 'Işıkları Söndür', emoji: '💡', category: 'puzzle',
        howToPlay: 'Bir lambaya dokununca o lamba ve 4 komşusu yanar/söner. Hamlelerin bitmeden bütün lambaları söndür. Takılırsan ↻ Baştan.',
        settings: C.LIGHTS
    },
    {
        id: 'mines', scene: 'MinesGame', title: 'Mayın Tarlası', emoji: '💣', category: 'puzzle',
        howToPlay: 'Karelere dokunarak kaz. Sayılar komşu karelerdeki mayın sayısıdır. Mayın sandığın kareye uzun bas (ya da bayrak modunu aç). İlk dokunuş her zaman güvenli!',
        settings: C.MINES
    },
    {
        id: 'pipes', scene: 'PipesGame', title: 'Su Tesisatı', emoji: '🚰', category: 'puzzle',
        howToPlay: 'Borulara dokunarak döndür. Musluktaki 💧 suyu bütün 🌱 fidelere ulaştır, hiçbir boru açıkta kalmasın! 3 bahçe.',
        settings: C.PIPES
    },
    {
        id: 'hanoi', scene: 'HanoiGame', title: 'Hanoi Kuleleri', emoji: '🗼', category: 'puzzle',
        howToPlay: 'Bir direğe dokun: en üstteki disk kalkar. Başka direğe dokun: oraya konur. Büyük disk küçüğün üstüne konamaz. Kuleyi 🏁 direğine taşı!',
        settings: C.HANOI
    },
    {
        id: 'word-guess', scene: 'WordGuessGame', title: 'Gizli Kelime', emoji: '🟩', category: 'puzzle',
        howToPlay: '5 harfli gizli kelimeyi 6 denemede bul. 🟩 harf doğru yerde, 🟨 kelimede var ama başka yerde, ⬜ kelimede yok. 3 kelime bul!',
        settings: C.WORD_GUESS
    },
    {
        id: 'hangman', scene: 'HangmanGame', title: 'Balonlu Kelime', emoji: '🔡', category: 'puzzle',
        howToPlay: 'Konusu verilen kelimeyi harf harf tahmin et. Her yanlış harf bir balonu patlatır, balonlar bitmeden 5 kelime bul!',
        settings: C.HANGMAN
    },
    {
        id: 'anagram', scene: 'AnagramGame', title: 'Harf Karıştır', emoji: '🔤', category: 'puzzle',
        howToPlay: 'Resimdeki şeyin adını karışık harflerden kur. Harfe dokun: yerine geçer, tekrar dokun: geri gelir. Kelimeler gittikçe uzar!',
        settings: C.ANAGRAM
    },
    {
        id: 'word-search', scene: 'WordSearchGame', title: 'Kelime Avı', emoji: '🔍', category: 'puzzle',
        howToPlay: 'Gizli kelimeleri bul: parmağını ilk harften son harfe düz bir çizgide kaydır. Önce yatay/dikey, sonra çapraz, en sonunda ters kelimeler!',
        settings: C.WORD_SEARCH
    },
    {
        id: 'nonogram', scene: 'NonogramGame', title: 'Resim Bulmaca', emoji: '🖼️', category: 'puzzle',
        howToPlay: 'Satır ve sütun başındaki sayılar, art arda kaç kare boyanacağını söyler (sırayla, aralarında boşluk). Kareleri boya, gizli resmi ortaya çıkar! Sürükleyerek de boyayabilirsin.',
        settings: C.NONOGRAM
    },
    {
        id: 'flood', scene: 'FloodGame', title: 'Boya Taşkını', emoji: '🌊', category: 'puzzle',
        howToPlay: 'Sol üst köşeden başla: alttaki bir renge dokun, bölgen o renge boyanır ve aynı renkli komşuları yutar. Hamlelerin bitmeden bütün tahtayı tek renk yap!',
        settings: C.FLOOD
    },
    {
        id: 'match3', scene: 'Match3Game', title: 'Meyve Bahçesi', emoji: '🍓', category: 'puzzle',
        howToPlay: 'Yan yana iki meyveyi kaydırarak yer değiştir, aynı meyveden 3 ya da fazlasını hizala. 4\'lü hizalama ✨ yapar: patlayınca satırı ve sütunu temizler! Hamlen bitmeden hedef puana ulaş.',
        settings: C.MATCH3
    },
    {
        id: 'block-puzzle', scene: 'BlockPuzzleGame', title: 'Blok Yerleştir', emoji: '🟦', category: 'puzzle',
        howToPlay: 'Alttaki parçaları sürükleyip tahtaya yerleştir. Dolan satır ve sütunlar silinir; aynı anda çok çizgi = çok puan! Yer kalmadan 400 puana ulaş.',
        settings: C.BLOCK_PUZZLE
    },

    // --- Brain games -------------------------------------------------------
    {
        id: 'simon', scene: 'SimonGame', title: 'Renk Dizisi', emoji: '🚦', category: 'brain',
        howToPlay: 'Yanan renkleri izle, sonra aynı sırayla dokun. Her turda dizi bir uzar. 8. turdan sonra renkler yer değiştirir! 12\'ye ulaş.',
        settings: C.SIMON
    },
    {
        id: 'schulte', scene: 'SchulteGame', title: 'Sayı Avı', emoji: '🔢', category: 'brain',
        howToPlay: 'Sayılara sırayla dokun: 1, 2, 3... Bir seviyede geriye doğru, sonuncusunda da her dokunuşta karışırlar. Yanlış dokunuş süre götürür.',
        settings: C.SCHULTE
    },
    {
        id: 'odd-one', scene: 'OddOneGame', title: 'Farklı Olanı Bul', emoji: '👁️', category: 'brain',
        howToPlay: 'Bir kare diğerlerinden biraz farklı renkte. Onu bul! Karolar küçüldükçe fark da azalır. Her doğru +1 sn, yanlış -3 sn.',
        settings: C.ODD_ONE
    },
    {
        id: 'stroop', scene: 'StroopGame', title: 'Renk Tuzağı', emoji: '🎨', category: 'brain',
        howToPlay: 'Kelimenin anlamına değil, yazının RENGİNE bak ve o rengin düğmesine dokun. İlerledikçe düğmeler karışır ve bazen kelimenin kendisi sorulur!',
        settings: C.STROOP
    },
    {
        id: 'mental-math', scene: 'MathRushGame', title: 'Zihinden Hesap', emoji: '🧮', category: 'brain',
        howToPlay: 'İşlemin sonucunu tuşlarla yaz, doğru sayıda rakam girince kendiliğinden kontrol edilir. 4 seviye: toplama, çıkarma, çarpma, bölme ve eksik sayı.',
        settings: C.MENTAL_MATH
    },
    {
        id: 'code-breaker', scene: 'CodeBreakerGame', title: 'Sayı Bulmaca', emoji: '🔐', category: 'brain',
        howToPlay: 'Tutulan sayıyı bul! Her tahminde +: doğru rakam doğru yerde, −: doğru rakam yanlış yerde. Önce 3, sonra 4 basamaklı.',
        settings: C.CODE_BREAKER
    },
    {
        id: 'connect-four', scene: 'ConnectFourGame', title: 'Dörtlü Bağla', emoji: '🔴', category: 'brain',
        howToPlay: 'Bir sütuna dokun, taşın en alta düşer. Yatay, dikey ya da çapraz 4 taşı yan yana getiren kazanır. Bilgisayar her maç daha akıllı: 3 maçtan 2\'sini kazan!',
        settings: C.CONNECT_FOUR
    },
    {
        id: 'mangala', scene: 'MangalaGame', title: 'Mangala', emoji: '🪨', category: 'brain',
        howToPlay: 'Geleneksel Türk zekâ oyunu! Alttaki kuyular senin, sağdaki hazine senin. Kuyuya dokun, taşlar dağılsın. Taşları biten taraf oyunu bitirir. Hazinesinde çok taş olan kazanır.',
        settings: C.MANGALA
    },

    // --- Learning ----------------------------------------------------------
    {
        id: 'times-table', scene: 'MathRushGame', title: 'Çarpım Tablosu', emoji: '✖️', category: 'learn',
        howToPlay: 'Çarpım tablosunu süre bitmeden çöz! Son seviyede bölme ve eksik çarpan soruları da var: ? × 7 = 56',
        settings: C.TIMES_TABLE
    },
    {
        id: 'english', scene: 'MatchPairsGame', title: 'İngilizce Kelimeler', emoji: '💬', category: 'learn',
        howToPlay: 'İngilizce kelimeye, sonra Türkçe karşılığına dokun. Yanlış eşleştirme süre götürür. 20 eşleştirme yap!',
        settings: C.ENGLISH_WORDS
    },
    {
        id: 'esma', scene: 'MatchPairsGame', title: 'Esmâ-ül Hüsnâ', emoji: '🤲', category: 'learn',
        howToPlay: 'Allah\'ın güzel isimlerini anlamlarıyla eşleştir: önce isme, sonra anlamına dokun. 15 eşleştirme!',
        settings: C.ESMA
    },
    {
        id: 'ottoman-history', scene: 'TimelineGame', title: 'Tarih Şeridi', emoji: '🏛️', category: 'learn',
        howToPlay: 'Tarihî olayları sırala: en eski olaydan başlayarak sırayla dokun. Doğru dokununca yılı görünür. 3 tur, her tur daha çok kart!',
        settings: C.OTTOMAN_HISTORY
    },
    {
        id: 'inventions', scene: 'TimelineGame', title: 'İcatlar', emoji: '⚙️', category: 'learn',
        howToPlay: 'Hangisi önce icat edildi? En eskiden en yeniye doğru dokun. Yanlış dokunursan o icadın yılını öğrenirsin.',
        settings: C.INVENTIONS
    },
    {
        id: 'true-false', scene: 'TrueFalseGame', title: 'Doğru mu Yanlış mı?', emoji: '🤔', category: 'learn',
        howToPlay: 'Cümle doğruysa kartı sağa, yanlışsa sola kaydır (ya da düğmelere dokun). Her kartın açıklamasını oku, çok şey öğreneceksin! 3 can.',
        settings: C.TRUE_FALSE
    },
    {
        id: 'clock', scene: 'ClockGame', title: 'Saat Kaç?', emoji: '🕰️', category: 'learn',
        howToPlay: 'Önce akrep ile yelkovana bakıp doğru cümleyi seç ("Üçü çeyrek geçiyor"). Sonra yelkovanı parmağınla çevirerek söylenen saati kur.',
        settings: C.CLOCK
    },
    {
        id: 'capitals', scene: 'QuizGame', title: 'Başkentler', emoji: '🌍', category: 'learn',
        howToPlay: 'Ülkenin başkentini seç. 12 sorudan 9\'unu bil! Takılırsan jokerleri kullan.',
        settings: C.CAPITALS
    },
    {
        id: 'plates', scene: 'QuizGame', title: 'Plaka Kodları', emoji: '🗺️', category: 'learn',
        howToPlay: 'Türkiye\'nin 81 ilinin plaka kodları! Kimi zaman ili, kimi zaman kodu bul. 12 sorudan 9\'unu bil.',
        settings: C.PLATES
    },

    // --- Ottoman Turkish ---------------------------------------------------
    {
        id: 'ottoman-numbers', scene: 'MathRushGame', title: 'Osmanlı Rakamları', emoji: '٣', category: 'ottoman',
        howToPlay: 'İşlemler Osmanlı rakamlarıyla yazılı: ٠١٢٣٤٥٦٧٨٩ = 0–9. Sonucu Osmanlı rakamlı tuşlarla yaz. Son seviyede tuşlardaki ipucu rakamlar kaybolur!',
        settings: C.OTTOMAN_NUMBERS
    },
    {
        id: 'elifba', scene: 'ElifbaGame', title: 'Elifbâ', emoji: 'ا', category: 'ottoman',
        howToPlay: 'Osmanlı alfabesini öğren! 1. seviye: harfin adını bul. 2. seviye: harf kelime içinde (bitişik) yazılınca tanı. 3. seviye: sesi verilen harfi seç. Benzer harflere dikkat, fark çoğu zaman sadece noktalarda!',
        settings: C.ELIFBA
    },
    {
        id: 'ottoman-words', scene: 'MatchPairsGame', title: 'Osmanlıca Kelimeler', emoji: '📜', category: 'ottoman',
        howToPlay: 'Soldaki Osmanlıca kelimeye, sonra sağdaki anlamına dokun. Eşleşenler gider, yenileri gelir. Süre bitmeden 15 eşleştirme yap!',
        settings: C.OTTOMAN_WORDS
    },
    {
        id: 'ottoman-translate', scene: 'TranslateGame', title: 'Osmanlıca Çeviri', emoji: '🖋️', category: 'ottoman',
        howToPlay: 'Osmanlıca cümleyi oku ve kelimelere doğru sırayla dokunarak bugünkü Türkçesini kur. Eski kelimeler çevrilir (mekteb → okul). Takılırsan 👁 Okunuşu yardım eder. 10 cümle!',
        settings: C.OTTOMAN_SENTENCES
    },
    {
        id: 'ottoman-proverbs', scene: 'TranslateGame', title: 'Osmanlıca Atasözleri', emoji: '📖', category: 'ottoman',
        howToPlay: 'Osmanlıca yazılmış atasözlerini oku, kelimeleri sırayla dizerek bugünkü yazılışını kur. 8 atasözü, 3 can.',
        settings: C.OTTOMAN_PROVERBS
    },
    {
        id: 'ottoman-spelling', scene: 'SpellGame', title: 'Osmanlıca Yazım', emoji: '✍️', category: 'ottoman',
        howToPlay: 'Kelimeyi Osmanlı harfleriyle yaz: harflere sırayla dokun, yazı sağdan sola birleşerek oluşur. Benzer harflere dikkat! 10 kelime.',
        settings: C.OTTOMAN_SPELLING
    }
];

export const arcadeGame = (id: string) => ARCADE_GAMES.find(g => g.id === id);

/** Arcade menu and arcade result texts. */
export const ARCADE_UI = {
    title: 'Oyun Salonu',
    menuButton: '🎮 Oyun Salonu',
    wonCounter: (won: number, total: number) => `🏆 ${won} / ${total}`,
    introNew: '🎯 Kazanırsan bu oyuna ✓ alırsın!',
    introWins: (n: number) => `🏆 Bu oyunu ${n} kez kazandın.`,
    winTitle: 'Tebrikler!',
    winMessage: 'Harika oynadın! 🎉',
    loseMessage: 'Az kaldı! Bir daha dene.',
    nextGame: (emoji: string) => `Sonraki oyun ${emoji}`,
    playAgain: 'Tekrar oyna',
    backToArcade: 'Oyun salonu'
};
