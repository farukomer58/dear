import { GameObjects, Input, Math as PMath } from 'phaser';
import { STORY } from '../../config/story';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, textStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { addAsset, burst, floatText } from '../../ui/widgets';
import { BaseMinigame, PLAY_AREA } from './BaseMinigame';

export interface TapRushSettings
{
    /** Stars to slice to win. */
    goal: number;
    /** Seconds available. */
    timeLimit: number;
    /** Bombs you may hit before losing. */
    lives: number;
    /** Chance (0-1) that a thrown object is a bomb. It rises a little as you score. */
    bombChance: number;
    /** Pause between two throws in ms [min, max]; it shortens a little as you score. */
    throwEveryMs: [number, number];
    /** Most objects thrown at once. */
    maxPerThrow: number;
    /** Stars sliced in a single swipe needed for a combo, which counts one extra star. */
    comboSize: number;
}

interface Flying
{
    sprite: GameObjects.Image;
    vx: number;
    vy: number;
    spin: number;
    bomb: boolean;
    /** Hit radius: generous for stars, tight for bombs, so near misses feel fair. */
    radius: number;
}

const GRAVITY = 2300;
const SPAWN_Y = GAME_HEIGHT + 120;
/** How long (ms) the blade trail stays visible. */
const TRAIL_MS = 140;

/** Stars and bombs are tossed up from below: tap or swipe through the stars, never the bombs. */
export class TapRushGame extends BaseMinigame<TapRushSettings>
{
    private flying: Flying[];
    private score: number;
    private lives: number;
    private bar: GameObjects.Rectangle;
    private hearts: GameObjects.Text;
    private trail: GameObjects.Graphics;
    private trailPoints: { x: number; y: number; t: number }[];
    private last?: { x: number; y: number };
    private swipeStars: number;

    constructor ()
    {
        super('TapRushGame');
    }

    protected setupGame ()
    {
        this.flying = [];
        this.score = 0;
        this.lives = this.settings.lives;
        this.trailPoints = [];
        this.last = undefined;
        this.swipeStars = 0;

        // Progress bar at the bottom
        const barW = GAME_WIDTH - 200;
        const barY = PLAY_AREA.bottom + 40;
        this.add.rectangle(GAME_WIDTH / 2, barY, barW, 40, 0x000000, 0.3).setStrokeStyle(4, toNum(COLORS.chalkDim)).setDepth(8);
        this.bar = this.add.rectangle(GAME_WIDTH / 2 - barW / 2, barY, 0, 40, toNum(COLORS.accent)).setOrigin(0, 0.5).setDepth(8);

        this.hearts = this.add.text(GAME_WIDTH / 2, 230, '', textStyle(50, { color: COLORS.danger, fontStyle: '700' }))
            .setOrigin(0.5).setDepth(10);
        this.trail = this.add.graphics().setDepth(20);

        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            this.last = { x: p.x, y: p.y };
            this.swipeStars = 0;
            this.trailPoints.push({ x: p.x, y: p.y, t: this.time.now });
            this.sliceAlong(p.x, p.y, p.x, p.y);
        });
        this.input.on('pointermove', (p: Input.Pointer) =>
        {
            if (!p.isDown || !this.last) return;
            this.sliceAlong(this.last.x, this.last.y, p.x, p.y);
            this.last = { x: p.x, y: p.y };
            this.trailPoints.push({ x: p.x, y: p.y, t: this.time.now });
        });
        this.input.on('pointerup', () => { this.last = undefined; });

        this.updateHud();
    }

    protected startGame ()
    {
        this.startTimer(this.settings.timeLimit);
        this.scheduleThrow(300);
    }

    private updateHud ()
    {
        this.hearts.setText('❤'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, this.settings.lives - this.lives)));
        this.setRightPill(`⭐ ${this.score} / ${this.settings.goal}`);
        this.bar.width = (GAME_WIDTH - 200) * Math.min(1, this.score / this.settings.goal);
    }

    // -----------------------------------------------------------------------
    // Throwing
    // -----------------------------------------------------------------------

    private get pace () { return Math.min(1, this.score / this.settings.goal); }

    private scheduleThrow (delay: number)
    {
        this.time.delayedCall(delay, () =>
        {
            if (!this.isPlaying) return;
            this.throwWave();
            const [min, max] = this.settings.throwEveryMs;
            this.scheduleThrow(PMath.Between(min, max) * (1 - this.pace * 0.3));
        });
    }

    private throwWave ()
    {
        const count = PMath.Between(1, this.settings.maxPerThrow);
        const bombChance = this.settings.bombChance + this.pace * 0.12;
        for (let i = 0; i < count; i++)
        {
            // The first object of a wave is always a star, so there is always something to slice
            this.throwOne(i > 0 && Math.random() < bombChance, i * 120);
        }
    }

    private throwOne (bomb: boolean, delay: number)
    {
        const x = PMath.Between(PLAY_AREA.left + 60, PLAY_AREA.right - 60);
        const peakY = PMath.Between(PLAY_AREA.top + 120, 950);
        const vy = -Math.sqrt(2 * GRAVITY * (SPAWN_Y - peakY));
        // Drift sideways, towards the middle, landing somewhere else on the screen
        const targetX = PMath.Between(PLAY_AREA.left + 100, PLAY_AREA.right - 100);
        const vx = (targetX - x) / ((-vy / GRAVITY) * 2);

        const sprite = addAsset(this, x, SPAWN_Y, bomb ? 'bomb' : 'coin').setDepth(bomb ? 6 : 5).setVisible(false);
        const size = sprite.displayWidth;
        const f: Flying = { sprite, vx, vy, spin: PMath.Between(-240, 240), bomb, radius: size * (bomb ? 0.36 : 0.55) };
        if (bomb)
        {
            const base = sprite.scaleX;
            this.tweens.add({ targets: sprite, scale: base * 1.08, duration: 180, yoyo: true, repeat: -1 });
        }
        this.time.delayedCall(delay, () =>
        {
            if (!sprite.active) return;
            sprite.setVisible(true);
            this.flying.push(f);
        });
    }

    update (time: number, delta: number)
    {
        const dt = delta / 1000;

        for (const f of [...this.flying])
        {
            f.vy += GRAVITY * dt;
            f.sprite.x += f.vx * dt;
            f.sprite.y += f.vy * dt;
            f.sprite.angle += f.spin * dt;
            if (f.vy > 0 && f.sprite.y > SPAWN_Y + 80) this.remove(f);
        }

        // Blade trail: a tapering line through the last few finger positions
        this.trailPoints = this.trailPoints.filter(p => time - p.t < TRAIL_MS);
        this.trail.clear();
        for (let i = 1; i < this.trailPoints.length; i++)
        {
            const a = this.trailPoints[i - 1], b = this.trailPoints[i];
            const life = 1 - (time - b.t) / TRAIL_MS;
            this.trail.lineStyle(4 + 18 * life, 0xffffff, 0.85 * life).lineBetween(a.x, a.y, b.x, b.y);
        }
    }

    // -----------------------------------------------------------------------
    // Slicing
    // -----------------------------------------------------------------------

    /** Hits everything whose centre is within its radius of the swiped segment (a tap is a zero-length segment). */
    private sliceAlong (x1: number, y1: number, x2: number, y2: number)
    {
        if (!this.isPlaying) return;
        for (const f of [...this.flying])
        {
            if (distanceToSegment(f.sprite.x, f.sprite.y, x1, y1, x2, y2) > f.radius) continue;
            if (f.bomb) this.hitBomb(f);
            else this.hitStar(f);
            if (!this.isPlaying) return;
        }
    }

    private hitStar (f: Flying)
    {
        const { x, y } = f.sprite;
        this.splitStar(f.sprite);
        this.remove(f);
        this.score++;
        this.swipeStars++;
        sfx.coin();
        sfx.slice();
        vibrate(10);
        burst(this, x, y, COLORS.accent, 8);

        if (this.swipeStars === this.settings.comboSize)
        {
            this.score++;
            sfx.secret();
            floatText(this, x, y - 90, STORY.ui.tapRushCombo(this.swipeStars), COLORS.success, 60);
        }
        else floatText(this, x, y - 80, '+1', COLORS.accent);

        this.updateHud();
        if (this.score >= this.settings.goal) this.win();
    }

    /** Two halves of the star fly apart and fade, for a satisfying slice. */
    private splitStar (star: GameObjects.Image)
    {
        const w = star.width, h = star.height;
        for (const side of [-1, 1])
        {
            const half = this.add.image(star.x, star.y, star.texture.key)
                .setScale(star.scaleX, star.scaleY).setAngle(star.angle).setDepth(5)
                .setCrop(side < 0 ? 0 : w / 2, 0, w / 2, h);
            this.tweens.add({
                targets: half, x: star.x + side * 120, y: star.y + 160, angle: star.angle + side * 60, alpha: 0,
                duration: 450, ease: 'Cubic.In', onComplete: () => half.destroy()
            });
        }
    }

    private hitBomb (f: Flying)
    {
        const { x, y } = f.sprite;
        this.remove(f);
        this.lives--;
        sfx.boom();
        vibrate([80, 40, 160]);
        this.cameras.main.shake(300, 0.012);
        this.cameras.main.flash(180, 255, 240, 200);
        burst(this, x, y, COLORS.danger, 16);
        burst(this, x, y, COLORS.accent, 10);
        floatText(this, x, y - 80, STORY.ui.tapRushBoom, COLORS.danger, 64);
        this.updateHud();
        if (this.lives <= 0) this.lose(STORY.ui.tapRushLost);
    }

    private remove (f: Flying)
    {
        const i = this.flying.indexOf(f);
        if (i >= 0) this.flying.splice(i, 1);
        this.tweens.killTweensOf(f.sprite);
        f.sprite.destroy();
    }
}

function distanceToSegment (px: number, py: number, x1: number, y1: number, x2: number, y2: number)
{
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? PMath.Clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
