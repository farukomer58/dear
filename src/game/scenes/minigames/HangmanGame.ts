import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, PALETTE, chalkStyle, textStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { trUpper } from '../../systems/poem';
import { burst, createKeyboard, emojiText, floatText, makeTexture, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface HangmanWord
{
    word: string;
    category: string;
}

export interface HangmanSettings
{
    words: HangmanWord[];
    /** Words to solve to win. */
    rounds: number;
    /** Wrong letters allowed per word (one balloon each). */
    balloons: number;
}

const BALLOON_Y = 560;
const WORD_Y = 1010;

/** Guess the word letter by letter. Every wrong letter pops one of the child's balloons. */
export class HangmanGame extends BaseMinigame<HangmanSettings>
{
    private queue: HangmanWord[];
    private round: number;
    private word: string[];
    private found: Set<string>;
    private tried: Set<string>;
    private balloons: GameObjects.Image[];
    private strings: GameObjects.Graphics;
    private slots: GameObjects.Text[];
    private category: GameObjects.Text;
    private keys: Map<string, Tile>;
    private busy: boolean;

    constructor ()
    {
        super('HangmanGame');
    }

    protected setupGame ()
    {
        this.queue = shuffled(this.settings.words);
        this.round = 0;
        this.balloons = [];
        this.slots = [];
        this.busy = false;
        makeTexture(this, 'arc-balloon-small', 100, 130, ctx =>
        {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.ellipse(50, 55, 44, 52, 0, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.moveTo(43, 106); ctx.lineTo(57, 106); ctx.lineTo(50, 114); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath(); ctx.ellipse(32, 36, 8, 14, -0.5, 0, Math.PI * 2); ctx.fill();
        });
        this.strings = this.add.graphics();
        emojiText(this, GAME_WIDTH / 2, 820, '🧒', 120).setDepth(3);
        this.category = this.add.text(GAME_WIDTH / 2, 360, '', chalkStyle(54, { color: COLORS.accent })).setOrigin(0.5);
        this.keys = createKeyboard(this, 1330, key => this.guess(key));
        this.startRound();
    }

    protected startGame () { /* letters can be picked right away */ }

    private startRound ()
    {
        const entry = this.queue[this.round % this.queue.length];
        this.word = [...trUpper(entry.word)];
        this.found = new Set();
        this.tried = new Set();
        this.category.setText(`${GT.hangmanCategory}: ${entry.category}`);
        for (const [, t] of this.keys) { t.paint(COLORS.paper); t.text.setColor(COLORS.ink); t.box.setAlpha(1); }

        // Balloons in a fan above the child
        for (const b of this.balloons) b.destroy();
        const n = this.settings.balloons;
        this.balloons = Array.from({ length: n }, (_, i) =>
        {
            const a = (i - (n - 1) / 2) * 0.32;
            return this.add.image(GAME_WIDTH / 2 + Math.sin(a) * 300, BALLOON_Y - Math.cos(a) * 120 + 60, 'arc-balloon-small')
                .setTint(toNum(PALETTE[i % PALETTE.length])).setData('color', PALETTE[i % PALETTE.length]).setDepth(2);
        });
        this.drawStrings();

        for (const s of this.slots) s.destroy();
        const letters = this.word.length;
        const step = Math.min(96, 980 / letters);
        this.slots = this.word.map((ch, i) =>
        {
            const x = GAME_WIDTH / 2 + (i - (letters - 1) / 2) * step;
            const isLetter = /\p{L}/u.test(ch);
            if (!isLetter) this.found.add(ch);
            return this.add.text(x, WORD_Y, isLetter ? '_' : ch, textStyle(Math.round(step * 0.9), {
                color: COLORS.chalk, fontStyle: '700'
            })).setOrigin(0.5);
        });
        this.setLeftPill(GT.score(this.round, this.settings.rounds));
        this.setRightPill(`🎈 ${this.balloons.length}`);
    }

    private drawStrings ()
    {
        this.strings.clear();
        this.strings.lineStyle(3, 0xffffff, 0.8);
        for (const b of this.balloons) this.strings.lineBetween(b.x, b.y + 60, GAME_WIDTH / 2 + 40, 790);
    }

    private guess (key: string)
    {
        if (!this.isPlaying || this.busy || this.tried.has(key)) return;
        this.tried.add(key);
        const tile = this.keys.get(key);
        if (this.word.includes(key))
        {
            this.found.add(key);
            sfx.good();
            tile?.paint(COLORS.success);
            tile?.text.setColor('#ffffff');
            this.word.forEach((ch, i) =>
            {
                if (ch !== key) return;
                this.slots[i].setText(ch).setColor(COLORS.accent).setScale(1.4);
                this.tweens.add({ targets: this.slots[i], scale: 1, duration: 200 });
            });
            if (this.word.every(ch => this.found.has(ch))) this.onRoundEnd(true);
            return;
        }
        tile?.box.setAlpha(0.35);
        sfx.bad();
        vibrate(80);
        const balloon = this.balloons.pop();
        if (balloon)
        {
            burst(this, balloon.x, balloon.y, balloon.getData('color') as string, 10);
            balloon.destroy();
            sfx.boom();
            this.drawStrings();
        }
        this.setRightPill(`🎈 ${this.balloons.length}`);
        if (!this.balloons.length) this.onRoundEnd(false);
    }

    private onRoundEnd (won: boolean)
    {
        this.busy = true;
        const answer = this.word.join('');
        if (!won)
        {
            // Show the missing letters in red
            this.word.forEach((ch, i) => { if (!this.found.has(ch)) this.slots[i].setText(ch).setColor(COLORS.danger); });
            this.resultNote = GT.answerWas(answer);
            this.time.delayedCall(1200, () => this.lose(GT.hangmanLost));
            return;
        }
        sfx.win();
        floatText(this, GAME_WIDTH / 2, 900, GT.great, COLORS.accent, 90);
        this.round++;
        this.setLeftPill(GT.score(this.round, this.settings.rounds));
        if (this.round >= this.settings.rounds) { this.time.delayedCall(900, () => this.win()); return; }
        this.time.delayedCall(1300, () =>
        {
            this.busy = false;
            if (this.isPlaying) this.startRound();
        });
    }
}
