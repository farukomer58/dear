import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, wait } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface SimonSettings
{
    /** Sequence length that wins the game. */
    goal: number;
    lives: number;
    /** Playback speed per light (ms) for lengths up to each threshold, e.g. [[4, 650], [8, 480], [99, 360]]. */
    tempo: [number, number][];
    /** From this length on, the pads swap places after every round. */
    shuffleFrom: number;
}

interface Pad { box: GameObjects.Container; g: GameObjects.Graphics; color: string; freq: number; slot: number }

const PAD = 400;
const GAP = 40;
const CENTER_Y = 1100;
const COLORS4 = ['#ff5d5d', '#3d8bfd', '#3fbf7f', '#ffc93c'];
const FREQ = [330, 392, 494, 587];
const SLOTS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

/** Watch the lights, then repeat them. The sequence grows by one every round. */
export class SimonGame extends BaseMinigame<SimonSettings>
{
    private pads: Pad[];
    private sequence: number[];
    private inputPos: number;
    private accepting: boolean;
    private lives: number;
    private info: GameObjects.Text;

    constructor ()
    {
        super('SimonGame');
    }

    protected setupGame ()
    {
        this.sequence = [];
        this.accepting = false;
        this.lives = this.settings.lives;
        this.pads = COLORS4.map((color, i) =>
        {
            const g = this.add.graphics();
            const box = this.add.container(0, 0, [g]).setSize(PAD, PAD).setInteractive({ useHandCursor: true });
            const pad: Pad = { box, g, color, freq: FREQ[i], slot: i };
            this.placePad(pad, false);
            this.drawPad(pad, false);
            box.on('pointerdown', () => this.onPress(i));
            return pad;
        });
        this.add.circle(GAME_WIDTH / 2, CENTER_Y, 120, toNum(COLORS.board)).setStrokeStyle(10, 0x000000, 0.3).setDepth(2);
        this.info = this.add.text(GAME_WIDTH / 2, CENTER_Y, '', chalkStyle(80, { color: COLORS.accent })).setOrigin(0.5).setDepth(3);
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.setLeftPill(GT.score(0, this.settings.goal));
    }

    protected startGame ()
    {
        this.sequence.push(Math.floor(Math.random() * 4));
        void this.playback();
    }

    private placePad (pad: Pad, animate: boolean)
    {
        const [sx, sy] = SLOTS[pad.slot];
        const x = GAME_WIDTH / 2 + sx * (PAD / 2 + GAP / 2);
        const y = CENTER_Y + sy * (PAD / 2 + GAP / 2);
        if (animate) this.tweens.add({ targets: pad.box, x, y, duration: 350, ease: 'Cubic.InOut' });
        else pad.box.setPosition(x, y);
    }

    private drawPad (pad: Pad, lit: boolean)
    {
        const g = pad.g;
        g.clear();
        g.fillStyle(0x000000, 0.3).fillRoundedRect(-PAD / 2 + 6, -PAD / 2 + 14, PAD, PAD, 60);
        g.fillStyle(toNum(pad.color), lit ? 1 : 0.55).fillRoundedRect(-PAD / 2, -PAD / 2, PAD, PAD, 60);
        if (lit) g.lineStyle(14, 0xffffff, 0.9).strokeRoundedRect(-PAD / 2 + 7, -PAD / 2 + 7, PAD - 14, PAD - 14, 54);
    }

    private flash (index: number, ms: number)
    {
        const pad = this.pads[index];
        this.drawPad(pad, true);
        sfx.note(pad.freq, ms / 1000);
        this.time.delayedCall(ms * 0.7, () => this.drawPad(pad, false));
    }

    private get tempo ()
    {
        return this.settings.tempo.find(([upTo]) => this.sequence.length <= upTo)?.[1] ?? 350;
    }

    private async playback ()
    {
        this.accepting = false;
        this.info.setText('👀');
        this.setLeftPill(GT.score(this.sequence.length - 1, this.settings.goal));
        await wait(this, 700);
        for (const index of this.sequence)
        {
            if (!this.isPlaying) return;
            this.flash(index, this.tempo);
            await wait(this, this.tempo);
        }
        if (!this.isPlaying) return;
        this.inputPos = 0;
        this.accepting = true;
        this.info.setText(`${this.sequence.length}`);
    }

    private onPress (index: number)
    {
        if (!this.isPlaying || !this.accepting) return;
        this.flash(index, 260);
        if (index !== this.sequence[this.inputPos])
        {
            this.accepting = false;
            sfx.bad();
            vibrate(200);
            this.cameras.main.shake(200, 0.01);
            this.lives--;
            this.setRightPill(GT.lives(this.lives, this.settings.lives));
            if (this.lives <= 0) { this.lose(GT.outOfLives); return; }
            this.info.setText('✗');
            // Same sequence again
            this.time.delayedCall(600, () => void this.playback());
            return;
        }
        this.inputPos++;
        if (this.inputPos < this.sequence.length) return;

        this.accepting = false;
        const done = this.sequence.length;
        this.setLeftPill(GT.score(done, this.settings.goal));
        burst(this, GAME_WIDTH / 2, CENTER_Y, COLORS.accent, 12);
        if (done >= this.settings.goal) { this.time.delayedCall(400, () => this.win()); return; }
        this.sequence.push(Math.floor(Math.random() * 4));
        if (done >= this.settings.shuffleFrom) this.shufflePads();
        this.time.delayedCall(500, () => void this.playback());
    }

    /** Swaps two pads' places, so the player must follow colours instead of positions. */
    private shufflePads ()
    {
        const a = Math.floor(Math.random() * 4);
        const b = (a + 1 + Math.floor(Math.random() * 3)) % 4;
        [this.pads[a].slot, this.pads[b].slot] = [this.pads[b].slot, this.pads[a].slot];
        this.placePad(this.pads[a], true);
        this.placePad(this.pads[b], true);
        this.info.setText('🔀');
    }
}
