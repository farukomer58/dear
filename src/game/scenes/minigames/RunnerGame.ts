import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, emojiTexture, floatText, makeTexture, pick, randInt } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface RunnerStage
{
    /** Distance to run in metres. */
    meters: number;
    /** Run speed in px/s (50 px = 1 m). */
    speed: number;
    /** Distance between obstacles in px [min, max]. */
    gap: [number, number];
    /** Which obstacles may appear: 'low' (jump), 'tall' (double jump), 'bird' (stay down!). */
    kinds: ('low' | 'tall' | 'bird')[];
}

export interface RunnerSettings
{
    stages: RunnerStage[];
    lives: number;
}

interface Obstacle { sprite: GameObjects.Image; w: number; h: number; kind: string; flying: boolean }

const GROUND = 1500;
const RUNNER_X = 240;
const GRAVITY = 4400;
const JUMP = -1650;
const DOUBLE_JUMP = -1350;
const PX_PER_M = 50;

/** Endless-runner style race: tap to jump (tap again in the air for a double jump). */
export class RunnerGame extends BaseMinigame<RunnerSettings>
{
    private runner: GameObjects.Image;
    private vy: number;
    private jumps: number;
    private obstacles: Obstacle[];
    private coins: GameObjects.Image[];
    private stageIndex: number;
    private distance: number;
    private nextSpawn: number;
    private lives: number;
    private running: boolean;
    private invulnerableUntil: number;
    private info: GameObjects.Text;
    private hills: GameObjects.Triangle[];
    private stripes: GameObjects.Rectangle[];
    private coinCount: number;

    constructor ()
    {
        super('RunnerGame');
    }

    protected setupGame ()
    {
        this.obstacles = [];
        this.coins = [];
        this.stageIndex = 0;
        this.lives = this.settings.lives;
        this.running = false;
        this.invulnerableUntil = 0;
        this.vy = 0;
        this.jumps = 0;
        this.coinCount = 0;

        this.add.rectangle(GAME_WIDTH / 2, 900, GAME_WIDTH, 1200, 0xffe3b8);
        this.hills = Array.from({ length: 4 }, (_, i) =>
            this.add.triangle(i * 380, GROUND, 0, 0, 220, -320 - (i % 2) * 120, 440, 0, i % 2 ? 0xd9b98a : 0xc9a36e).setOrigin(0, 1));
        this.add.rectangle(GAME_WIDTH / 2, GROUND + 200, GAME_WIDTH, 400, 0x8c6a4a);
        this.add.rectangle(GAME_WIDTH / 2, GROUND + 10, GAME_WIDTH, 20, 0x5f8f3e);
        this.stripes = Array.from({ length: 8 }, (_, i) => this.add.rectangle(i * 160, GROUND + 80, 60, 14, 0x6e5238));

        makeTexture(this, 'arc-crate', 110, 110, ctx =>
        {
            ctx.fillStyle = '#b77b3f'; ctx.fillRect(0, 0, 110, 110);
            ctx.strokeStyle = '#7a4f24'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 100, 100);
            ctx.beginPath(); ctx.moveTo(5, 5); ctx.lineTo(105, 105); ctx.moveTo(105, 5); ctx.lineTo(5, 105); ctx.stroke();
        });
        this.runner = this.add.image(RUNNER_X, GROUND, emojiTexture(this, '🏃', 130)).setOrigin(0.5, 0.92).setFlipX(true).setDepth(10);
        this.info = this.add.text(GAME_WIDTH / 2, 380, '', chalkStyle(56, { color: COLORS.ink })).setOrigin(0.5).setDepth(12);
        this.add.text(GAME_WIDTH / 2, 1780, GT.runnerHelp, chalkStyle(44, { color: COLORS.chalk })).setOrigin(0.5);

        this.input.on('pointerdown', () => this.jump());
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
        this.nextSpawn = 600;
        this.updateInfo();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (this.isPlaying) this.running = true;
    }

    private jump ()
    {
        if (!this.isPlaying || !this.running) return;
        if (this.jumps >= 2) return;
        this.vy = this.jumps === 0 ? JUMP : DOUBLE_JUMP;
        this.jumps++;
        sfx.flip();
    }

    private updateInfo ()
    {
        const m = Math.floor(this.distance / PX_PER_M);
        this.info.setText(`🏁 ${m} / ${this.stage.meters} m   🪙 ${this.coinCount}`);
    }

    private spawn ()
    {
        const kind = pick(this.stage.kinds);
        const x = GAME_WIDTH + 120;
        let obstacle: Obstacle;
        if (kind === 'bird')
        {
            const sprite = this.add.image(x, GROUND - 260, emojiTexture(this, '🦅', 100)).setDepth(9);
            obstacle = { sprite, w: 90, h: 70, kind, flying: true };
        }
        else
        {
            const tall = kind === 'tall';
            const sprite = this.add.image(x, GROUND, 'arc-crate').setOrigin(0.5, 1).setDepth(9);
            if (tall) sprite.setDisplaySize(110, 230);
            obstacle = { sprite, w: 100, h: tall ? 225 : 105, kind, flying: false };
        }
        this.obstacles.push(obstacle);
        // A coin above some obstacles rewards a well-timed jump
        if (kind !== 'bird' && Math.random() < 0.5)
        {
            this.coins.push(this.add.image(x, GROUND - obstacle.h - 140, emojiTexture(this, '🪙', 70)).setDepth(9));
        }
    }

    update (time: number, delta: number)
    {
        if (!this.isPlaying || !this.running) return;
        const dt = Math.min(0.05, delta / 1000);
        const speed = this.stage.speed;
        const dx = speed * dt;

        this.distance += dx;
        this.nextSpawn -= dx;
        if (this.nextSpawn <= 0)
        {
            this.spawn();
            this.nextSpawn = randInt(...this.stage.gap);
        }

        for (const h of this.hills) { h.x -= dx * 0.2; if (h.x < -450) h.x += 4 * 380; }
        for (const s of this.stripes) { s.x -= dx; if (s.x < -60) s.x += 8 * 160; }

        // Jump physics
        this.vy += GRAVITY * dt;
        this.runner.y = Math.min(GROUND, this.runner.y + this.vy * dt);
        if (this.runner.y >= GROUND) { this.vy = 0; this.jumps = 0; }
        this.runner.setAngle(this.runner.y < GROUND ? -10 : Math.sin(time / 60) * 4);
        this.runner.setAlpha(time < this.invulnerableUntil ? (Math.floor(time / 90) % 2 ? 0.3 : 1) : 1);

        const top = this.runner.y - 115, bottom = this.runner.y - 10;
        for (const o of [...this.obstacles])
        {
            o.sprite.x -= dx * (o.flying ? 1.25 : 1);
            const oTop = o.flying ? o.sprite.y - o.h / 2 : GROUND - o.h;
            const oBottom = o.flying ? o.sprite.y + o.h / 2 : GROUND;
            if (time >= this.invulnerableUntil && Math.abs(o.sprite.x - RUNNER_X) < (o.w / 2 + 35) && bottom > oTop && top < oBottom)
            {
                this.hit(time);
            }
            if (o.sprite.x < -150) { o.sprite.destroy(); this.obstacles.splice(this.obstacles.indexOf(o), 1); }
        }
        for (const c of [...this.coins])
        {
            c.x -= dx;
            if (Math.abs(c.x - RUNNER_X) < 70 && Math.abs(c.y - (this.runner.y - 65)) < 90)
            {
                this.coinCount++;
                sfx.coin();
                burst(this, c.x, c.y, COLORS.accent, 6);
                c.destroy();
                this.coins.splice(this.coins.indexOf(c), 1);
            }
            else if (c.x < -100) { c.destroy(); this.coins.splice(this.coins.indexOf(c), 1); }
        }

        this.updateInfo();
        if (this.distance / PX_PER_M >= this.stage.meters) this.onStageDone();
    }

    private hit (time: number)
    {
        this.invulnerableUntil = time + 1500;
        sfx.bad();
        vibrate(180);
        this.cameras.main.shake(180, 0.01);
        floatText(this, RUNNER_X, this.runner.y - 200, '💥', COLORS.danger, 80);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0) this.lose(GT.outOfLives);
    }

    private onStageDone ()
    {
        this.running = false;
        for (const o of this.obstacles) o.sprite.destroy();
        for (const c of this.coins) c.destroy();
        this.obstacles = [];
        this.coins = [];
        this.runner.y = GROUND;
        this.vy = 0;
        this.jumps = 0;
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length)
        {
            this.resultNote = GT.runnerCoins(this.coinCount);
            this.win();
            return;
        }
        sfx.coin();
        void this.beginStage();
    }
}
