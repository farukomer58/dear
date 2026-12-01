import { Display, GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, floatText } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface StackSettings
{
    /** Floors to build per stage; the slider gets faster every stage. */
    floorsPerStage: number[];
    /** Slider speed in px/s per stage. */
    speeds: number[];
    startWidth: number;
    lives: number;
    /** A drop this close (px) to the block below counts as perfect and keeps the full width. */
    perfectPx: number;
}

const BASE_Y = 1660;
const H = 72;
const MIN_X = 60;
const MAX_X = GAME_WIDTH - 60;

/** Tap to drop the sliding block; whatever hangs over is cut off. Build the tower without running out of block. */
export class StackGame extends BaseMinigame<StackSettings>
{
    private tower: GameObjects.Container;
    private blocks: { x: number; w: number }[];
    private slider?: GameObjects.Rectangle;
    private dir: number;
    private floors: number;
    private stageIndex: number;
    private lives: number;
    private streak: number;
    private info: GameObjects.Text;
    private sliding: boolean;

    constructor ()
    {
        super('StackGame');
    }

    protected setupGame ()
    {
        this.tower = this.add.container(0, 0).setDepth(5);
        this.blocks = [];
        this.floors = 0;
        this.stageIndex = 0;
        this.lives = this.settings.lives;
        this.streak = 0;
        this.sliding = false;
        this.slider = undefined;

        this.addBlock(GAME_WIDTH / 2, this.settings.startWidth);
        this.info = this.add.text(GAME_WIDTH / 2, 370, '', chalkStyle(56, { color: COLORS.accent })).setOrigin(0.5).setDepth(10);
        this.updateInfo();
        this.input.on('pointerdown', () => this.drop());
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.setLeftPill(GT.stageShort(1, this.settings.speeds.length));
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private get goal () { return this.settings.floorsPerStage.slice(0, this.stageIndex + 1).reduce((a, b) => a + b, 0); }

    private async beginStage ()
    {
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.speeds.length));
        this.updateInfo();
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.speeds.length));
        if (!this.isPlaying) return;
        this.spawnSlider();
    }

    private colorFor (floor: number)
    {
        return Display.Color.HSLToColor(((floor * 0.035) + 0.55) % 1, 0.65, 0.6).color;
    }

    private yFor (floor: number) { return BASE_Y - floor * H; }

    private addBlock (x: number, w: number)
    {
        const floor = this.blocks.length;
        const rect = this.add.rectangle(x, this.yFor(floor), w, H - 4, this.colorFor(floor)).setStrokeStyle(4, 0x000000, 0.15);
        this.tower.add(rect);
        this.blocks.push({ x, w });
        // Keep the top of the tower in the middle of the screen
        const topScreenY = this.yFor(floor) + this.tower.y;
        if (topScreenY < 1000) this.tweens.add({ targets: this.tower, y: this.tower.y + (1000 - topScreenY), duration: 250 });
    }

    private spawnSlider ()
    {
        const top = this.blocks[this.blocks.length - 1];
        const floor = this.blocks.length;
        this.dir = floor % 2 ? 1 : -1;
        const x = this.dir > 0 ? MIN_X + top.w / 2 : MAX_X - top.w / 2;
        this.slider = this.add.rectangle(x, this.yFor(floor), top.w, H - 4, this.colorFor(floor)).setStrokeStyle(4, 0xffffff, 0.6);
        this.tower.add(this.slider);
        this.sliding = true;
    }

    update (_time: number, delta: number)
    {
        if (!this.isPlaying || !this.sliding || !this.slider) return;
        const speed = this.settings.speeds[this.stageIndex];
        const s = this.slider;
        s.x += this.dir * speed * delta / 1000;
        if (s.x + s.width / 2 > MAX_X) { s.x = MAX_X - s.width / 2; this.dir = -1; }
        if (s.x - s.width / 2 < MIN_X) { s.x = MIN_X + s.width / 2; this.dir = 1; }
    }

    private drop ()
    {
        if (!this.isPlaying || !this.sliding || !this.slider) return;
        this.sliding = false;
        const s = this.slider;
        const below = this.blocks[this.blocks.length - 1];
        const diff = s.x - below.x;
        const overlap = below.w - Math.abs(diff);

        if (overlap <= 0)
        {
            this.tweens.add({ targets: s, y: s.y + 900, angle: this.dir * 40, alpha: 0, duration: 700, onComplete: () => s.destroy() });
            this.slider = undefined;
            this.streak = 0;
            sfx.bad();
            vibrate(180);
            this.lives--;
            this.setRightPill(GT.lives(this.lives, this.settings.lives));
            if (this.lives <= 0) { this.lose(GT.outOfLives); return; }
            this.time.delayedCall(500, () => { if (this.isPlaying) this.spawnSlider(); });
            return;
        }

        s.destroy();
        this.slider = undefined;
        let x: number, w: number;
        if (Math.abs(diff) <= this.settings.perfectPx)
        {
            this.streak++;
            x = below.x;
            // Every third perfect drop in a row grows the block back a little
            w = this.streak % 3 === 0 ? Math.min(this.settings.startWidth, below.w + 40) : below.w;
            sfx.good();
            vibrate(20);
            floatText(this, GAME_WIDTH / 2, this.yFor(this.blocks.length) + this.tower.y - 80, this.streak > 1 ? `${GT.perfect} x${this.streak}` : GT.perfect, COLORS.accent);
            burst(this, x, this.yFor(this.blocks.length) + this.tower.y, COLORS.accent, 10);
        }
        else
        {
            this.streak = 0;
            w = overlap;
            x = below.x + diff / 2;
            // The overhanging piece falls away
            const cutW = Math.abs(diff);
            const cutX = diff > 0 ? x + w / 2 + cutW / 2 : x - w / 2 - cutW / 2;
            const cut = this.add.rectangle(cutX, this.yFor(this.blocks.length), cutW, H - 4, this.colorFor(this.blocks.length));
            this.tower.add(cut);
            this.tweens.add({ targets: cut, y: cut.y + 800, angle: Math.sign(diff) * 50, alpha: 0, duration: 800, onComplete: () => cut.destroy() });
            sfx.tap();
        }
        this.addBlock(x, w);
        this.floors++;
        this.updateInfo();

        if (this.floors >= this.goal)
        {
            this.stageIndex++;
            if (this.stageIndex >= this.settings.speeds.length) { this.time.delayedCall(300, () => this.win()); return; }
            sfx.coin();
            void this.beginStage();
            return;
        }
        this.spawnSlider();
    }

    private updateInfo ()
    {
        this.info.setText(`🏗 ${GT.score(this.floors, this.goal)}`);
    }
}
