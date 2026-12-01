import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, PALETTE, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, emojiTexture, floatText, makeTexture, onSwipe, pick, randInt, roundRectPath } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface TrafficStage
{
    /** Distance to drive in metres. */
    meters: number;
    /** Your speed in px/s (10 px = 1 m). */
    speed: number;
    /** Pause between other cars in ms [min, max]. */
    everyMs: [number, number];
}

export interface TrafficSettings
{
    stages: TrafficStage[];
    lives: number;
    /** Fuel (0–100) burnt per second; ⛽ refills `fuelRefill`. */
    fuelPerSecond: number;
    fuelRefill: number;
}

interface Car { sprite: GameObjects.Image; lane: number; speed: number; fuel: boolean }

const LANES = 4;
const LANE_W = 220;
const ROAD_LEFT = (GAME_WIDTH - LANES * LANE_W) / 2;
const PLAYER_Y = 1580;
const ROAD_TOP = 300;
const PX_PER_M = 10;
/** Other cars keep their lane's speed, so they never drive into each other. */
const LANE_SPEEDS = [150, 260, 320, 210];

const laneX = (lane: number) => ROAD_LEFT + lane * LANE_W + LANE_W / 2;

/** Top-down highway: tap left/right (or swipe) to change lanes, dodge cars and grab fuel. */
export class TrafficGame extends BaseMinigame<TrafficSettings>
{
    private player: GameObjects.Image;
    private lane: number;
    private cars: Car[];
    private stripes: GameObjects.Rectangle[];
    private stageIndex: number;
    private distance: number;
    private fuel: number;
    private lives: number;
    private driving: boolean;
    private spawnIn: number;
    private invulnerableUntil: number;
    private fuelBar: GameObjects.Rectangle;
    private info: GameObjects.Text;

    constructor ()
    {
        super('TrafficGame');
    }

    protected setupGame ()
    {
        this.cars = [];
        this.lane = 1;
        this.stageIndex = 0;
        this.fuel = 100;
        this.lives = this.settings.lives;
        this.driving = false;
        this.invulnerableUntil = 0;
        this.spawnIn = 0;

        this.add.rectangle(GAME_WIDTH / 2, (ROAD_TOP + GAME_HEIGHT) / 2, GAME_WIDTH, GAME_HEIGHT - ROAD_TOP, 0x5aa04a);
        this.add.rectangle(GAME_WIDTH / 2, (ROAD_TOP + GAME_HEIGHT) / 2, LANES * LANE_W + 30, GAME_HEIGHT - ROAD_TOP, 0x44474f);
        this.add.rectangle(ROAD_LEFT - 8, (ROAD_TOP + GAME_HEIGHT) / 2, 10, GAME_HEIGHT - ROAD_TOP, 0xffffff);
        this.add.rectangle(ROAD_LEFT + LANES * LANE_W + 8, (ROAD_TOP + GAME_HEIGHT) / 2, 10, GAME_HEIGHT - ROAD_TOP, 0xffffff);
        this.stripes = [];
        for (let l = 1; l < LANES; l++)
        {
            for (let i = 0; i < 9; i++) this.stripes.push(this.add.rectangle(ROAD_LEFT + l * LANE_W, ROAD_TOP + i * 200, 12, 90, 0xffffff, 0.8));
        }

        makeTexture(this, 'arc-car', 130, 220, ctx =>
        {
            ctx.fillStyle = '#ffffff';
            roundRectPath(ctx, 10, 6, 110, 208, 30); ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            roundRectPath(ctx, 22, 50, 86, 44, 12); ctx.fill();
            roundRectPath(ctx, 22, 150, 86, 34, 12); ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.15)';
            ctx.fillRect(22, 100, 86, 44);
            ctx.fillStyle = '#ffe08a';
            ctx.fillRect(22, 8, 22, 12); ctx.fillRect(86, 8, 22, 12);
            ctx.fillStyle = '#ff5d5d';
            ctx.fillRect(22, 204, 22, 8); ctx.fillRect(86, 204, 22, 8);
            ctx.fillStyle = '#1b1b1b';
            ctx.fillRect(0, 40, 10, 40); ctx.fillRect(120, 40, 10, 40); ctx.fillRect(0, 150, 10, 40); ctx.fillRect(120, 150, 10, 40);
        });
        this.player = this.add.image(laneX(this.lane), PLAYER_Y, 'arc-car').setTint(toNum(COLORS.primary)).setDepth(10);

        this.add.rectangle(GAME_WIDTH / 2, 380, 600, 34, 0x000000, 0.5).setDepth(11);
        this.fuelBar = this.add.rectangle(GAME_WIDTH / 2 - 300, 380, 600, 34, toNum(COLORS.accent)).setOrigin(0, 0.5).setDepth(12);
        this.add.text(GAME_WIDTH / 2 - 340, 380, '⛽', chalkStyle(48)).setOrigin(0.5).setDepth(12);
        this.info = this.add.text(GAME_WIDTH / 2, 460, '', chalkStyle(52, { color: COLORS.chalk, stroke: COLORS.ink, strokeThickness: 8 })).setOrigin(0.5).setDepth(12);

        onSwipe(this, dir =>
        {
            if (dir === 'left') this.steer(-1);
            if (dir === 'right') this.steer(1);
        }, { minDistance: 40, onTap: x => this.steer(x < GAME_WIDTH / 2 ? -1 : 1) });
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.setLeftPill(GT.stageShort(1, this.settings.stages.length));
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private async beginStage ()
    {
        this.distance = 0;
        this.updateInfo();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (this.isPlaying) this.driving = true;
    }

    private steer (dir: number)
    {
        if (!this.isPlaying || !this.driving) return;
        const lane = Math.max(0, Math.min(LANES - 1, this.lane + dir));
        if (lane === this.lane) return;
        this.lane = lane;
        sfx.flip();
        this.tweens.add({ targets: this.player, x: laneX(lane), duration: 140, ease: 'Sine.Out' });
        this.tweens.add({ targets: this.player, angle: dir * 10, duration: 70, yoyo: true });
    }

    private updateInfo ()
    {
        this.info.setText(`🏁 ${Math.floor(this.distance / PX_PER_M)} / ${this.stage.meters} m`);
    }

    private spawn ()
    {
        // Never block all lanes: pick a lane that has no car near the top
        const free = Array.from({ length: LANES }, (_, i) => i).filter(l => !this.cars.some(c => c.lane === l && c.sprite.y < ROAD_TOP + 420));
        if (!free.length) return;
        const lane = pick(free);
        const fuel = Math.random() < 0.14;
        const sprite = fuel
            ? this.add.image(laneX(lane), ROAD_TOP - 120, emojiTexture(this, '⛽', 90)).setDepth(8)
            : this.add.image(laneX(lane), ROAD_TOP - 120, 'arc-car').setTint(toNum(pick(PALETTE.filter(c => c !== COLORS.primary)))).setDepth(8);
        this.cars.push({ sprite, lane, speed: fuel ? 0 : LANE_SPEEDS[lane], fuel });
    }

    update (time: number, delta: number)
    {
        if (!this.isPlaying || !this.driving) return;
        const dt = delta / 1000;
        const speed = this.stage.speed;
        this.distance += speed * dt;

        for (const s of this.stripes) { s.y += speed * dt; if (s.y > GAME_HEIGHT + 50) s.y -= 9 * 200; }

        this.spawnIn -= delta;
        if (this.spawnIn <= 0)
        {
            this.spawn();
            this.spawnIn = randInt(...this.stage.everyMs);
        }

        this.fuel -= this.settings.fuelPerSecond * dt;
        this.fuelBar.width = 6 * Math.max(0, this.fuel);
        this.fuelBar.setFillStyle(toNum(this.fuel > 25 ? COLORS.accent : COLORS.danger));
        if (this.fuel <= 0) { this.lose(GT.trafficNoFuel); return; }

        this.player.setAlpha(time < this.invulnerableUntil ? (Math.floor(time / 90) % 2 ? 0.3 : 1) : 1);
        for (let i = this.cars.length - 1; i >= 0; i--)
        {
            const c = this.cars[i];
            // Other cars drive forward too, so they come towards you at the speed difference
            c.sprite.y += (speed - c.speed) * dt;
            if (c.sprite.y > GAME_HEIGHT + 150) { c.sprite.destroy(); this.cars.splice(i, 1); continue; }
            if (Math.abs(c.sprite.x - this.player.x) < 100 && Math.abs(c.sprite.y - PLAYER_Y) < (c.fuel ? 120 : 190))
            {
                if (c.fuel)
                {
                    this.fuel = Math.min(100, this.fuel + this.settings.fuelRefill);
                    sfx.coin();
                    floatText(this, c.sprite.x, c.sprite.y - 80, '⛽ +', COLORS.accent);
                    c.sprite.destroy();
                    this.cars.splice(i, 1);
                }
                else if (time >= this.invulnerableUntil) this.crash(time, c);
            }
        }

        this.updateInfo();
        if (this.distance / PX_PER_M >= this.stage.meters) this.onStageDone();
    }

    private crash (time: number, car: Car)
    {
        this.invulnerableUntil = time + 1500;
        sfx.boom();
        vibrate(220);
        this.cameras.main.shake(220, 0.012);
        burst(this, (car.sprite.x + this.player.x) / 2, PLAYER_Y - 90, COLORS.accent, 14);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0) this.lose(GT.outOfLives);
    }

    private onStageDone ()
    {
        this.driving = false;
        for (const c of this.cars) c.sprite.destroy();
        this.cars = [];
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.win(); return; }
        this.fuel = Math.min(100, this.fuel + 30);
        sfx.coin();
        void this.beginStage();
    }
}
