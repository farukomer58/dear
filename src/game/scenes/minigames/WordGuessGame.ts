import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { trUpper } from '../../systems/poem';
import { burst, createKeyboard, createTile, floatText, shake, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface WordGuessSettings
{
    /** Secret words (5 letters, Turkish). Each round picks one at random. */
    words: string[];
    /** Words to find to win; missing one costs a life. */
    rounds: number;
    tries: number;
    lives: number;
}

const LEN = 5;
const CELL = 150;
const GAP = 14;
const TOP = 380;
const GREEN = '#3fbf7f';
const YELLOW = '#f2b705';
const GREY = '#7d8590';

/** Guess the hidden 5-letter word: green = right place, yellow = in the word elsewhere, grey = not in it. */
export class WordGuessGame extends BaseMinigame<WordGuessSettings>
{
    private queue: string[];
    private secret: string[];
    private round: number;
    private solved: number;
    private lives: number;
    private row: number;
    private current: string[];
    private grid: Tile[][];
    private keys: Map<string, Tile>;
    private keyState: Map<string, string>;
    private busy: boolean;
    private info: GameObjects.Text;

    constructor ()
    {
        super('WordGuessGame');
    }

    protected setupGame ()
    {
        this.queue = shuffled(this.settings.words.map(w => trUpper(w)).filter(w => [...w].length === LEN));
        this.round = 0;
        this.solved = 0;
        this.lives = this.settings.lives;
        this.busy = false;
        this.grid = [];
        const left = (GAME_WIDTH - (LEN * CELL + (LEN - 1) * GAP)) / 2;
        for (let r = 0; r < this.settings.tries; r++)
        {
            this.grid.push(Array.from({ length: LEN }, (_, c) =>
                createTile(this, left + c * (CELL + GAP) + CELL / 2, TOP + r * (CELL + GAP) + CELL / 2, CELL, CELL, '', {
                    color: '#f6efe0', fontSize: 84, shade: ''
                })));
        }
        this.info = this.add.text(GAME_WIDTH / 2, 330, '', chalkStyle(44, { color: COLORS.accent })).setOrigin(0.5);
        this.keys = createKeyboard(this, 1390, key => this.onKey(key), ['⌫', '✓']);
        this.startRound();
    }

    protected startGame () { /* typing starts right away */ }

    private startRound ()
    {
        this.secret = [...this.queue[this.round % this.queue.length]];
        this.row = 0;
        this.current = [];
        this.keyState = new Map();
        for (const row of this.grid) for (const t of row) { t.text.setText('').setColor(COLORS.ink); t.paint('#f6efe0', undefined, ''); }
        for (const [k, t] of this.keys) if (k.length === 1 && /\p{L}/u.test(k)) { t.paint(COLORS.paper); t.text.setColor(COLORS.ink); }
        this.info.setText(GT.wordGuessRound(this.round + 1, this.solved, this.settings.rounds));
        this.setLeftPill(GT.score(this.solved, this.settings.rounds));
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.drawCurrent();
    }

    private drawCurrent ()
    {
        this.grid[this.row]?.forEach((t, i) =>
        {
            t.text.setText(this.current[i] ?? '');
            t.paint(this.current[i] ? '#ffffff' : '#f6efe0', i === this.current.length ? COLORS.secondary : undefined, '');
        });
    }

    private onKey (key: string)
    {
        if (!this.isPlaying || this.busy) return;
        if (key === '⌫') { this.current.pop(); sfx.tap(); }
        else if (key === '✓') { this.submit(); return; }
        else if (this.current.length < LEN) { this.current.push(key); sfx.tap(); }
        this.drawCurrent();
    }

    private submit ()
    {
        if (this.current.length < LEN)
        {
            sfx.bad();
            for (const t of this.grid[this.row]) shake(this, t.box, 8);
            floatText(this, GAME_WIDTH / 2, TOP + this.row * (CELL + GAP), GT.wordGuessShort, COLORS.danger);
            return;
        }
        // Score letters: exact matches first, then present letters (each secret letter used once)
        const guess = this.current;
        const result = Array<string>(LEN).fill(GREY);
        const left = new Map<string, number>();
        guess.forEach((ch, i) =>
        {
            if (ch === this.secret[i]) result[i] = GREEN;
            else left.set(this.secret[i], (left.get(this.secret[i]) ?? 0) + 1);
        });
        guess.forEach((ch, i) =>
        {
            if (result[i] === GREEN || !left.get(ch)) return;
            result[i] = YELLOW;
            left.set(ch, left.get(ch)! - 1);
        });

        this.busy = true;
        const row = this.grid[this.row];
        row.forEach((t, i) =>
        {
            this.time.delayedCall(i * 170, () =>
            {
                this.tweens.add({
                    targets: t.box, scaleY: 0, duration: 90, yoyo: true,
                    onYoyo: () => { t.paint(result[i], undefined, ''); t.text.setColor('#ffffff'); }
                });
                sfx.flip();
            });
            // Keyboard keeps the best information per letter
            const rank = (c?: string) => (c === GREEN ? 3 : c === YELLOW ? 2 : c === GREY ? 1 : 0);
            if (rank(result[i]) > rank(this.keyState.get(guess[i])))
            {
                this.keyState.set(guess[i], result[i]);
                this.time.delayedCall(LEN * 170 + 100, () =>
                {
                    const key = this.keys.get(guess[i]);
                    key?.paint(result[i]);
                    key?.text.setColor('#ffffff');
                });
            }
        });

        this.time.delayedCall(LEN * 170 + 200, () =>
        {
            this.busy = false;
            if (!this.isPlaying) return;
            const won = result.every(c => c === GREEN);
            this.row++;
            this.current = [];
            if (won) { this.onRoundEnd(true); return; }
            if (this.row >= this.settings.tries) { this.onRoundEnd(false); return; }
            this.drawCurrent();
        });
    }

    private onRoundEnd (won: boolean)
    {
        this.busy = true;
        const word = this.secret.join('');
        if (won)
        {
            this.solved++;
            sfx.win();
            vibrate(30);
            burst(this, GAME_WIDTH / 2, TOP + (this.row - 1) * (CELL + GAP), COLORS.accent, 16);
            floatText(this, GAME_WIDTH / 2, 700, GT.great, COLORS.accent, 90);
        }
        else
        {
            this.lives--;
            sfx.bad();
            floatText(this, GAME_WIDTH / 2, 700, GT.answerWas(word), COLORS.danger, 70);
        }
        this.setLeftPill(GT.score(this.solved, this.settings.rounds));
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.solved >= this.settings.rounds) { this.time.delayedCall(900, () => this.win()); return; }
        if (this.lives <= 0) { this.resultNote = GT.answerWas(word); this.time.delayedCall(1200, () => this.lose(GT.outOfLives)); return; }
        this.round++;
        this.time.delayedCall(1600, () =>
        {
            this.busy = false;
            if (this.isPlaying) this.startRound();
        });
    }
}
