import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, FONTS, GAME_WIDTH, chalkStyle, textStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { trUpper } from '../../systems/poem';
import { burst, createButton, createTile, floatText, shake, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface AnagramWord
{
    word: string;
    /** Emoji clue shown above the letters. */
    clue: string;
}

export interface AnagramSettings
{
    /** Sorted by difficulty: the game goes from short to long words. */
    words: AnagramWord[];
    /** Words to solve to win. */
    count: number;
    seconds: number;
    /** Seconds a hint (next letter) costs; skipping costs double. */
    hintCost: number;
}

interface Letter { tile: Tile; ch: string; placed: number | null; home: { x: number; y: number } }

const SLOT_Y = 900;
const BANK_Y = 1220;

/** Unscramble the letters to form the word for the emoji clue. Words get longer as you go. */
export class AnagramGame extends BaseMinigame<AnagramSettings>
{
    private list: AnagramWord[];
    private index: number;
    private word: string[];
    private letters: Letter[];
    private slots: (Letter | null)[];
    private slotPos: { x: number; y: number }[];
    private slotMarks: GameObjects.Rectangle[];
    private clue: GameObjects.Text;
    private busy: boolean;

    constructor ()
    {
        super('AnagramGame');
    }

    protected setupGame ()
    {
        // Pick `count` words spread over the list (easy to hard), random within each part
        const { words, count } = this.settings;
        const part = words.length / count;
        this.list = Array.from({ length: count }, (_, i) =>
            words[Math.floor(i * part + Math.random() * part)] ?? words[i % words.length]);
        this.index = 0;
        this.letters = [];
        this.slotMarks = [];
        this.busy = false;
        this.clue = this.add.text(GAME_WIDTH / 2, 600, '', textStyle(180, { fontFamily: FONTS.emoji, padding: { x: 20, y: 30 } })).setOrigin(0.5);
        createButton(this, GAME_WIDTH / 2 - 240, 1640, GT.hint, () => this.hint(), {
            width: 420, height: 120, fontSize: 46, color: COLORS.accent, shade: '#d9a21b', textColor: COLORS.ink
        });
        createButton(this, GAME_WIDTH / 2 + 240, 1640, `${GT.skip} ⏭`, () => this.skip(), {
            width: 420, height: 120, fontSize: 46, color: COLORS.secondary, shade: COLORS.secondaryDark
        });
        this.add.text(GAME_WIDTH / 2, 1770, GT.anagramCosts(this.settings.hintCost), chalkStyle(36, { color: COLORS.chalkDim })).setOrigin(0.5);
        this.setLeftPill(`⏱ ${this.settings.seconds}`);
        this.showWord();
    }

    protected startGame ()
    {
        this.startTimer(this.settings.seconds);
    }

    private showWord ()
    {
        for (const l of this.letters) l.tile.box.destroy();
        for (const m of this.slotMarks) m.destroy();
        const entry = this.list[this.index];
        this.word = [...trUpper(entry.word)];
        this.clue.setText(entry.clue).setScale(0);
        this.tweens.add({ targets: this.clue, scale: 1, duration: 250, ease: 'Back.Out' });

        const n = this.word.length;
        const size = Math.min(130, 1000 / n - 12);
        this.slotPos = this.word.map((_, i) => ({ x: GAME_WIDTH / 2 + (i - (n - 1) / 2) * (size + 12), y: SLOT_Y }));
        this.slotMarks = this.slotPos.map(p => this.add.rectangle(p.x, p.y + size / 2 + 10, size, 8, 0xffffff, 0.6));
        this.slots = Array(n).fill(null);

        // Scramble (never the original order)
        let order = shuffled(this.word);
        for (let k = 0; k < 10 && order.join('') === this.word.join(''); k++) order = shuffled(this.word);
        const perRow = Math.min(n, 7);
        this.letters = order.map((ch, i) =>
        {
            const row = Math.floor(i / perRow);
            const inRow = Math.min(perRow, n - row * perRow);
            const home = { x: GAME_WIDTH / 2 + ((i % perRow) - (inRow - 1) / 2) * 145, y: BANK_Y + row * 160 };
            const tile = createTile(this, home.x, home.y, 130, 130, ch, { color: COLORS.paper, fontSize: 70 });
            const letter: Letter = { tile, ch, placed: null, home };
            tile.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onLetter(letter));
            tile.box.setScale(0);
            this.tweens.add({ targets: tile.box, scale: 1, duration: 200, delay: i * 40, ease: 'Back.Out' });
            return letter;
        });
        this.setRightPill(GT.score(this.index, this.list.length));
    }

    private onLetter (letter: Letter)
    {
        if (!this.isPlaying || this.busy) return;
        sfx.tap();
        if (letter.placed !== null)
        {
            this.slots[letter.placed] = null;
            letter.placed = null;
            this.tweens.add({ targets: letter.tile.box, x: letter.home.x, y: letter.home.y, scale: 1, duration: 140 });
            return;
        }
        const slot = this.slots.indexOf(null);
        if (slot < 0) return;
        this.place(letter, slot);
        if (this.slots.every(Boolean)) this.check();
    }

    private place (letter: Letter, slot: number)
    {
        this.slots[slot] = letter;
        letter.placed = slot;
        const size = Math.min(130, 1000 / this.word.length - 12);
        this.tweens.add({ targets: letter.tile.box, x: this.slotPos[slot].x, y: this.slotPos[slot].y, scale: size / 130, duration: 140 });
    }

    private check ()
    {
        const guess = this.slots.map(l => l!.ch).join('');
        if (guess === this.word.join(''))
        {
            this.busy = true;
            sfx.win();
            vibrate(25);
            for (const l of this.letters) l.tile.paint(COLORS.success);
            burst(this, GAME_WIDTH / 2, SLOT_Y, COLORS.accent, 16);
            this.time.delayedCall(700, () => this.next());
            return;
        }
        sfx.bad();
        vibrate(120);
        for (const l of this.letters) shake(this, l.tile.box, 10);
        // Send back every letter that is not in its right place
        this.time.delayedCall(300, () =>
        {
            for (const l of this.letters)
            {
                if (l.placed !== null && this.word[l.placed] !== l.ch)
                {
                    this.slots[l.placed] = null;
                    l.placed = null;
                    this.tweens.add({ targets: l.tile.box, x: l.home.x, y: l.home.y, scale: 1, duration: 160 });
                }
            }
        });
    }

    /** Puts the next correct letter in place. */
    private hint ()
    {
        if (!this.isPlaying || this.busy) return;
        const slot = this.word.findIndex((ch, i) => this.slots[i]?.ch !== ch);
        if (slot < 0) return;
        // Free the slot if a wrong letter sits there
        const occupant = this.slots[slot];
        if (occupant)
        {
            occupant.placed = null;
            this.slots[slot] = null;
            this.tweens.add({ targets: occupant.tile.box, x: occupant.home.x, y: occupant.home.y, scale: 1, duration: 140 });
        }
        const letter = this.letters.find(l => l.placed === null && l.ch === this.word[slot])
            ?? this.letters.find(l => l.ch === this.word[slot] && l.placed !== null && this.word[l.placed] !== l.ch);
        if (!letter) return;
        if (letter.placed !== null) this.slots[letter.placed] = null;
        this.place(letter, slot);
        letter.tile.paint('#ffe8a3');
        floatText(this, GAME_WIDTH / 2, 700, `-${this.settings.hintCost}`, COLORS.danger);
        this.addSeconds(-this.settings.hintCost);
        if (this.slots.every(Boolean)) this.check();
    }

    private skip ()
    {
        if (!this.isPlaying || this.busy) return;
        this.busy = true;
        floatText(this, GAME_WIDTH / 2, 700, GT.answerWas(this.word.join('')), COLORS.danger, 60);
        this.addSeconds(-this.settings.hintCost * 2);
        // A skipped word is replaced by another one at the end of the list
        this.list.push(this.settings.words[Math.floor(Math.random() * this.settings.words.length)]);
        this.list.splice(this.index, 1);
        this.time.delayedCall(900, () =>
        {
            this.busy = false;
            if (this.isPlaying) this.showWord();
        });
    }

    private next ()
    {
        this.busy = false;
        if (!this.isPlaying) return;
        this.index++;
        if (this.index >= this.list.length) { this.win(); return; }
        this.showWord();
    }
}
