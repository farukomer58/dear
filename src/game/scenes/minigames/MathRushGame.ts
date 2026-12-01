import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, FONTS, GAME_WIDTH, chalkStyle, textStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createPanel, createTile, floatText, pick, randInt, shake, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export type MathOp = '+' | '-' | '×' | '÷';

export interface MathStage
{
    ops: MathOp[];
    /** Operands (for ÷: the quotient and divisor) are picked from this range. */
    range: [number, number];
    /** Problems to solve in this stage. */
    count: number;
    seconds: number;
    /** Ask for a missing operand instead of the result ("? × 7 = 56"). */
    missing?: boolean;
    /** Ottoman numerals only: show the modern digit under each key. */
    latinHints?: boolean;
}

export interface MathRushSettings
{
    stages: MathStage[];
    /** 'ottoman' writes every number with Ottoman (Arabic-Indic) digits ٠١٢٣٤٥٦٧٨٩. */
    numerals: 'latin' | 'ottoman';
    /** Seconds lost per wrong answer. */
    penalty: number;
}

const OTTOMAN_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PAD_TOP = 1060;
const KEY_W = 280;
const KEY_H = 150;

/** Mental arithmetic against the clock with a number pad. Also does Ottoman numerals. */
export class MathRushGame extends BaseMinigame<MathRushSettings>
{
    private stageIndex: number;
    private solved: number;
    private answer: number;
    private typed: string;
    private accepting: boolean;
    private problem: GameObjects.Text;
    private display: GameObjects.Text;
    private info: GameObjects.Text;
    private keys: { tile: Tile; digit: number; hint?: GameObjects.Text }[];

    constructor ()
    {
        super('MathRushGame');
    }

    protected setupGame ()
    {
        this.stageIndex = 0;
        this.solved = 0;
        this.typed = '';
        this.accepting = false;
        this.keys = [];

        const ottoman = this.settings.numerals === 'ottoman';
        createPanel(this, GAME_WIDTH / 2, 680, 960, 440);
        this.info = this.add.text(GAME_WIDTH / 2, 380, '', chalkStyle(54, { color: COLORS.accent })).setOrigin(0.5);
        const numberFont = ottoman ? { fontFamily: FONTS.ottoman, fontStyle: 'normal', padding: { x: 10, y: 24 } } : {};
        this.problem = this.add.text(GAME_WIDTH / 2, 600, '', textStyle(ottoman ? 120 : 110, { fontStyle: '700', ...numberFont })).setOrigin(0.5);
        this.display = this.add.text(GAME_WIDTH / 2, 790, '', textStyle(ottoman ? 100 : 90, { color: COLORS.secondaryDark, fontStyle: '700', ...numberFont }))
            .setOrigin(0.5);

        const layout = [1, 2, 3, 4, 5, 6, 7, 8, 9, -1, 0, -2];
        layout.forEach((d, i) =>
        {
            const x = GAME_WIDTH / 2 + ((i % 3) - 1) * (KEY_W + 24);
            const y = PAD_TOP + Math.floor(i / 3) * (KEY_H + 24) + KEY_H / 2;
            const label = d === -1 ? 'C' : d === -2 ? '⌫' : this.num(d);
            const special = d < 0;
            const tile = createTile(this, x, y, KEY_W, KEY_H, label, {
                color: special ? '#efe4cc' : COLORS.paper, fontSize: ottoman && !special ? 92 : 70,
                fontFamily: ottoman && !special ? FONTS.ottoman : undefined
            });
            tile.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onKey(d, tile));
            const hint = ottoman && !special
                ? this.add.text(x + KEY_W / 2 - 30, y + KEY_H / 2 - 30, `${d}`, textStyle(32, { color: COLORS.inkSoft })).setOrigin(0.5)
                : undefined;
            this.keys.push({ tile, digit: d, hint });
        });
        this.setLeftPill(`⏱ ${this.settings.stages[0].seconds}`);
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private num (n: number)
    {
        const s = `${n}`;
        return this.settings.numerals === 'ottoman' ? [...s].map(c => OTTOMAN_DIGITS[Number(c)] ?? c).join('') : s;
    }

    private async beginStage ()
    {
        this.accepting = false;
        this.solved = 0;
        for (const k of this.keys) k.hint?.setVisible(this.stage.latinHints !== false);
        this.setRightPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        this.nextProblem();
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (!this.isPlaying) return;
        this.accepting = true;
        this.startTimer(this.stage.seconds);
    }

    private nextProblem ()
    {
        const [lo, hi] = this.stage.range;
        const op = pick(this.stage.ops);
        let a = randInt(lo, hi), b = randInt(lo, hi), c: number;
        if (op === '+') c = a + b;
        else if (op === '-') { if (b > a) [a, b] = [b, a]; c = a - b; }
        else if (op === '×') c = a * b;
        else { b = Math.max(2, b); c = a; a = b * c; }

        const parts = [this.num(a), op, this.num(b), '=', this.num(c)];
        if (this.stage.missing && Math.random() < 0.6)
        {
            const hideFirst = Math.random() < 0.5;
            this.answer = hideFirst ? a : b;
            parts[hideFirst ? 0 : 2] = '?';
        }
        else
        {
            this.answer = c;
            parts[4] = '?';
        }
        // Numbers stay left-to-right even in Ottoman, as in the original documents
        this.problem.setText(parts.join(' '));
        if (this.problem.width > 900) this.problem.setScale(900 / this.problem.width); else this.problem.setScale(1);
        this.typed = '';
        this.display.setText('_');
        this.info.setText(GT.score(this.solved, this.stage.count));
    }

    private onKey (digit: number, tile: Tile)
    {
        if (!this.isPlaying || !this.accepting) return;
        sfx.tap();
        this.tweens.add({ targets: tile.box, scale: 0.94, duration: 60, yoyo: true });
        if (digit === -1) this.typed = '';
        else if (digit === -2) this.typed = this.typed.slice(0, -1);
        else if (this.typed.length < 4) this.typed += `${digit}`;
        this.display.setText(this.typed ? this.num(Number(this.typed)) : '_');

        // Checks automatically once enough digits are typed
        if (this.typed.length === `${this.answer}`.length) this.check();
    }

    private check ()
    {
        if (Number(this.typed) === this.answer)
        {
            this.solved++;
            sfx.good();
            vibrate(10);
            burst(this, GAME_WIDTH / 2, 790, COLORS.success, 10);
            if (this.solved >= this.stage.count) { this.onStageDone(); return; }
            this.nextProblem();
            return;
        }
        sfx.bad();
        vibrate(120);
        shake(this, this.display);
        floatText(this, GAME_WIDTH / 2, 720, `-${this.settings.penalty}`, COLORS.danger);
        this.addSeconds(-this.settings.penalty);
        this.typed = '';
        this.time.delayedCall(250, () => this.display.setText('_'));
    }

    private onStageDone ()
    {
        this.accepting = false;
        this.stopTimer();
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.win(); return; }
        sfx.coin();
        void this.beginStage();
    }
}
