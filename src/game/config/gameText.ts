/**
 * In-game texts of the arcade games (HUD labels, banners, lose reasons). Turkish.
 * Entries written as small functions insert a number or word; only edit the text part.
 */
export const GT = {
    // Shared
    stage: (n: number, total: number) => `Seviye ${n} / ${total}`,
    stageShort: (n: number, total: number) => `Sv ${n}/${total}`,
    wave: (n: number, total: number) => `${n}. Dalga / ${total}`,
    score: (n: number, goal: number) => `${n} / ${goal}`,
    points: (n: number) => `${n} puan`,
    moves: (n: number) => `Hamle: ${n}`,
    movesLeft: (n: number) => `Hamle: ${n}`,
    lives: (n: number, max: number) => '❤'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, max - n)),
    finalScore: (n: number) => `Skorun: ${n}`,
    finalTime: (s: number) => `Süren: ${s.toFixed(1)} sn`,
    outOfLives: 'Canların bitti!',
    outOfMoves: 'Hamlen bitti!',
    wrong: 'Yanlış!',
    correct: 'Doğru!',
    great: 'Süper!',
    perfect: 'Mükemmel!',
    go: 'Başla!',
    check: 'Kontrol et',
    clear: 'Sil',
    undo: '↶ Geri al',
    hint: '💡 İpucu',
    skip: 'Geç',
    reset: '↻ Baştan',
    stageClear: 'Seviye tamam!',
    answerWas: (a: string) => `Cevap: ${a}`,

    // Balon Patlat
    balloonTarget: 'Patlat:',
    balloonColors: ['KIRMIZI', 'MAVİ', 'YEŞİL', 'SARI', 'MOR', 'PEMBE'],
    balloonEscaped: 'Balon kaçtı!',

    // Uzay Devriyesi
    shooterBoss: 'BÜYÜK UFO!',
    shooterDouble: 'Çift atış!',
    // Tuğla Kır
    breakoutTap: 'Topu atmak için dokun',
    // Martı Uçuşu
    flapTap: 'Uçmak için dokun!',
    // Engelli Koşu
    runnerHelp: 'Dokun: zıpla • Havada tekrar: çift zıpla',
    runnerCoins: (n: number) => `Topladığın altın: 🪙 ${n}`,

    // Ritim
    rhythmSong: (n: number, total: number) => `${n}. Şarkı / ${total}`,
    rhythmCombo: (n: number) => `🔥 ${n}`,
    rhythmGood: 'İyi',
    rhythmMiss: 'Kaçtı',
    rhythmLost: 'Ritim kayboldu!',
    rhythmHits: (n: number) => `Yakalanan nota: 🎵 ${n}`,
    // Meteor Yağmuru
    dodgeShield: 'Kalkan!',
    // Okçuluk
    archeryHelp: 'Geri çek, nişan al, bırak!',
    archeryWind: (arrow: string, n: number) => `Rüzgâr ${arrow.repeat(Math.max(1, n))}`,
    archeryMiss: 'Iska!',
    archeryLost: 'Oklar bitti!',
    // Masa Tenisi
    pongFinal: (me: number, ai: number) => `Skor: ${me} - ${ai}`,
    pongLost: 'Bilgisayar kazandı!',
    // Otoyol
    trafficNoFuel: 'Benzin bitti!',
    // Sayı Avı
    schulteFind: (n: number, reverse: boolean) => `${reverse ? '⬇' : '⬆'} Bul: ${n}`,
    // Renk Tuzağı (same order as the ink colours in StroopGame)
    colorNames: ['KIRMIZI', 'MAVİ', 'YEŞİL', 'SARI', 'MOR', 'PEMBE'],
    stroopAskInk: 'Yazı hangi RENKTE?',
    stroopAskWord: 'Kelime NE diyor?',

    // Sayı Birleştir
    mergeGoal: (n: number) => `Hedef: ${n}`,
    mergeStuck: 'Hamle kalmadı!',
    // Sudoku
    sudokuLost: 'Çok fazla hata!',
    // Mayın Tarlası
    minesDigMode: '⛏ Kazma modu',
    minesFlagMode: '🚩 Bayrak modu',
    minesLost: 'Mayına bastın!',
    // Hanoi Kuleleri
    hanoiInfo: (moves: number, best: number) => `Hamle: ${moves}  (en az ${best})`,
    hanoiNo: 'Büyük disk küçüğün üstüne konmaz!',

    // Gizli Kelime
    wordGuessRound: (n: number, solved: number, goal: number) => `${n}. kelime  •  Bulunan: ${solved} / ${goal}`,
    wordGuessShort: '5 harf gerekli!',
    // Balonlu Kelime
    hangmanCategory: 'Konu',
    hangmanLost: 'Balonlar bitti!',
    // Harf Karıştır
    anagramCosts: (n: number) => `İpucu -${n} sn  •  Geç -${n * 2} sn`,
    // Resim Bulmaca
    nonoFill: '■ Boyama modu',
    nonoCross: '✕ İşaret modu',
    nonoPicture: (n: number) => `${n}. resim`,
    // Sayı Bulmaca
    codeRules: (n: number) => `${n} basamaklı, rakamları farklı bir sayı tuttum. +: doğru yerde, −: sayıda var ama başka yerde.`,
    codeTries: (n: number) => `Hak: ${n}`,
    codeLine: (n: number, guess: string, plus: number, minus: number) => `${n}.   ${guess}    +${plus}  −${minus}`,
    codeRepeat: 'Her rakam bir kez!',
    codeZero: '0 ile başlamaz!',
    codeLost: 'Haklar bitti!',

    // Dörtlü Bağla (also used by Mangala)
    c4Match: (n: number, total: number) => `${n}. Maç / ${total}`,
    c4YourTurn: 'Sıra sende',
    c4Thinking: 'Bilgisayar düşünüyor...',
    c4YouWin: 'Bu maçı kazandın!',
    c4AiWins: 'Bu maçı bilgisayar aldı.',
    c4Draw: 'Berabere!',
    c4Lost: 'Bilgisayar kazandı!',
    // Mangala
    mangalaRules: 'Alttaki kuyulardan birine dokun: taşlar saat yönünün tersine birer birer dağıtılır (ilki aynı kuyuya). Son taş hazinene düşerse bir daha oynarsın. Rakip kuyuyu çift yaparsan o taşlar senin! Son taş kendi boş kuyuna düşerse karşıdakileri de alırsın.',
    mangalaAgain: 'Bir daha oyna!',
    mangalaLost: 'Bilgisayar daha çok taş topladı!',
    // Meyve Bahçesi
    match3Chain: (n: number) => `Zincir x${n}!`,
    match3Shuffle: 'Karıştırılıyor...',
    // Blok Yerleştir
    blockCombo: (lines: number, points: number) => `${lines} çizgi! +${points}`,
    blockStuck: 'Yer kalmadı!',

    // Elifbâ
    elifbaStages: ['Harfleri tanı', 'Bitişik yazılış', 'Sesten harfe'],
    elifbaWhich: 'Bu harfin adı ne?',
    elifbaWhichJoined: 'Kelime içindeki bu harf hangisi?',
    elifbaFind: 'Bu harf hangisi?',
    // Osmanlıca Çeviri
    translateReading: (n: number) => `👁 Okunuşu (${n})`,
    // Osmanlıca Yazım
    spellHelp: 'Harflere sırayla dokun (sağdan sola yazılır)',
    spellRight: (word: string) => `Doğrusu: ${word}`,
    // Tarih Şeridi
    timelineHelp: 'En eskiden en yeniye dokun',
    timelineYear: (year: number) => `${year}`,
    // Doğru mu Yanlış mı?
    tfTrue: 'Doğru',
    tfFalse: 'Yanlış',
    tfHelp: 'Kartı sağa (doğru) ya da sola (yanlış) kaydır',
    tfIsTrue: '✓ Doğru.',
    tfIsFalse: '✗ Yanlış.',
    // Saat Kaç?
    clockReadTitle: 'Saati oku',
    clockSetTitle: 'Saati kur',
    clockReadPrompt: 'Saat kaç?',
    clockSetPrompt: 'Yelkovanı çevirerek saati kur:',
    clockWords: {
        hours: ['bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on', 'on bir', 'on iki'],
        accusative: ['biri', 'ikiyi', 'üçü', 'dördü', 'beşi', 'altıyı', 'yediyi', 'sekizi', 'dokuzu', 'onu', 'on biri', 'on ikiyi'],
        dative: ['bire', 'ikiye', 'üçe', 'dörde', 'beşe', 'altıya', 'yediye', 'sekize', 'dokuza', 'ona', 'on bire', 'on ikiye'],
        minutes: ['beş', 'on', 'çeyrek', 'yirmi', 'yirmi beş']
    }
};
