import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, emojiTexture, floatText, makeTexture, pick } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface ShooterWave
{
    rows: number;
    cols: number;
    /** Hits each enemy takes. */
    hp: number;
    /** Chance per second that an enemy fires. */
    fireRate: number;
    /** Chance per second that an enemy dives at the ship. */
    diveRate: number;
}

export interface ShooterSettings
{
    waves: ShooterWave[];
    bossHp: number;
    lives: number;
    /** Chance that a destroyed enemy drops a double-shot power-up. */
    powerUpChance: number;
}

interface Enemy
{
    sprite: GameObjects.Image;
    hp: number;
    homeX: number;
    homeY: number;
    diving: boolean;
    vx: number;
    vy: number;
    boss: boolean;
}

interface Shot { obj: GameObjects.Rectangle | GameObjects.Arc; vx: number; vy: number }

const SHIP_Y = 1640;
const ENEMY_EMOJI = ['👾', '👽', '🐙', '🦑'];

/** Vertical shooter: drag to fly, the ship fires on its own. Clear the waves, then beat the boss. */
export class ShooterGame extends BaseMinigame<ShooterSettings>
{
    private ship: GameObjects.Image;
    private enemies: Enemy[];
    private bullets: Shot[];
    private enemyShots: Shot[];
    private stars: { obj: GameObjects.Arc; speed: number }[];
    private powerUps: GameObjects.Image[];
    private waveIndex: number;
    private lives: number;
    private invulnerableUntil: number;
    private doubleUntil: number;
    private fireAcc: number;
    private swayT: number;
    private targetX: number;
    private targetY: number;
    private bossBar?: GameObjects.Rectangle;
    private betweenWaves: boolean;

    constructor ()
    {
        super('ShooterGame');
    }

    protected setupGame ()
    {
        this.enemies = [];
        this.bullets = [];
        this.enemyShots = [];
        this.powerUps = [];
        this.waveIndex = 0;
        this.lives = this.settings.lives;
        this.invulnerableUntil = 0;
        this.doubleUntil = 0;
        this.fireAcc = 0;
        this.swayT = 0;
        this.betweenWaves = true;
        this.bossBar = undefined;

        this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 150, GAME_WIDTH, GAME_HEIGHT - 300, 0x0b1026, 0.85);
        this.stars = Array.from({ length: 50 }, () =>
        {
            const obj = this.add.circle(Math.random() * GAME_WIDTH, 300 + Math.random() * (GAME_HEIGHT - 300), 2 + Math.random() * 3, 0xffffff, 0.3 + Math.random() * 0.6);
            return { obj, speed: 60 + Math.random() * 200 };
        });

        makeTexture(this, 'arc-ship', 140, 150, ctx =>
        {
            ctx.fillStyle = '#ff9f43';
            ctx.beginPath(); ctx.moveTo(55, 120); ctx.lineTo(70, 150); ctx.lineTo(85, 120); ctx.fill();
            ctx.fillStyle = '#d9e6ff';
            ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(100, 70); ctx.lineTo(100, 125); ctx.lineTo(40, 125); ctx.lineTo(40, 70); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#3d8bfd';
            ctx.beginPath(); ctx.moveTo(40, 70); ctx.lineTo(0, 120); ctx.lineTo(40, 115); ctx.fill();
            ctx.beginPath(); ctx.moveTo(100, 70); ctx.lineTo(140, 120); ctx.lineTo(100, 115); ctx.fill();
            ctx.fillStyle = '#4fd1d9';
            ctx.beginPath(); ctx.ellipse(70, 60, 13, 22, 0, 0, Math.PI * 2); ctx.fill();
        });
        this.ship = this.add.image(GAME_WIDTH / 2, SHIP_Y, 'arc-ship').setDepth(10);
        this.targetX = this.ship.x;
        this.targetY = this.ship.y;

        // The ship flies above the finger so it is never hidden under the thumb
        const follow = (p: Input.Pointer) =>
        {
            if (!p.isDown) return;
            this.targetX = Math.min(GAME_WIDTH - 70, Math.max(70, p.x));
            this.targetY = Math.min(GAME_HEIGHT - 120, Math.max(1100, p.y - 170));
        };
        this.input.on('pointerdown', follow);
        this.input.on('pointermove', follow);

        this.setLeftPill(GT.wave(1, this.settings.waves.length + 1));
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
    }

    protected startGame ()
    {
        void this.startWave();
    }

    private async startWave ()
    {
        this.betweenWaves = true;
        const total = this.settings.waves.length + 1;
        this.setLeftPill(GT.wave(this.waveIndex + 1, total));
        await this.banner(this.waveIndex < this.settings.waves.length ? GT.wave(this.waveIndex + 1, total) : GT.shooterBoss);
        if (!this.isPlaying) return;

        const wave = this.settings.waves[this.waveIndex];
        if (wave)
        {
            const spacing = Math.min(150, 900 / wave.cols);
            for (let r = 0; r < wave.rows; r++)
            {
                for (let c = 0; c < wave.cols; c++)
                {
                    const x = GAME_WIDTH / 2 + (c - (wave.cols - 1) / 2) * spacing;
                    const y = 420 + r * 130;
                    this.spawnEnemy(x, y, wave.hp, ENEMY_EMOJI[r % ENEMY_EMOJI.length], false);
                }
            }
        }
        else
        {
            const boss = this.spawnEnemy(GAME_WIDTH / 2, 560, this.settings.bossHp, '🛸', true);
            boss.sprite.setScale(2.2);
            this.add.rectangle(GAME_WIDTH / 2, 340, 700, 30, 0x000000, 0.5).setDepth(12);
            this.bossBar = this.add.rectangle(GAME_WIDTH / 2 - 350, 340, 700, 30, toNum(COLORS.danger)).setOrigin(0, 0.5).setDepth(13);
        }
        this.betweenWaves = false;
    }

    private spawnEnemy (x: number, y: number, hp: number, emoji: string, boss: boolean)
    {
        const sprite = this.add.image(x, y - 600, emojiTexture(this, emoji, 96)).setDepth(8);
        this.tweens.add({ targets: sprite, y, duration: 700, ease: 'Cubic.Out' });
        const enemy: Enemy = { sprite, hp, homeX: x, homeY: y, diving: false, vx: 0, vy: 0, boss };
        this.enemies.push(enemy);
        return enemy;
    }

    update (time: number, delta: number)
    {
        const dt = delta / 1000;
        for (const s of this.stars)
        {
            s.obj.y += s.speed * dt;
            if (s.obj.y > GAME_HEIGHT) s.obj.y = 300;
        }
        if (!this.isPlaying) return;

        // Ship eases towards the finger
        this.ship.x += (this.targetX - this.ship.x) * Math.min(1, dt * 14);
        this.ship.y += (this.targetY - this.ship.y) * Math.min(1, dt * 14);
        this.ship.setAlpha(time < this.invulnerableUntil ? (Math.floor(time / 90) % 2 ? 0.3 : 1) : 1);

        this.fireAcc += delta;
        if (this.fireAcc > 190 && !this.betweenWaves)
        {
            this.fireAcc = 0;
            if (time < this.doubleUntil)
            {
                this.fire(this.ship.x - 30, -60);
                this.fire(this.ship.x + 30, 60);
            }
            else this.fire(this.ship.x, 0);
        }

        this.updateEnemies(dt);
        this.moveShots(this.bullets, dt);
        this.moveShots(this.enemyShots, dt);
        this.checkHits(time);

        for (const p of [...this.powerUps])
        {
            p.y += 300 * dt;
            if (Math.hypot(p.x - this.ship.x, p.y - this.ship.y) < 90)
            {
                this.doubleUntil = time + 8000;
                sfx.secret();
                floatText(this, p.x, p.y, GT.shooterDouble, COLORS.accent);
                p.destroy();
                this.powerUps.splice(this.powerUps.indexOf(p), 1);
            }
            else if (p.y > GAME_HEIGHT + 50)
            {
                p.destroy();
                this.powerUps.splice(this.powerUps.indexOf(p), 1);
            }
        }

        if (!this.betweenWaves && this.enemies.length === 0) this.onWaveCleared();
    }

    private fire (x: number, vx: number)
    {
        const obj = this.add.rectangle(x, this.ship.y - 80, 12, 44, toNum(COLORS.accent)).setDepth(9);
        this.bullets.push({ obj, vx, vy: -1500 });
        if (Math.random() < 0.3) sfx.flip();
    }

    private updateEnemies (dt: number)
    {
        this.swayT += dt;
        const wave = this.settings.waves[this.waveIndex];
        const sway = Math.sin(this.swayT * 1.2) * 120;
        for (const e of this.enemies)
        {
            if (this.tweens.isTweening(e.sprite)) continue;
            if (e.boss)
            {
                e.sprite.x = GAME_WIDTH / 2 + Math.sin(this.swayT * 0.9) * 330;
                e.sprite.y = 560 + Math.sin(this.swayT * 1.7) * 60;
                if (Math.random() < dt * 1.6) this.bossVolley(e);
                continue;
            }
            if (e.diving)
            {
                e.sprite.x += e.vx * dt;
                e.sprite.y += e.vy * dt;
                e.sprite.angle += 200 * dt;
                if (e.sprite.y > GAME_HEIGHT + 80)
                {
                    // Comes back in from the top to its place
                    e.diving = false;
                    e.sprite.setAngle(0).setPosition(e.homeX + sway, -80);
                    this.tweens.add({ targets: e.sprite, y: e.homeY, duration: 800 });
                }
                continue;
            }
            e.sprite.x = e.homeX + sway;
            if (wave && Math.random() < wave.fireRate * dt / Math.max(4, this.enemies.length / 3)) this.enemyFire(e.sprite.x, e.sprite.y, 520);
            if (wave && Math.random() < wave.diveRate * dt / Math.max(4, this.enemies.length / 2))
            {
                e.diving = true;
                const dx = this.ship.x - e.sprite.x, dy = SHIP_Y - e.sprite.y;
                const len = Math.hypot(dx, dy);
                e.vx = dx / len * 620;
                e.vy = dy / len * 620;
            }
        }
    }

    private bossVolley (boss: Enemy)
    {
        const base = Math.atan2(this.ship.y - boss.sprite.y, this.ship.x - boss.sprite.x);
        for (const offset of [-0.35, 0, 0.35]) this.enemyFire(boss.sprite.x, boss.sprite.y + 80, 560, base + offset);
    }

    private enemyFire (x: number, y: number, speed: number, angle?: number)
    {
        const a = angle ?? Math.atan2(this.ship.y - y, this.ship.x - x);
        const obj = this.add.circle(x, y, 14, 0xff5d5d).setStrokeStyle(4, 0xffd0d0).setDepth(9);
        this.enemyShots.push({ obj, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
    }

    private moveShots (shots: Shot[], dt: number)
    {
        for (let i = shots.length - 1; i >= 0; i--)
        {
            const s = shots[i];
            s.obj.x += s.vx * dt;
            s.obj.y += s.vy * dt;
            if (s.obj.y < 250 || s.obj.y > GAME_HEIGHT + 40 || s.obj.x < -40 || s.obj.x > GAME_WIDTH + 40)
            {
                s.obj.destroy();
                shots.splice(i, 1);
            }
        }
    }

    private checkHits (time: number)
    {
        for (let i = this.bullets.length - 1; i >= 0; i--)
        {
            const b = this.bullets[i];
            const enemy = this.enemies.find(e => Math.abs(e.sprite.x - b.obj.x) < (e.boss ? 120 : 55) && Math.abs(e.sprite.y - b.obj.y) < (e.boss ? 90 : 55));
            if (!enemy) continue;
            b.obj.destroy();
            this.bullets.splice(i, 1);
            this.damage(enemy);
        }

        if (time < this.invulnerableUntil) return;
        const hitShot = this.enemyShots.findIndex(s => Math.hypot(s.obj.x - this.ship.x, s.obj.y - this.ship.y) < 50);
        const hitEnemy = this.enemies.find(e => Math.hypot(e.sprite.x - this.ship.x, e.sprite.y - this.ship.y) < (e.boss ? 150 : 80));
        if (hitShot >= 0)
        {
            this.enemyShots[hitShot].obj.destroy();
            this.enemyShots.splice(hitShot, 1);
        }
        if (hitShot >= 0 || hitEnemy) this.onShipHit(time);
    }

    private damage (enemy: Enemy)
    {
        enemy.hp--;
        enemy.sprite.setTint(0xff8080);
        this.time.delayedCall(70, () => enemy.sprite.active && enemy.sprite.clearTint());
        if (enemy.boss && this.bossBar) this.bossBar.width = 700 * Math.max(0, enemy.hp / this.settings.bossHp);
        if (enemy.hp > 0) return;

        sfx.boom();
        vibrate(20);
        burst(this, enemy.sprite.x, enemy.sprite.y, pick([COLORS.accent, '#b388eb', '#4fd1d9']), enemy.boss ? 30 : 10);
        if (!enemy.boss && Math.random() < this.settings.powerUpChance)
        {
            this.powerUps.push(this.add.image(enemy.sprite.x, enemy.sprite.y, emojiTexture(this, '💠', 80)).setDepth(9));
        }
        enemy.sprite.destroy();
        this.enemies.splice(this.enemies.indexOf(enemy), 1);
    }

    private onShipHit (time: number)
    {
        this.invulnerableUntil = time + 1800;
        sfx.bad();
        vibrate(200);
        this.cameras.main.shake(200, 0.012);
        burst(this, this.ship.x, this.ship.y, COLORS.danger, 14);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0) this.lose(GT.outOfLives);
    }

    private onWaveCleared ()
    {
        this.betweenWaves = true;
        this.waveIndex++;
        for (const s of this.enemyShots) s.obj.destroy();
        this.enemyShots = [];
        if (this.waveIndex > this.settings.waves.length)
        {
            this.time.delayedCall(600, () => this.win());
            return;
        }
        sfx.coin();
        this.time.delayedCall(500, () => { if (this.isPlaying) void this.startWave(); });
    }
}
