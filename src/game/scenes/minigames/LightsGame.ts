import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, randInt } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface LightsStage
{
    size: number;
    /** Random presses used to scramble the board (the solution needs at most this many). */
    presses: number;
    /** Extra moves allowed on top of `presses`. */
    spare: number;
}

export interface LightsSettings
{
    stages: LightsStage[];
}

const BOARD = 900;
const TOP = 520;

/** Tapping a lamp switches it and its four neighbours. Turn every lamp off. */
export class LightsGame extends BaseMinigame<LightsSettings>
{
    private stageIndex: number;
    private on: boolean[];
    private start: boolean[];
    private lamps: GameObjects.Container[];
    private movesLeft: number;
    private info: GameObjects.Text;

    constructor ()
    {
        super('LightsGame');
    }

    protected setupGame ()
    {
        this.stageIndex = 0;
        this.lamps = [];
        this.info = this.add.text(GAME_WIDTH / 2, 420, '', chalkStyle(56, { color: COLORS.accent })).setOrigin(0.5);
        createButton(this, GAME_WIDTH / 2, 1620, GT.reset, () => this.restart(), {
            width: 420, height: 120, fontSize: 48, color: COLORS.secondary, shade: COLORS.secondaryDark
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
        for (const l of this.lamps) l.destroy();
        const { size, presses } = this.stage;
        this.on = Array(size * size).fill(false);
        // Scramble by pressing random distinct lamps, so the board is always solvable
        const pressed = new Set<number>();
        while (pressed.size < presses) pressed.add(randInt(0, size * size - 1));
        for (const i of pressed) this.toggle(i, false);
        if (this.on.every(v => !v)) this.toggle(0, false);
        this.start = [...this.on];

        const cell = BOARD / size;
        this.lamps = Array.from({ length: size * size }, (_, i) =>
        {
            const x = (GAME_WIDTH - BOARD) / 2 + (i % size) * cell + cell / 2;
            const y = TOP + Math.floor(i / size) * cell + cell / 2;
            const g = this.add.graphics();
            const lamp = this.add.container(x, y, [g]).setSize(cell - 12, cell - 12).setInteractive({ useHandCursor: true });
            lamp.on('pointerdown', () => this.press(i));
            return lamp;
        });
        this.movesLeft = presses + this.stage.spare;
        this.redraw();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
    }

    private toggle (i: number, draw = true)
    {
        const size = this.stage.size;
        const r = Math.floor(i / size), c = i % size;
        for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]])
        {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
            this.on[nr * size + nc] = !this.on[nr * size + nc];
        }
        if (draw) this.redraw();
    }

    private redraw ()
    {
        const cell = BOARD / this.stage.size;
        const s = cell - 16;
        this.lamps.forEach((lamp, i) =>
        {
            const g = lamp.list[0] as GameObjects.Graphics;
            g.clear();
            if (this.on[i])
            {
                g.fillStyle(toNum(COLORS.accent), 0.25).fillCircle(0, 0, s * 0.62);
                g.fillStyle(toNum(COLORS.accent), 1).fillRoundedRect(-s / 2, -s / 2, s, s, s * 0.22);
                g.fillStyle(0xffffff, 0.6).fillCircle(-s * 0.2, -s * 0.2, s * 0.12);
            }
            else
            {
                g.fillStyle(0x000000, 0.3).fillRoundedRect(-s / 2 + 4, -s / 2 + 8, s, s, s * 0.22);
                g.fillStyle(0x3a4250, 1).fillRoundedRect(-s / 2, -s / 2, s, s, s * 0.22);
            }
        });
        const lit = this.on.filter(Boolean).length;
        this.info.setText(`💡 ${lit}`);
        this.setRightPill(GT.movesLeft(this.movesLeft));
    }

    private press (i: number)
    {
        if (!this.isPlaying || this.movesLeft <= 0) return;
        this.movesLeft--;
        this.toggle(i);
        sfx.flip();
        vibrate(8);
        this.tweens.add({ targets: this.lamps[i], scale: 0.9, duration: 60, yoyo: true });
        if (this.on.every(v => !v)) { this.onStageDone(); return; }
        if (this.movesLeft <= 0) this.time.delayedCall(400, () => this.lose(GT.outOfMoves));
    }

    /** Back to the scrambled board with full moves. */
    private restart ()
    {
        if (!this.isPlaying) return;
        this.on = [...this.start];
        this.movesLeft = this.stage.presses + this.stage.spare;
        this.redraw();
    }

    private onStageDone ()
    {
        sfx.coin();
        burst(this, GAME_WIDTH / 2, TOP + BOARD / 2, COLORS.accent, 20);
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(500, () => this.win()); return; }
        this.time.delayedCall(600, () =>
        {
            if (!this.isPlaying) return;
            this.buildStage();
            void this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        });
    }
}
