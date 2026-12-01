import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, PALETTE, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createTile, floatText, shake, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface SchulteStage
{
    /** Grid is size x size, numbers 1..size². */
    size: number;
    /** Tap from the biggest number down. */
    reverse: boolean;
    seconds: number;
    /** The tiles swap places after every correct tap. */
    reshuffle: boolean;
}

export interface SchulteSettings
{
    stages: SchulteStage[];
    /** Seconds lost per wrong tap. */
    penalty: number;
}

const BOARD = 940;
const TOP = 560;

/** Find the numbers in order as fast as you can. Later stages go backwards or reshuffle. */
export class SchulteGame extends BaseMinigame<SchulteSettings>
{
    private tiles: { tile: Tile; n: number }[];
    private stageIndex: number;
    private next: number;
    private accepting: boolean;
    private info: GameObjects.Text;

    constructor ()
    {
        super('SchulteGame');
    }

    protected setupGame ()
    {
        this.tiles = [];
        this.stageIndex = 0;
        this.accepting = false;
        this.info = this.add.text(GAME_WIDTH / 2, 420, '', chalkStyle(64, { color: COLORS.accent })).setOrigin(0.5);
        this.buildBoard();
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private buildBoard ()
    {
        for (const t of this.tiles) t.tile.box.destroy();
        const { size, reverse } = this.stage;
        const cell = BOARD / size;
        const numbers = shuffled(Array.from({ length: size * size }, (_, i) => i + 1));
        this.next = reverse ? size * size : 1;
        this.tiles = numbers.map((n, i) =>
        {
            const x = (GAME_WIDTH - BOARD) / 2 + (i % size) * cell + cell / 2;
            const y = TOP + Math.floor(i / size) * cell + cell / 2;
            const tile = createTile(this, x, y, cell - 14, cell - 14, `${n}`, {
                color: COLORS.paper, textColor: PALETTE[(n * 7) % PALETTE.length], fontSize: Math.round(cell * 0.42)
            });
            // Coloured digits add a little visual noise
            tile.text.setStroke(COLORS.ink, 6);
            tile.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onTap(entry));
            const entry = { tile, n };
            return entry;
        });
        this.updateInfo();
        this.setRightPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        this.setLeftPill(`⏱ ${this.stage.seconds}`);
    }

    private async beginStage ()
    {
        this.accepting = false;
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (!this.isPlaying) return;
        this.accepting = true;
        this.startTimer(this.stage.seconds);
    }

    private updateInfo ()
    {
        this.info.setText(GT.schulteFind(this.next, this.stage.reverse));
    }

    private onTap (entry: { tile: Tile; n: number })
    {
        if (!this.isPlaying || !this.accepting || entry.tile.box.alpha < 1) return;
        if (entry.n !== this.next)
        {
            sfx.bad();
            vibrate(100);
            shake(this, entry.tile.box);
            entry.tile.paint('#ffd0d0');
            this.time.delayedCall(250, () => entry.tile.paint(COLORS.paper));
            floatText(this, entry.tile.box.x, entry.tile.box.y - 60, `-${this.settings.penalty}`, COLORS.danger);
            this.addSeconds(-this.settings.penalty);
            return;
        }
        sfx.tap();
        vibrate(8);
        entry.tile.paint('#c8f2d8');
        entry.tile.box.setAlpha(0.45);
        burst(this, entry.tile.box.x, entry.tile.box.y, COLORS.success, 5);
        const last = this.stage.reverse ? this.next === 1 : this.next === this.stage.size ** 2;
        this.next += this.stage.reverse ? -1 : 1;
        if (last) { this.onStageDone(); return; }
        this.updateInfo();
        if (this.stage.reshuffle) this.reshuffle();
    }

    /** Swaps the positions of the remaining tiles. */
    private reshuffle ()
    {
        const left = this.tiles.filter(t => t.tile.box.alpha === 1);
        const spots = shuffled(left.map(t => ({ x: t.tile.box.x, y: t.tile.box.y })));
        left.forEach((t, i) => this.tweens.add({ targets: t.tile.box, x: spots[i].x, y: spots[i].y, duration: 180 }));
    }

    private onStageDone ()
    {
        this.accepting = false;
        this.stopTimer();
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(300, () => this.win()); return; }
        sfx.coin();
        this.time.delayedCall(400, () =>
        {
            if (!this.isPlaying) return;
            this.buildBoard();
            void this.beginStage();
        });
    }
}
