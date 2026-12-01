import { Display, GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, floatText, randInt } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface OddOneSettings
{
    /** Boards to solve to win. */
    goal: number;
    /** Total seconds; each found tile adds `bonus`, a wrong tap removes `penalty`. */
    seconds: number;
    bonus: number;
    penalty: number;
    /** Lightness difference of the odd tile at the first and the last board (0–1). */
    difference: [number, number];
    /** Grid size at the first and the last board. */
    gridSize: [number, number];
}

const BOARD = 940;
const TOP = 520;

/** One tile has a slightly different shade. Find it, again and again, as the boards get harder. */
export class OddOneGame extends BaseMinigame<OddOneSettings>
{
    private tiles: GameObjects.Rectangle[];
    private found: number;
    private oddIndex: number;
    private info: GameObjects.Text;

    constructor ()
    {
        super('OddOneGame');
    }

    protected setupGame ()
    {
        this.tiles = [];
        this.found = 0;
        this.info = this.add.text(GAME_WIDTH / 2, 410, '', chalkStyle(60, { color: COLORS.accent })).setOrigin(0.5);
        this.setLeftPill(`⏱ ${this.settings.seconds}`);
        this.buildBoard();
    }

    protected startGame ()
    {
        this.startTimer(this.settings.seconds);
    }

    private buildBoard ()
    {
        for (const t of this.tiles) t.destroy();
        const { goal, difference, gridSize } = this.settings;
        const progress = Math.min(1, this.found / Math.max(1, goal - 1));
        const size = Math.round(gridSize[0] + (gridSize[1] - gridSize[0]) * progress);
        const diff = difference[0] + (difference[1] - difference[0]) * progress;
        const cell = BOARD / size;

        const hue = Math.random();
        const sat = 0.55 + Math.random() * 0.3;
        const light = 0.35 + Math.random() * 0.3;
        const base = Display.Color.HSLToColor(hue, sat, light).color;
        // The odd tile is lighter or darker, whichever stays in range
        const oddLight = light + diff <= 0.9 ? light + diff : light - diff;
        const odd = Display.Color.HSLToColor(hue, sat, oddLight).color;
        this.oddIndex = randInt(0, size * size - 1);

        this.tiles = Array.from({ length: size * size }, (_, i) =>
        {
            const x = (GAME_WIDTH - BOARD) / 2 + (i % size) * cell + cell / 2;
            const y = TOP + Math.floor(i / size) * cell + cell / 2;
            const gap = Math.max(6, cell * 0.08);
            const rect = this.add.rectangle(x, y, cell - gap, cell - gap, i === this.oddIndex ? odd : base)
                .setInteractive({ useHandCursor: true });
            rect.on('pointerdown', () => this.onTap(i));
            rect.setScale(0.6);
            this.tweens.add({ targets: rect, scale: 1, duration: 160, ease: 'Back.Out' });
            return rect;
        });
        this.info.setText(`👁 ${GT.score(this.found, goal)}`);
        this.setRightPill(`${size}×${size}`);
    }

    private onTap (i: number)
    {
        if (!this.isPlaying) return;
        const tile = this.tiles[i];
        if (i !== this.oddIndex)
        {
            sfx.bad();
            vibrate(100);
            floatText(this, tile.x, tile.y - 40, `-${this.settings.penalty}`, COLORS.danger);
            this.addSeconds(-this.settings.penalty);
            this.cameras.main.shake(120, 0.006);
            return;
        }
        this.found++;
        sfx.good();
        vibrate(15);
        burst(this, tile.x, tile.y, COLORS.accent, 10);
        floatText(this, tile.x, tile.y - 40, `+${this.settings.bonus}`, COLORS.success);
        this.addSeconds(this.settings.bonus);
        if (this.found >= this.settings.goal) { this.win(); return; }
        this.buildBoard();
    }
}
