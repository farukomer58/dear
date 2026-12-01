import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, textStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createPanel, createTile, floatText, shake, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface CodeBreakerStage
{
    digits: number;
    tries: number;
}

export interface CodeBreakerSettings
{
    stages: CodeBreakerStage[];
}

const HISTORY_TOP = 480;
const ROW_H = 74;
const PAD_TOP = 1270;

/**
 * "Sayı bulmaca": find the secret number with different digits (no leading 0).
 * +n = digits in the right place, -n = digits in the number but elsewhere.
 */
export class CodeBreakerGame extends BaseMinigame<CodeBreakerSettings>
{
    private stageIndex: number;
    private secret: string;
    private typed: string;
    private tries: number;
    private history: GameObjects.Text[];
    private display: GameObjects.Text;
    private keys: Tile[];
    private busy: boolean;

    constructor ()
    {
        super('CodeBreakerGame');
    }

    protected setupGame ()
    {
        this.stageIndex = 0;
        this.history = [];
        this.busy = false;
        this.keys = [];
        createPanel(this, GAME_WIDTH / 2, 830, 960, 800);
        this.display = this.add.text(GAME_WIDTH / 2, 370, '', chalkStyle(90, { color: COLORS.accent })).setOrigin(0.5);

        const layout = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];
        layout.forEach((label, i) =>
        {
            const x = GAME_WIDTH / 2 + ((i % 3) - 1) * 300;
            const y = PAD_TOP + Math.floor(i / 3) * 130 + 60;
            const tile = createTile(this, x, y, 280, 112, label, {
                color: label === '✓' ? COLORS.success : label === '⌫' ? '#efe4cc' : COLORS.paper,
                textColor: label === '✓' ? '#ffffff' : COLORS.ink, fontSize: 60
            });
            tile.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onKey(label, tile));
            this.keys.push(tile);
        });
        this.buildStage();
    }

    protected startGame ()
    {
        void this.banner(GT.stage(1, this.settings.stages.length));
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private buildStage ()
    {
        for (const h of this.history) h.destroy();
        this.history = [];
        const digits = shuffled([...'0123456789']);
        // No leading zero
        if (digits[0] === '0') [digits[0], digits[1]] = [digits[1], digits[0]];
        this.secret = digits.slice(0, this.stage.digits).join('');
        this.typed = '';
        this.tries = 0;
        this.history.push(this.add.text(GAME_WIDTH / 2, HISTORY_TOP - 20, GT.codeRules(this.stage.digits), textStyle(38, {
            color: COLORS.inkSoft, wordWrap: { width: 880, useAdvancedWrap: true }
        })).setOrigin(0.5, 0));
        this.updateDisplay();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        this.setRightPill(GT.codeTries(this.stage.tries));
    }

    private updateDisplay ()
    {
        const n = this.stage.digits;
        this.display.setText([...this.typed.padEnd(n, '_')].join(' '));
    }

    private onKey (label: string, tile: Tile)
    {
        if (!this.isPlaying || this.busy) return;
        this.tweens.add({ targets: tile.box, scale: 0.93, duration: 60, yoyo: true });
        sfx.tap();
        if (label === '⌫') this.typed = this.typed.slice(0, -1);
        else if (label === '✓') { this.submit(); return; }
        else if (this.typed.length < this.stage.digits)
        {
            if (this.typed.includes(label) || (this.typed === '' && label === '0'))
            {
                sfx.bad();
                shake(this, this.display);
                floatText(this, GAME_WIDTH / 2, 300, this.typed.includes(label) ? GT.codeRepeat : GT.codeZero, COLORS.danger, 44);
                return;
            }
            this.typed += label;
        }
        this.updateDisplay();
    }

    private submit ()
    {
        const n = this.stage.digits;
        if (this.typed.length < n)
        {
            sfx.bad();
            shake(this, this.display);
            return;
        }
        let plus = 0, minus = 0;
        [...this.typed].forEach((d, i) =>
        {
            if (this.secret[i] === d) plus++;
            else if (this.secret.includes(d)) minus++;
        });
        this.tries++;
        const row = this.history.length - 1;
        const line = this.add.text(GAME_WIDTH / 2, HISTORY_TOP + 130 + row * ROW_H, GT.codeLine(this.tries, [...this.typed].join(' '), plus, minus), textStyle(50, {
            fontStyle: '700', color: plus === n ? COLORS.success : COLORS.ink
        })).setOrigin(0.5);
        this.history.push(line);
        line.setAlpha(0);
        this.tweens.add({ targets: line, alpha: 1, duration: 200 });
        // Older guesses scroll up when the list is full
        const maxRows = 8;
        if (this.history.length - 1 > maxRows)
        {
            this.history.splice(1, 1)[0].destroy();
            this.history.slice(1).forEach((h, i) => h.setY(HISTORY_TOP + 130 + i * ROW_H));
        }
        this.typed = '';
        this.updateDisplay();
        this.setRightPill(GT.codeTries(this.stage.tries - this.tries));

        if (plus === n)
        {
            this.busy = true;
            sfx.win();
            vibrate(30);
            burst(this, GAME_WIDTH / 2, 370, COLORS.accent, 16);
            this.stageIndex++;
            if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(800, () => this.win()); return; }
            this.time.delayedCall(1400, () =>
            {
                this.busy = false;
                if (!this.isPlaying) return;
                this.buildStage();
                void this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
            });
            return;
        }
        sfx.flip();
        if (this.tries >= this.stage.tries)
        {
            this.resultNote = GT.answerWas(this.secret);
            this.time.delayedCall(600, () => this.lose(GT.codeLost));
        }
    }
}
