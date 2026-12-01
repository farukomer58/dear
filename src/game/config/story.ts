import type { AssetKey } from './assets';
import type { MemorySettings } from '../scenes/minigames/MemoryGame';
import type { TapRushSettings } from '../scenes/minigames/TapRushGame';
import type { CatchSettings } from '../scenes/minigames/CatchGame';
import type { CrossingSettings } from '../scenes/minigames/CrossingGame';
import type { SlidePuzzleSettings } from '../scenes/minigames/SlidePuzzleGame';
import type { RecipeSettings } from '../scenes/minigames/RecipeGame';
import type { QuizSettings } from '../scenes/minigames/QuizGame';
import type { ProverbSettings } from '../scenes/minigames/ProverbGame';

/**
 * STORY & LEVELS: every player-facing text, the order of the challenges, their difficulty,
 * the poem and the final message. This is the main file to personalise the game.
 *
 * - Reorder `levels` to change the challenge order. Add a level by copying an entry.
 * - Winning a level awards one random word of `finale.poem` as a clue (picked anew for every
 *   playthrough). In the final lesson those words are blanked out and the player fills them in.
 * - Difficulty lives in each level's `settings` (time limits, goals, speeds, questions...).
 */
interface LevelBase
{
    /** Unique id. */
    id: string;
    /** Short name written on the chalkboard and shown in the challenge. */
    title: string;
    /** What the teacher writes on the board for the class. */
    question: string;
    /** What the clueless students reply (one bubble each, in order). */
    studentReplies: string[];
    /** The teacher gives up waiting and takes the challenge herself. */
    teacherReply: string;
    /** Instructions shown before the challenge starts. Keep it to one or two sentences. */
    howToPlay: string;
    /** Optional background texture for the challenge (defaults to the chalkboard). */
    background?: AssetKey;
}

export type LevelDef = LevelBase & (
    | { scene: 'MemoryGame'; settings: MemorySettings }
    | { scene: 'TapRushGame'; settings: TapRushSettings }
    | { scene: 'CatchGame'; settings: CatchSettings }
    | { scene: 'CrossingGame'; settings: CrossingSettings }
    | { scene: 'SlidePuzzleGame'; settings: SlidePuzzleSettings }
    | { scene: 'RecipeGame'; settings: RecipeSettings }
    | { scene: 'QuizGame'; settings: QuizSettings }
    | { scene: 'ProverbGame'; settings: ProverbSettings }
);

const levels: LevelDef[] = [
    {
        id: 'memory',
        scene: 'MemoryGame',
        title: 'Hafıza',
        question: 'Zil çalmadan bütün eşleri kim bulabilir?',
        studentReplies: ['Iııı...', 'Gözlüğümü unuttum!', 'Zzz...'],
        teacherReply: 'Kimse mi? Peki, ben göstereyim!',
        howToPlay: 'Başta kartlara iyi bak! Eşleri bul; arka arkaya bulursan süre kazanırsın. Dikkat: kartlar ara ara karışır!',
        settings: {
            faces: ['face-apple', 'face-books', 'face-pencil', 'face-globe', 'face-backpack', 'face-flask', 'face-ruler', 'face-palette'],
            columns: 4,
            timeLimit: 75,
            previewMs: 2000,
            comboBonus: 3,
            shuffleEvery: 3
        }
    },
    {
        id: 'tap-rush',
        scene: 'TapRushGame',
        title: 'Altın Yıldızlar',
        question: 'Kim 30 saniyede 25 uçan yıldız yakalayabilir? Ama bombalara dikkat!',
        studentReplies: ['Bomba mı?!', 'Ben sıranın altına saklanıyorum!', 'Teneffüs yok mu?'],
        teacherReply: 'İzleyin ve öğrenin çocuklar!',
        howToPlay: 'Fırlayan yıldızlara dokun ya da parmağını kaydırıp kes. Bir kerede 3 yıldız kesersen bonus! Bombalara dokunma!',
        settings: {
            goal: 25,
            timeLimit: 30,
            lives: 3,
            bombChance: 0.3,
            throwEveryMs: [750, 1300],
            maxPerThrow: 3,
            comboSize: 3
        }
    },
    {
        id: 'healthy-choices',
        scene: 'CatchGame',
        title: 'Sağlıklı Seçimler',
        question: 'Bizim için neyin iyi, neyin kötü olduğunu kim bilir?',
        studentReplies: ['Bütün gün oyun oynamak?', 'Biraz dedikodu kimseye zarar vermez...', 'Kopya çekmek de bir yetenek!'],
        teacherReply: 'Eyvah. Ben göstereyim!',
        howToPlay: 'Kovayı sürükle ve iyi şeyleri yakala. Kötü şeyler düşüp gitsin!',
        settings: {
            goal: 12,
            lives: 3,
            spawnEveryMs: 950,
            fallSpeed: [380, 620],
            items: [
                { texture: 'item-pray', label: 'Namaz', good: true },
                { texture: 'item-kind-words', label: 'Güzel söz', good: true },
                { texture: 'item-respect', label: 'Saygı', good: true },
                { texture: 'item-sport', label: 'Spor', good: true },
                { texture: 'item-read', label: 'Kitap okuma', good: true },
                { texture: 'item-hike', label: 'Doğa yürüyüşü', good: true },
                { texture: 'item-family', label: 'Aile vakti', good: true },
                { texture: 'item-smoke', label: 'Sigara', good: false },
                { texture: 'item-alcohol', label: 'Alkol', good: false },
                { texture: 'item-drugs', label: 'Uyuşturucu', good: false },
                { texture: 'item-gamble', label: 'Kumar', good: false },
                { texture: 'item-fight', label: 'Kavga', good: false },
                { texture: 'item-steal', label: 'Hırsızlık', good: false },
                { texture: 'item-lie', label: 'Yalan', good: false },
                { texture: 'item-cheat', label: 'Kopya', good: false },
                { texture: 'item-gossip', label: 'Dedikodu', good: false }
            ]
        }
    },
    {
        id: 'crossing',
        scene: 'CrossingGame',
        title: 'Güvenli Geçiş',
        question: 'Bebeği trafikten ve köpeklerden kim güvenle okula götürebilir?',
        studentReplies: ['Koşarak geçeriz!', 'Kırmızıda mı geçiliyordu?', 'Ben köpeklerden korkarım...'],
        teacherReply: 'Önce sağa, sonra sola bakılır. İzleyin!',
        howToPlay: 'Dokun: bir adım ileri. Kaydır: sağa, sola ya da geri. Arabalara, bisikletlere ve köpeklere çarpma! 🍼 süre kazandırır.',
        settings: {
            lives: 3,
            timeLimit: 60,
            bottles: 3,
            bottleBonus: 5,
            /** Bottom to top. Lanes without hazards are safe pavements: after a crash you restart from the last one reached. */
            lanes: [
                { ground: 'road', hazards: ['car-red', 'car-taxi', 'car-suv'], speed: 260, gap: [280, 560] },
                { ground: 'road', hazards: ['car-red', 'car-suv', 'motorbike'], speed: -340, gap: [300, 600] },
                { ground: 'road', hazards: ['truck', 'car-taxi'], speed: 220, gap: [320, 620] },
                { ground: 'pavement', hazards: [] },
                { ground: 'path', hazards: ['bicycle', 'scooter'], speed: -280, gap: [260, 520] },
                { ground: 'grass', hazards: ['dog'], speed: 190, gap: [300, 640] },
                { ground: 'pavement', hazards: [] },
                { ground: 'road', hazards: ['car-red', 'car-taxi', 'motorbike'], speed: -400, gap: [300, 600] },
                { ground: 'road', hazards: ['truck', 'car-suv'], speed: 320, gap: [340, 640] },
                { ground: 'road', hazards: ['car-red', 'motorbike', 'car-taxi'], speed: -460, gap: [320, 620] },
                { ground: 'pavement', hazards: [] }
            ]
        }
    },
    {
        id: 'slide-puzzle',
        scene: 'SlidePuzzleGame',
        title: 'Yapboz',
        question: 'Bu karışık resmi kim düzeltebilir?',
        studentReplies: ['Parçalar kayıp mı?', 'Çok zor!', 'Resim neydi ki?'],
        teacherReply: 'Sabır, çocuklar. Sabır!',
        howToPlay: 'Boşluğun yanındaki parçaya dokun, kaysın. Resmi tamamla! Üstteki küçük resim sana yol gösterir.',
        settings: {
            size: 3,
            shuffleMoves: 40,
            timeLimit: 600
        }
    },
    {
        id: 'recipe',
        scene: 'RecipeGame',
        title: 'Tarif Telaşı',
        question: 'Bu yemeklerin malzemelerini kim bilir?',
        studentReplies: ['Hazır çorba?', 'Onları annem yapıyor...', 'Ketçap her şeye gider!'],
        teacherReply: 'Mutfak benden sorulur!',
        howToPlay: 'Yemeğin bütün malzemelerine dokun. Yanlış malzeme süreden götürür!',
        settings: {
            dishesToWin: 4,
            timeLimit: 70,
            wrongPenalty: 4,
            /** Emoji + name of every ingredient. Dishes and decoys pick from this list. */
            ingredients: {
                'Yumurta': '🥚', 'Domates': '🍅', 'Biber': '🫑', 'Soğan': '🧅', 'Mercimek': '🫘',
                'Havuç': '🥕', 'Limon': '🍋', 'Patlıcan': '🍆', 'Kıyma': '🥩', 'Yufka': '🫓',
                'Ceviz': '🌰', 'Fıstık': '🥜', 'Tereyağı': '🧈', 'Şeker': '🍬', 'Zeytinyağı': '🫒',
                'Sarımsak': '🧄', 'Çikolata': '🍫', 'Muz': '🍌', 'Peynir': '🧀', 'Balık': '🐟',
                'Pirinç': '🍚', 'Çilek': '🍓', 'Patates': '🥔', 'Mantar': '🍄', 'Süt': '🥛', 'Elma': '🍎'
            },
            dishes: [
                { name: 'Menemen', emoji: '🍳', ingredients: ['Yumurta', 'Domates', 'Biber'] },
                { name: 'Mercimek çorbası', emoji: '🥣', ingredients: ['Mercimek', 'Soğan', 'Havuç'] },
                { name: 'Karnıyarık', emoji: '🍆', ingredients: ['Patlıcan', 'Kıyma', 'Domates', 'Biber'] },
                { name: 'Baklava', emoji: '🍯', ingredients: ['Yufka', 'Fıstık', 'Tereyağı', 'Şeker'] },
                { name: 'İmam bayıldı', emoji: '🍽️', ingredients: ['Patlıcan', 'Soğan', 'Sarımsak', 'Zeytinyağı'] }
            ]
        }
    },
    {
        id: 'quiz',
        scene: 'QuizGame',
        title: 'İlmihal Yarışması',
        question: 'İlmihal sorularını kim cevaplayabilir?',
        studentReplies: ['Ezberlemiştim ama...', 'İpucu verir misiniz?', 'Ben sonra söylerim.'],
        teacherReply: 'Dinleyin, bunu bilmeyen kalmasın!',
        howToPlay: 'Her soruda süre bitmeden doğru cevabı seç. 10 sorudan 7\'sini bilirsen kazanırsın! Takılırsan jokerleri kullan (her biri bir kez).',
        settings: {
            questionCount: 10,
            correctToWin: 7,
            secondsPerQuestion: 15,
            fiftyFifty: true,
            extraTime: 10,
            streakFrom: 3,
            /** `answer` is the index of the right option (0 = first). Options are shuffled in game. */
            questions: [
                { q: 'Günde kaç vakit namaz kılınır?', options: ['5', '3', '4', '6'], answer: 0 },
                { q: 'İslam\'ın şartları kaç tanedir?', options: ['5', '4', '6', '7'], answer: 0 },
                { q: 'İmanın şartları kaç tanedir?', options: ['6', '5', '7', '8'], answer: 0 },
                { q: 'Abdestin farzları kaç tanedir?', options: ['4', '3', '5', '6'], answer: 0 },
                { q: 'Guslün farzları kaç tanedir?', options: ['3', '2', '4', '5'], answer: 0 },
                { q: 'Namazın farzları kaç tanedir?', options: ['12', '10', '8', '14'], answer: 0 },
                { q: 'Kur\'an-ı Kerim\'de kaç sure vardır?', options: ['114', '99', '110', '124'], answer: 0 },
                { q: 'Kur\'an-ı Kerim\'in ilk suresi hangisidir?', options: ['Fâtiha', 'Bakara', 'İhlâs', 'Nâs'], answer: 0 },
                { q: 'Kur\'an-ı Kerim\'in en uzun suresi hangisidir?', options: ['Bakara', 'Âl-i İmrân', 'Nisâ', 'Yâsîn'], answer: 0 },
                { q: 'Hangi ayda oruç tutmak farzdır?', options: ['Ramazan', 'Şaban', 'Recep', 'Muharrem'], answer: 0 },
                { q: 'Hac hangi ayda yapılır?', options: ['Zilhicce', 'Ramazan', 'Muharrem', 'Şevval'], answer: 0 },
                { q: 'Sabah namazı toplam kaç rekâttır?', options: ['4', '2', '3', '6'], answer: 0 },
                { q: 'Zekât, malın kaçta kaçıdır?', options: ['Kırkta biri', 'Onda biri', 'Beşte biri', 'Yüzde biri'], answer: 0 },
                { q: 'Peygamber Efendimiz (s.a.v.) hangi şehirde doğdu?', options: ['Mekke', 'Medine', 'Kudüs', 'Taif'], answer: 0 },
                { q: 'Peygamber Efendimiz (s.a.v.) hangi yıl doğdu?', options: ['571', '610', '622', '632'], answer: 0 },
                { q: 'Peygamber Efendimiz\'in (s.a.v.) annesinin adı nedir?', options: ['Âmine', 'Hatice', 'Halime', 'Fâtıma'], answer: 0 },
                { q: 'Peygamber Efendimiz\'in (s.a.v.) babasının adı nedir?', options: ['Abdullah', 'Ebû Tâlib', 'Abdülmuttalib', 'Hamza'], answer: 0 },
                { q: 'Peygamber Efendimiz\'in (s.a.v.) süt annesi kimdir?', options: ['Halime', 'Âmine', 'Ümmü Eymen', 'Sevde'], answer: 0 },
                { q: 'Peygamber Efendimiz\'in (s.a.v.) ilk eşi kimdir?', options: ['Hz. Hatice', 'Hz. Âişe', 'Hz. Sevde', 'Hz. Hafsa'], answer: 0 },
                { q: 'Peygamber Efendimiz\'e (s.a.v.) ilk vahiy hangi mağarada geldi?', options: ['Hira', 'Sevr', 'Uhud', 'Kehf'], answer: 0 },
                { q: 'Hicret sırasında saklanılan mağara hangisidir?', options: ['Sevr', 'Hira', 'Uhud', 'Kehf'], answer: 0 },
                { q: 'Peygamber Efendimiz (s.a.v.) kaç yaşında peygamber oldu?', options: ['40', '25', '33', '63'], answer: 0 },
                { q: 'Hicret hangi şehre yapıldı?', options: ['Medine', 'Mekke', 'Taif', 'Şam'], answer: 0 },
                { q: 'İlk müezzin kimdir?', options: ['Hz. Bilâl', 'Hz. Ömer', 'Hz. Ali', 'Hz. Hamza'], answer: 0 },
                { q: 'İlk halife kimdir?', options: ['Hz. Ebû Bekir', 'Hz. Ömer', 'Hz. Osman', 'Hz. Ali'], answer: 0 },
                { q: 'İlk inen âyetler hangi surededir?', options: ['Alak', 'Fâtiha', 'Bakara', 'Müddessir'], answer: 0 },
                { q: 'Kur\'an-ı Kerim\'in son suresi hangisidir?', options: ['Nâs', 'Felak', 'İhlâs', 'Kevser'], answer: 0 },
                { q: 'Kur\'an-ı Kerim\'in en kısa suresi hangisidir?', options: ['Kevser', 'İhlâs', 'Nâs', 'Asr'], answer: 0 },
                { q: 'Kur\'an-ı Kerim kaç cüzdür?', options: ['30', '20', '40', '114'], answer: 0 },
                { q: 'Hangi sure besmele ile başlamaz?', options: ['Tevbe', 'Fâtiha', 'Yâsîn', 'Mülk'], answer: 0 },
                { q: 'Kadir Gecesi hangi aydadır?', options: ['Ramazan', 'Recep', 'Şaban', 'Zilhicce'], answer: 0 },
                { q: 'Kur\'an-ı Kerim\'de adı geçen peygamber sayısı kaçtır?', options: ['25', '12', '40', '99'], answer: 0 },
                { q: 'Hz. Mûsâ\'ya (a.s.) indirilen kitap hangisidir?', options: ['Tevrat', 'Zebur', 'İncil', 'Kur\'an'], answer: 0 },
                { q: 'Hz. Dâvûd\'a (a.s.) indirilen kitap hangisidir?', options: ['Zebur', 'Tevrat', 'İncil', 'Kur\'an'], answer: 0 },
                { q: 'Hz. Îsâ\'ya (a.s.) indirilen kitap hangisidir?', options: ['İncil', 'Tevrat', 'Zebur', 'Kur\'an'], answer: 0 },
                { q: 'Vahiy meleği hangisidir?', options: ['Cebrâil', 'Mîkâil', 'İsrâfil', 'Azrâil'], answer: 0 },
                { q: 'Kıyamet günü sûra üfleyecek melek hangisidir?', options: ['İsrâfil', 'Cebrâil', 'Mîkâil', 'Azrâil'], answer: 0 },
                { q: 'Teyemmümün farzları kaç tanedir?', options: ['2', '3', '4', '1'], answer: 0 },
                { q: 'Namazın rükünleri (içindeki farzları) kaç tanedir?', options: ['6', '4', '5', '12'], answer: 0 },
                { q: 'Akşam namazının farzı kaç rekâttır?', options: ['3', '2', '4', '5'], answer: 0 },
                { q: 'Yatsı namazının farzı kaç rekâttır?', options: ['4', '3', '2', '6'], answer: 0 },
                { q: 'Cuma namazının farzı kaç rekâttır?', options: ['2', '4', '3', '6'], answer: 0 },
                { q: 'Öğle namazı toplam kaç rekâttır?', options: ['10', '8', '6', '12'], answer: 0 },
                { q: 'Vitir namazı hangi namazdan sonra kılınır?', options: ['Yatsı', 'Akşam', 'Sabah', 'İkindi'], answer: 0 },
                { q: 'Vitir namazı kaç rekâttır?', options: ['3', '2', '4', '1'], answer: 0 },
                { q: 'Namaza çağırmak için okunan nedir?', options: ['Ezan', 'Kamet', 'Tekbir', 'Salâ'], answer: 0 },
                { q: 'Farz namaza durmadan hemen önce okunan nedir?', options: ['Kamet', 'Ezan', 'Sübhâneke', 'Tesbih'], answer: 0 },
                { q: 'Oruç için imsaktan önce yenen yemeğe ne denir?', options: ['Sahur', 'İftar', 'Fitre', 'İmsak'], answer: 0 },
                { q: 'Orucu açmaya ne denir?', options: ['İftar', 'Sahur', 'İmsak', 'Teravih'], answer: 0 },
                { q: 'Ramazan Bayramı\'ndan önce verilen sadakaya ne denir?', options: ['Fitre', 'Zekât', 'Kurban', 'Öşür'], answer: 0 },
                { q: 'Ramazan gecelerinde kılınan namaz hangisidir?', options: ['Teravih', 'Duhâ', 'Teheccüd', 'Evvâbîn'], answer: 0 },
                { q: 'Kâbe hangi şehirdedir?', options: ['Mekke', 'Medine', 'Kudüs', 'Taif'], answer: 0 },
                { q: 'Hacda giyilen beyaz örtüye ne denir?', options: ['İhram', 'Cübbe', 'Sarık', 'Hırka'], answer: 0 },
                { q: 'Hangisi İslam\'ın beş şartından biri değildir?', options: ['Kurban kesmek', 'Namaz kılmak', 'Oruç tutmak', 'Zekât vermek'], answer: 0 },
                { q: 'Namaz kılarken hangi yöne dönülür?', options: ['Kıble', 'Kuzey', 'Medine', 'Güneş'], answer: 0 }
            ]
        }
    },
    {
        id: 'proverb',
        scene: 'ProverbGame',
        title: 'Atasözü Bilmecesi',
        question: 'Bu resimli bilmecedeki atasözünü kim bulabilir?',
        studentReplies: ['Bir artı el... eldiven mi?', 'Hiçbir şey anlamadım.', 'Konuşan kafa mı?'],
        teacherReply: 'Birlikte daha güçlüyüz, bakın!',
        howToPlay: 'Resimlere bak, kelimelere doğru sırayla dokun. Takılırsan ipucu al!',
        settings: {
            answer: 'Bir elin nesi var iki elin sesi var',
            decoys: ['yok', 'ayağın', 'sözü', 'gözün'],
            /** What the 🗣️ says when tapped. */
            soundHint: 'ses',
            /** Revealed one by one with the "İpucu al" button. */
            hints: ['Bir atasözü', 'İlk kelime: "Bir"', 'Bir elin nesi var...']
        }
    }
];

/** Small helper so templated texts stay here instead of in the scenes. */
type Fmt<T extends unknown[] = [string]> = (...args: T) => string;

/**
 * TESTING SWITCH. `true`: every lesson, the final lesson and the surprise can be opened from the
 * lesson list (tap the lesson counter, top left) without playing in order; a "TEST" badge shows.
 * Set it to `false` before giving the game away, so everything unlocks one lesson at a time.
 */
export const UNLOCK_ALL_FOR_TESTING = false;

export const STORY = {
    gameTitle: 'Ders\nBaşlıyor!',
    teacherName: 'Hocam',

    /** Lines used in the classroom between challenges. */
    classroom: {
        ask: 'Bunu kim yapabilir? Kimse yok mu?',
        cheers: ['Vay canına!', 'Harika!', 'Bana da öğretin!', 'En iyi öğretmen!'],
        afterWin: 'Gördünüz mü? Kolaymış! Sıradaki derse...'
    },

    /** Buttons, labels and messages shared by all scenes. */
    ui: {
        subtitle: ((name) => `${name} için küçük bir oyun`) as Fmt,
        start: 'Başla',
        continue: 'Devam',
        startOver: 'Baştan başla',
        tapToContinue: 'Devam etmek için dokun',
        lessonCounter: ((n, total) => `Ders ${n} / ${total}`) as Fmt<[number, number]>,
        lessonBoardTitle: ((n, title) => `${n}. Ders: ${title}`) as Fmt<[number, string]>,
        wellDone: 'Aferin!',
        takeChallenge: 'Ben yaparım!',
        openFinale: 'Son derse geç',
        lessonsTitle: 'Dersler',
        clue: ((word) => `İpucu: "${word}"`) as Fmt,

        // Challenge shell (BaseMinigame)
        startChallenge: 'Başla!',
        countdown: ['Hazır...', 'Başla!'],
        clueIntroNew: '🔑 Kazanırsan şiirden bir ipucu kelime alırsın!',
        clueIntroKnown: ((word) => `🔑 Bu dersin ipucu: "${word}"`) as Fmt,
        timeUp: 'Süre doldu!',
        winTitle: 'Görev tamam!',
        winMessage: ((word) => `İpucu kelimen:\n"${word}"`) as Fmt,
        loseMessage: 'Sınıf hâlâ izliyor...\nNasıl yapıldığını göster!',
        tryAgain: 'Tekrar dene',
        backToClass: 'Sınıfa dön',

        // Challenge specific
        memoryPeek: 'İyi bak! 👀',
        memoryShuffle: 'Kartlar karışıyor! 🌀',
        memoryCombo: ((n, s) => `Kombo x${n}! +${s} sn`) as Fmt<[number, number]>,
        tapRushCombo: ((n) => `${n}'lü kesiş! +1`) as Fmt<[number]>,
        tapRushBoom: 'BUM!',
        tapRushLost: 'Bombalar kazandı!',
        catchNo: ((label) => `${label} olmaz!`) as Fmt,
        catchLost: 'Çok fazla kötü seçim!',
        crossingGoal: 'Okul',
        crossingHit: 'Dikkat!',
        crossingBottle: ((n) => `🍼 +${n} sn`) as Fmt<[number]>,
        crossingLost: 'Çok tehlikeliydi!',
        slideMoves: ((n) => `Hamle: ${n}`) as Fmt<[number]>,
        recipeCounter: ((n, total) => `🍽 ${n} / ${total}`) as Fmt<[number, number]>,
        recipeDone: 'Afiyet olsun!',
        quizCounter: ((n, total) => `✓ ${n} / ${total}`) as Fmt<[number, number]>,
        quizQuestion: ((n, total) => `Soru ${n} / ${total}`) as Fmt<[number, number]>,
        quizLost: 'Yeterince doğru cevap yok!',
        quizFiftyFifty: '50:50',
        quizExtraTime: ((n) => `⏱ +${n} sn`) as Fmt<[number]>,
        quizStreak: ((n) => `🔥 ${n} doğru üst üste!`) as Fmt<[number]>,
        proverbHintButton: 'İpucu al',
        proverbHints: ((n) => `💡 ${n}`) as Fmt<[number]>,
        proverbWrong: 'Olmadı, tekrar dene!',

        // Final lesson & surprise
        finaleLocked: 'Önce bütün dersleri bitir, sonra gel!',
        chapterDone: 'Bölüm bitti',
        surpriseButton: 'Sürpriz',
        translate: 'Çevir',
        original: 'Aslı',
        /** Shown once the game is finished: jump straight to the surprise, or back to replay lessons. */
        lastPage: '🎁 Son sayfa',
        replayLessons: 'Derslere dön',
        testBadge: '🔓 TEST'
    },

    levels,

    finale: {
        boardTitle: 'Son Ders',
        boardText: 'Şiirin kayıp kelimelerini bul',
        teacherLine: 'Çocuklar, her derste şiirimizden bir kelime topladık...',
        prompt: 'Kelimelere şiirdeki sırayla dokun.',
        /**
         * One entry per line. Clue words are picked from words with 3+ letters, so the poem needs
         * at least as many different such words as there are levels.
         */
        poem: [
            'Varlığınla renkler açtı gönlümde,',
            'Hep var ol, şu garip ömrümde.',
            'Her an seni düşünürüm, bilmem ki niye,',
            'Sen Allah\'ın verdiği bir emanetsin, ne büyük hediye.'
        ]
    },

    /**
     * The message on the surprise screen. `ottoman` is shown first (Arabic script, right to left);
     * "Çevir" switches to `modern`. Use \n for line breaks.
     * The default text is only an example: replace both with your own message.
     */
    surprise: {
        title: 'Sana bir mektup var',
        ottoman: 'سوگیلی خواجه‌م،\nایی کی وارسکز.\nبزه صبر و سوگی ایله یول گوستردکز.\nبو کوچوک اویون سزه بر تشکردر.',
        modern: 'Sevgili hocam,\niyi ki varsınız.\nBize sabır ve sevgi ile yol gösterdiniz.\nBu küçük oyun size bir teşekkürdür.'
    }
};
