import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, FONTS, GAME_WIDTH, textStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, createPanel, createTile, floatText, shake, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface SpellWord
{
    /** Modern Turkish word. */
    word: string;
    emoji: string;
    /** Its Ottoman letters in writing order (right to left), each one separately. */
    letters: string[];
}

export interface SpellSettings
{
    /** Ordered from short to long. */
    words: SpellWord[];
    count: number;
    lives: number;
    /** Extra letters in the tray. */
    decoys: number;
}

/** Look-alike letters make the best wrong choices. */
const SIMILAR = ['بپتث', 'جچحخ', 'دذ', 'رزژ', 'سش', 'صض', 'طظ', 'عغ', 'فق', 'کگڭ', 'وه', 'ایل', 'من'];

/** Write the modern word in Ottoman letters: tap the letters in order (Ottoman is written right to left). */
export class SpellGame extends BaseMinigame<SpellSettings>
{
    private words: SpellWord[];
    private index: number;
    private lives: number;
    private typed: string[];
    private tiles: Tile[];
    private result: GameObjects.Text;
    private target: GameObjects.Text;
    private emoji: GameObjects.Text;
    private busy: boolean;

    constructor ()
    {
        super('SpellGame');
    }

    protected setupGame ()
    {
        const { words, count } = this.settings;
        const keep = new Set(shuffled([...words.keys()]).slice(0, count));
        this.words = words.filter((_, i) => keep.has(i));
        this.index = 0;
        this.lives = this.settings.lives;
        this.tiles = [];
        this.busy = false;

        createPanel(this, GAME_WIDTH / 2, 640, 940, 520);
        this.emoji = this.add.text(GAME_WIDTH / 2 - 260, 520, '', textStyle(130, { fontFamily: FONTS.emoji, padding: { x: 10, y: 24 } })).setOrigin(0.5);
        this.target = this.add.text(GAME_WIDTH / 2 + 80, 520, '', textStyle(84, { fontStyle: '700' })).setOrigin(0.5);
        this.result = this.add.text(GAME_WIDTH / 2, 760, '', textStyle(150, {
            fontFamily: FONTS.ottoman, fontStyle: 'normal', rtl: true, color: COLORS.secondaryDark, padding: { x: 30, y: 50 }
        })).setOrigin(0.5);
        this.add.rectangle(GAME_WIDTH / 2, 860, 700, 6, 0xd8ccb4);
        createButton(this, GAME_WIDTH / 2, 1780, GT.undo, () => this.undo(), {
            width: 420, height: 110, fontSize: 46, color: COLORS.secondary, shade: COLORS.secondaryDark
        });
        this.add.text(GAME_WIDTH / 2, 960, GT.spellHelp, textStyle(38, { color: COLORS.chalk })).setOrigin(0.5);
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.showWord();
    }

    protected startGame () { /* tapping starts right away */ }

    private showWord ()
    {
        for (const t of this.tiles) t.box.destroy();
        const word = this.words[this.index];
        this.typed = [];
        this.emoji.setText(word.emoji);
        this.target.setText(word.word);
        this.result.setText('');
        this.setLeftPill(GT.score(this.index, this.words.length));

        // The word's letters plus look-alikes and random extras
        const needed = [...new Set(word.letters)];
        const similar = shuffled(needed.flatMap(l => [...(SIMILAR.find(g => g.includes(l)) ?? '')].filter(x => !needed.includes(x))));
        const allLetters = [...new Set(this.settings.words.flatMap(w => w.letters))].filter(l => !needed.includes(l));
        const decoys = [...new Set([...similar, ...shuffled(allLetters)])].slice(0, this.settings.decoys);
        const tray = shuffled([...needed, ...decoys]);
        const perRow = 5;
        this.tiles = tray.map((letter, i) =>
        {
            const row = Math.floor(i / perRow);
            const inRow = Math.min(perRow, tray.length - row * perRow);
            // Right to left, like the script
            const x = GAME_WIDTH / 2 - ((i % perRow) - (inRow - 1) / 2) * 190;
            const tile = createTile(this, x, 1150 + row * 200, 170, 170, letter, { color: COLORS.paper, fontSize: 100, fontFamily: FONTS.ottoman });
            tile.text.setFontStyle('normal').setPadding(10, 30, 10, 30);
            tile.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onLetter(letter, tile));
            return tile;
        });
    }

    private onLetter (letter: string, tile: Tile)
    {
        if (!this.isPlaying || this.busy) return;
        const word = this.words[this.index];
        sfx.tap();
        this.tweens.add({ targets: tile.box, scale: 0.9, duration: 60, yoyo: true });
        this.typed.push(letter);
        // Letters are joined by the font as they are typed
        this.result.setText(this.typed.join(''));
        if (this.typed.length < word.letters.length) return;

        if (this.typed.join('') === word.letters.join(''))
        {
            this.busy = true;
            sfx.win();
            vibrate(25);
            this.result.setColor(COLORS.success);
            burst(this, GAME_WIDTH / 2, 760, COLORS.accent, 16);
            this.time.delayedCall(900, () =>
            {
                this.busy = false;
                this.result.setColor(COLORS.secondaryDark);
                if (!this.isPlaying) return;
                this.index++;
                if (this.index >= this.words.length) { this.win(); return; }
                this.showWord();
            });
            return;
        }
        sfx.bad();
        vibrate(150);
        shake(this, this.result);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        floatText(this, GAME_WIDTH / 2, 640, GT.spellRight(word.letters.join('')), COLORS.danger, 64);
        if (this.lives <= 0) { this.time.delayedCall(1000, () => this.lose(GT.outOfLives)); return; }
        this.busy = true;
        this.time.delayedCall(900, () =>
        {
            this.busy = false;
            this.typed = [];
            this.result.setText('');
        });
    }

    private undo ()
    {
        if (!this.isPlaying || this.busy) return;
        this.typed.pop();
        this.result.setText(this.typed.join(''));
    }
}
