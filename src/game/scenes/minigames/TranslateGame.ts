import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, FONTS, GAME_WIDTH, textStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { trLower } from '../../systems/poem';
import { burst, createButton, createPanel, createTile, floatText, shake, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface TranslateItem
{
    /** The sentence in Ottoman script. */
    ottoman: string;
    /** How it is read, letter for letter (shown with the "Okunuşu" button). */
    reading: string;
    /** The modern Turkish translation the player builds. */
    answer: string;
}

export interface TranslateSettings
{
    /** Ordered from easy to hard; the game asks `count` of them in this order. */
    items: TranslateItem[];
    count: number;
    lives: number;
    /** Extra wrong words mixed into the word bank. */
    decoys: number;
    /** How often the reading may be revealed over the whole game. */
    readings: number;
}

interface Word { tile: Tile; text: string; placed: boolean }

const ANSWER_TOP = 980;
const BANK_TOP = 1270;
const WORD_H = 104;

const clean = (s: string) => trLower(s).replace(/[.,!?;:'"’]/g, '').trim();

/** Ottoman to modern Turkish: read the sentence and build its translation from word tiles. */
export class TranslateGame extends BaseMinigame<TranslateSettings>
{
    private items: TranslateItem[];
    private index: number;
    private lives: number;
    private readingsLeft: number;
    private words: Word[];
    private answer: Word[];
    private ottoman: GameObjects.Text;
    private reading: GameObjects.Text;
    private readButton: GameObjects.Container;
    private busy: boolean;
    private counter: GameObjects.Text;
    /** Hidden text used to measure word widths. */
    private measure: GameObjects.Text;

    constructor ()
    {
        super('TranslateGame');
    }

    protected setupGame ()
    {
        const { items, count } = this.settings;
        // Keep the easy-to-hard order, but pick a random subset when there are more items than needed
        const keep = new Set(shuffled([...items.keys()]).slice(0, count));
        this.items = items.filter((_, i) => keep.has(i));
        this.index = 0;
        this.lives = this.settings.lives;
        this.readingsLeft = this.settings.readings;
        this.words = [];
        this.answer = [];
        this.busy = false;
        this.measure = this.add.text(0, 0, '', textStyle(46, { fontStyle: '700' })).setVisible(false);

        createPanel(this, GAME_WIDTH / 2, 600, 980, 420);
        this.counter = this.add.text(GAME_WIDTH / 2, 430, '', textStyle(38, { color: COLORS.inkSoft, fontStyle: '700' })).setOrigin(0.5);
        this.ottoman = this.add.text(GAME_WIDTH / 2, 590, '', textStyle(84, {
            fontFamily: FONTS.ottoman, fontStyle: 'normal', rtl: true, color: COLORS.ink,
            wordWrap: { width: 900, useAdvancedWrap: true }, padding: { x: 20, y: 30 }, lineSpacing: 10
        })).setOrigin(0.5);
        this.reading = this.add.text(GAME_WIDTH / 2, 760, '', textStyle(40, { color: COLORS.secondaryDark, fontStyle: '700' })).setOrigin(0.5);
        this.add.rectangle(GAME_WIDTH / 2, ANSWER_TOP + 2 * WORD_H + 20, 980, 6, 0xffffff, 0.4);

        this.readButton = createButton(this, GAME_WIDTH / 2 - 250, 1790, '', () => this.showReading(), {
            width: 440, height: 110, fontSize: 42, color: COLORS.accent, shade: '#d9a21b', textColor: COLORS.ink
        });
        createButton(this, GAME_WIDTH / 2 + 250, 1790, GT.check, () => this.check(), {
            width: 440, height: 110, fontSize: 46, color: COLORS.success, shade: '#2a8f5c'
        });
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.showItem();
    }

    protected startGame () { /* building starts right away */ }

    private updateReadButton ()
    {
        (this.readButton.list[1] as GameObjects.Text).setText(GT.translateReading(this.readingsLeft));
        this.readButton.setAlpha(this.readingsLeft ? 1 : 0.4);
    }

    private showItem ()
    {
        for (const w of this.words) w.tile.box.destroy();
        const item = this.items[this.index];
        this.counter.setText(GT.score(this.index + 1, this.items.length));
        this.ottoman.setText(item.ottoman).setFontSize(84);
        for (let size = 84; this.ottoman.height > 300 && size > 48; size -= 6) this.ottoman.setFontSize(size);
        this.reading.setText('');
        this.updateReadButton();
        this.setLeftPill(GT.score(this.index, this.items.length));

        const answerWords = item.answer.split(/\s+/).map(w => w.replace(/[.,!?;:]/g, ''));
        const pool = [...new Set(this.items.concat(this.settings.items).flatMap(i => i.answer.split(/\s+/).map(w => w.replace(/[.,!?;:]/g, ''))))]
            .filter(w => !answerWords.some(a => clean(a) === clean(w)));
        const bank = shuffled([...answerWords, ...shuffled(pool).slice(0, this.settings.decoys)]);
        this.answer = [];
        this.words = bank.map(text =>
        {
            const w = Math.max(120, this.measure.setText(text).width + 50);
            const tile = createTile(this, 0, 0, w, WORD_H, text, { color: COLORS.paper, fontSize: 46 });
            const word: Word = { tile, text, placed: false };
            tile.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onWord(word));
            return word;
        });
        this.layout(false);
    }

    /** Flows tiles left to right in rows: answer line(s) on top, the remaining bank below. */
    private layout (animate = true)
    {
        const place = (list: Word[], top: number) =>
        {
            let x = 60, y = top;
            for (const w of list)
            {
                if (x + w.tile.w > GAME_WIDTH - 60) { x = 60; y += WORD_H + 20; }
                const tx = x + w.tile.w / 2, ty = y + WORD_H / 2;
                if (animate) this.tweens.add({ targets: w.tile.box, x: tx, y: ty, duration: 150 });
                else w.tile.box.setPosition(tx, ty);
                x += w.tile.w + 16;
            }
        };
        place(this.answer, ANSWER_TOP);
        place(this.words.filter(w => !w.placed), BANK_TOP);
    }

    private onWord (word: Word)
    {
        if (!this.isPlaying || this.busy) return;
        sfx.tap();
        word.placed = !word.placed;
        if (word.placed) this.answer.push(word);
        else this.answer.splice(this.answer.indexOf(word), 1);
        word.tile.paint(word.placed ? '#ffffff' : COLORS.paper, word.placed ? COLORS.secondary : undefined);
        this.layout();
    }

    private showReading ()
    {
        if (!this.isPlaying || !this.readingsLeft || this.reading.text) return;
        this.readingsLeft--;
        this.reading.setText(`🔊 ${this.items[this.index].reading}`);
        sfx.speak(this.items[this.index].reading);
        this.updateReadButton();
    }

    private check ()
    {
        if (!this.isPlaying || this.busy || !this.answer.length) return;
        const item = this.items[this.index];
        const target = item.answer.split(/\s+/).map(clean);
        const given = this.answer.map(w => clean(w.text));
        if (given.join(' ') === target.join(' '))
        {
            this.busy = true;
            sfx.win();
            vibrate(25);
            for (const w of this.answer) w.tile.paint('#c8f2d8', COLORS.success);
            burst(this, GAME_WIDTH / 2, ANSWER_TOP + 60, COLORS.accent, 16);
            this.time.delayedCall(900, () =>
            {
                this.busy = false;
                if (!this.isPlaying) return;
                this.index++;
                if (this.index >= this.items.length) { this.win(); return; }
                this.showItem();
            });
            return;
        }

        sfx.bad();
        vibrate(150);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        // Words in the right position stay; the rest go back to the bank
        this.answer.forEach((w, i) =>
        {
            if (clean(w.text) === target[i]) { w.tile.paint('#c8f2d8', COLORS.success); return; }
            shake(this, w.tile.box, 10);
            w.tile.paint('#ffd0d0', COLORS.danger);
        });
        if (this.lives <= 0)
        {
            this.resultNote = GT.answerWas(item.answer);
            this.time.delayedCall(800, () => this.lose(GT.outOfLives));
            return;
        }
        floatText(this, GAME_WIDTH / 2, 900, GT.wrong, COLORS.danger);
        this.busy = true;
        this.time.delayedCall(700, () =>
        {
            this.busy = false;
            let keep = 0;
            while (keep < this.answer.length && clean(this.answer[keep].text) === target[keep]) keep++;
            for (const w of this.answer.slice(keep)) { w.placed = false; w.tile.paint(COLORS.paper); }
            this.answer = this.answer.slice(0, keep);
            this.layout();
        });
    }
}
