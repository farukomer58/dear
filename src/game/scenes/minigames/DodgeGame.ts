import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { GAME_HEIGHT, GAME_WIDTH } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, emojiTexture, floatText, makeTexture, randInt } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface DodgeStage
{
    /** Seconds to survive. */
    seconds: number;
    /** Pause between meteors in ms. */
    everyMs: number;
    /** Fall speed in px/s [min, max]. */
    speed: [number, number];
    /** Chance a meteor falls at an angle. */
    diagonalChance: number;
}

export interface DodgeSettings
{
    stages: DodgeStage[];
    lives: number;
    /** Chance per second of a shield pick-up (absorbs one hit). */
    shieldRate: number;
}

interface Rock { sprite: GameObjects.Image; vx: number; vy: number; r: number; spin: number }

const TOP = 300;
const MIN_Y = 700;
const MAX_Y = GAME_HEIGHT - 110;

/** Survive the meteor shower: drag anywhere to move (the astronaut follows your finger's motion). */
export class DodgeGame extends BaseMinigame<DodgeSettings>
{
    private player: GameObjects.Image;
    private shieldRing: GameObjects.Arc;
    private rocks: Rock[];
    private shields: GameObjects.Image[];
    private stageIndex: number;
    private lives: number;
    private shielded: boolean;
    private invulnerableUntil: number;
    private spawnAcc: number;
    private active: boolean;
    private last?: { x: number; y: number };

    constructor ()
    {
        super('DodgeGame');
    }

    protected setupGame ()
    {
        this.rocks = [];
        this.shields = [];
        this.stageIndex = 0;
        this.lives = this.settings.lives;
        this.shielded = false;
        this.invulnerableUntil = 0;
        this.spawnAcc = 0;
        this.active = false;

        this.add.rectangle(GAME_WIDTH / 2, (TOP + GAME_HEIGHT) / 2, GAME_WIDTH, GAME_HEIGHT - TOP, 0x120b2e, 0.85);
        for (let i = 0; i < 40; i++) this.add.circle(Math.random() * GAME_WIDTH, TOP + Math.random() * (GAME_HEIGHT - TOP), 1 + Math.random() * 3, 0xffffff, 0.5);

        makeTexture(this, 'arc-rock', 120, 120, ctx =>
        {
            ctx.fillStyle = '#ff9f43';
            ctx.beginPath(); ctx.arc(60, 60, 58, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#8a6a55';
            ctx.beginPath();
            for (let i = 0; i < 9; i++)
            {
                const a = i / 9 * Math.PI * 2, r = 42 + (i % 3) * 6;
                ctx.lineTo(60 + Math.cos(a) * r, 60 + Math.sin(a) * r);
            }
            ctx.fill();
            ctx.fillStyle = '#6b4f3e';
            ctx.beginPath(); ctx.arc(45, 50, 10, 0, Math.PI * 2); ctx.arc(72, 72, 8, 0, Math.PI * 2); ctx.fill();
        });
        this.player = this.add.image(GAME_WIDTH / 2, 1500, emojiTexture(this, '🧑‍🚀', 110)).setDepth(10);
        this.shieldRing = this.add.circle(0, 0, 85).setStrokeStyle(8, 0x4fd1d9, 0.9).setDepth(11).setVisible(false);

        // Relative drag: the astronaut moves as much as the finger, so the thumb never covers it
        this.input.on('pointerdown', (p: Input.Pointer) => { this.last = { x: p.x, y: p.y }; });
        this.input.on('pointermove', (p: Input.Pointer) =>
        {
            if (!p.isDown || !this.last || !this.isPlaying) return;
            this.player.x = Math.min(GAME_WIDTH - 60, Math.max(60, this.player.x + (p.x - this.last.x) * 1.3));
            this.player.y = Math.min(MAX_Y, Math.max(MIN_Y, this.player.y + (p.y - this.last.y) * 1.3));
            this.last = { x: p.x, y: p.y };
        });
        this.input.on('pointerup', () => { this.last = undefined; });

        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.setLeftPill(`⏱ ${this.settings.stages[0].seconds}`);
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private async beginStage ()
    {
        this.active = false;
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (!this.isPlaying) return;
        this.active = true;
        this.startTimer(this.stage.seconds);
    }

    /** Surviving until the timer ends clears the stage. */
    protected onTimeUp ()
    {
        this.active = false;
        for (const r of this.rocks) this.tweens.add({ targets: r.sprite, alpha: 0, duration: 300, onComplete: () => r.sprite.destroy() });
        this.rocks = [];
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length)
        {
            this.win();
            return;
        }
        sfx.coin();
        void this.beginStage();
    }

    update (time: number, delta: number)
    {
        if (!this.isPlaying) return;
        const dt = delta / 1000;
        this.shieldRing.setPosition(this.player.x, this.player.y).setVisible(this.shielded);
        this.player.setAlpha(time < this.invulnerableUntil ? (Math.floor(time / 90) % 2 ? 0.3 : 1) : 1);
        if (!this.active) return;

        this.spawnAcc += delta;
        if (this.spawnAcc >= this.stage.everyMs)
        {
            this.spawnAcc = 0;
            this.spawnRock();
        }
        if (Math.random() < this.settings.shieldRate * dt && !this.shielded && this.shields.length === 0)
        {
            this.shields.push(this.add.image(randInt(120, GAME_WIDTH - 120), TOP + 40, emojiTexture(this, '🛡️', 80)).setDepth(8));
        }

        for (let i = this.rocks.length - 1; i >= 0; i--)
        {
            const r = this.rocks[i];
            r.sprite.x += r.vx * dt;
            r.sprite.y += r.vy * dt;
            r.sprite.angle += r.spin * dt;
            if (r.sprite.y > GAME_HEIGHT + 100 || r.sprite.x < -100 || r.sprite.x > GAME_WIDTH + 100)
            {
                r.sprite.destroy();
                this.rocks.splice(i, 1);
                continue;
            }
            if (time >= this.invulnerableUntil && Math.hypot(r.sprite.x - this.player.x, r.sprite.y - this.player.y) < r.r + 38)
            {
                this.onHit(time, r);
                r.sprite.destroy();
                this.rocks.splice(i, 1);
            }
        }

        for (const s of [...this.shields])
        {
            s.y += 260 * dt;
            if (Math.hypot(s.x - this.player.x, s.y - this.player.y) < 90)
            {
                this.shielded = true;
                sfx.secret();
                floatText(this, s.x, s.y, GT.dodgeShield, '#4fd1d9');
                s.destroy();
                this.shields.splice(this.shields.indexOf(s), 1);
            }
            else if (s.y > GAME_HEIGHT + 60) { s.destroy(); this.shields.splice(this.shields.indexOf(s), 1); }
        }
    }

    private spawnRock ()
    {
        const size = randInt(70, 150);
        const x = randInt(40, GAME_WIDTH - 40);
        const speed = randInt(...this.stage.speed) * (1.2 - size / 300);
        const diagonal = Math.random() < this.stage.diagonalChance;
        // Diagonal meteors aim roughly at the player
        const vx = diagonal ? Math.max(-500, Math.min(500, (this.player.x - x) * 0.6)) : 0;
        const sprite = this.add.image(x, TOP - 60, 'arc-rock').setDisplaySize(size, size).setDepth(6);
        this.rocks.push({ sprite, vx, vy: speed, r: size * 0.4, spin: randInt(-180, 180) });
    }

    private onHit (time: number, rock: Rock)
    {
        burst(this, rock.sprite.x, rock.sprite.y, '#ff9f43', 10);
        this.invulnerableUntil = time + 1200;
        if (this.shielded)
        {
            this.shielded = false;
            sfx.flip();
            return;
        }
        sfx.boom();
        vibrate(200);
        this.cameras.main.shake(200, 0.012);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0) this.lose(GT.outOfLives);
    }
}
