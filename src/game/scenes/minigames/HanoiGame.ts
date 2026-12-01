import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, PALETTE, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, floatText, shake } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface HanoiSettings
{
    /** Disks per stage. */
    stages: number[];
    /** Extra moves allowed on top of the minimum (2ⁿ − 1). */
    spare: number;
}

const PEG_X = [200, 540, 880];
const BASE_Y = 1440;
const DISK_H = 66;
const LIFT_Y = 640;

/** Towers of Hanoi: move the whole tower to the right peg; a disk never goes on a smaller one. */
export class HanoiGame extends BaseMinigame<HanoiSettings>
{
    private pegs: number[][];
    private disks: GameObjects.Rectangle[];
    private held?: { disk: number; from: number };
    private moves: number;
    private stageIndex: number;
    private info: GameObjects.Text;
    private busy: boolean;

    constructor ()
    {
        super('HanoiGame');
    }

    protected setupGame ()
    {
        this.stageIndex = 0;
        this.disks = [];
        this.busy = false;
        const g = this.add.graphics();
        g.fillStyle(0x8a5a3b, 1).fillRoundedRect(60, BASE_Y, GAME_WIDTH - 120, 40, 16);
        PEG_X.forEach((x, i) =>
        {
            g.fillStyle(0xa8754f, 1).fillRoundedRect(x - 14, BASE_Y - 560, 28, 560, 12);
            // Tall invisible zone per peg: tap anywhere above it
            this.add.zone(x, BASE_Y - 450, 330, 1000).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onPeg(i));
        });
        this.add.text(PEG_X[2], BASE_Y + 90, '🏁', chalkStyle(60)).setOrigin(0.5);
        this.info = this.add.text(GAME_WIDTH / 2, 420, '', chalkStyle(56, { color: COLORS.accent })).setOrigin(0.5);
        createButton(this, GAME_WIDTH / 2, 1700, GT.reset, () => this.buildStage(), {
            width: 420, height: 120, fontSize: 48, color: COLORS.secondary, shade: COLORS.secondaryDark
        });
        this.buildStage();
    }

    protected startGame ()
    {
        void this.banner(GT.stage(1, this.settings.stages.length));
    }

    private get diskCount () { return this.settings.stages[this.stageIndex]; }
    private get limit () { return 2 ** this.diskCount - 1 + this.settings.spare; }

    private buildStage ()
    {
        if (!this.isPlaying && this.disks.length) return;
        for (const d of this.disks) d.destroy();
        const n = this.diskCount;
        this.pegs = [[...Array(n).keys()].reverse(), [], []];
        this.held = undefined;
        this.moves = 0;
        this.disks = [...Array(n).keys()].map(i =>
            this.add.rectangle(0, 0, 110 + i * (190 / Math.max(1, n - 1)), DISK_H - 8, toNum(PALETTE[i % PALETTE.length]))
                .setStrokeStyle(5, 0x000000, 0.2).setDepth(5));
        this.layout();
        this.updateInfo();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
    }

    private layout ()
    {
        this.pegs.forEach((peg, p) => peg.forEach((disk, h) =>
        {
            if (this.held?.disk === disk) return;
            this.disks[disk].setPosition(PEG_X[p], BASE_Y - DISK_H / 2 - h * DISK_H);
        }));
    }

    private updateInfo ()
    {
        this.info.setText(GT.hanoiInfo(this.moves, 2 ** this.diskCount - 1));
        this.setRightPill(GT.movesLeft(this.limit - this.moves));
    }

    private onPeg (p: number)
    {
        if (!this.isPlaying || this.busy) return;
        const peg = this.pegs[p];
        if (!this.held)
        {
            if (!peg.length) return;
            const disk = peg[peg.length - 1];
            this.held = { disk, from: p };
            sfx.tap();
            this.tweens.add({ targets: this.disks[disk], y: LIFT_Y, duration: 140, ease: 'Cubic.Out' });
            return;
        }

        const { disk, from } = this.held;
        if (p === from)
        {
            this.held = undefined;
            this.drop(disk, p);
            return;
        }
        const top = peg[peg.length - 1];
        if (top !== undefined && top < disk)
        {
            sfx.bad();
            vibrate(100);
            shake(this, this.disks[disk]);
            floatText(this, PEG_X[p], LIFT_Y - 100, GT.hanoiNo, COLORS.danger);
            return;
        }
        this.pegs[from].pop();
        peg.push(disk);
        this.held = undefined;
        this.moves++;
        this.updateInfo();
        this.drop(disk, p);

        if (this.pegs[2].length === this.diskCount) { this.onStageDone(); return; }
        if (this.moves >= this.limit) this.time.delayedCall(500, () => this.lose(GT.outOfMoves));
    }

    private drop (disk: number, p: number)
    {
        const h = this.pegs[p].indexOf(disk);
        this.busy = true;
        this.tweens.add({
            targets: this.disks[disk], x: PEG_X[p], duration: 120, ease: 'Sine.Out',
            onComplete: () => this.tweens.add({
                targets: this.disks[disk], y: BASE_Y - DISK_H / 2 - h * DISK_H, duration: 140, ease: 'Bounce.Out',
                onComplete: () => { this.busy = false; sfx.flip(); }
            })
        });
    }

    private onStageDone ()
    {
        const perfect = this.moves === 2 ** this.diskCount - 1;
        sfx.coin();
        burst(this, PEG_X[2], BASE_Y - 200, COLORS.accent, 20);
        if (perfect) floatText(this, GAME_WIDTH / 2, 600, GT.perfect, COLORS.accent, 80);
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(800, () => this.win()); return; }
        this.time.delayedCall(900, () =>
        {
            if (!this.isPlaying) return;
            this.buildStage();
            void this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        });
    }
}
