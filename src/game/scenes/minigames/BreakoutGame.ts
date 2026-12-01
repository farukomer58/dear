import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, PALETTE, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface BreakoutSettings
{
    /**
     * One layout per level, 8 characters per row: '.' empty, '1'–'3' = hits needed,
     * '*' = drops a wider-paddle bonus.
     */
    levels: string[][];
    lives: number;
    /** Ball speed in px/s at the start of a level and its maximum. */
    speed: [number, number];
}

interface Brick { rect: GameObjects.Rectangle; hp: number; bonus: boolean }

const COLS = 8;
const BRICK_W = 116;
const BRICK_H = 52;
const GAP = 8;
const LEFT = (GAME_WIDTH - (COLS * BRICK_W + (COLS - 1) * GAP)) / 2;
const BRICK_TOP = 440;
const PADDLE_Y = 1690;
const BALL_R = 18;
const WALL_L = 30;
const WALL_R = GAME_WIDTH - 30;
const CEILING = 300;

/** Bounce the ball with the paddle and break every brick. Three levels. */
export class BreakoutGame extends BaseMinigame<BreakoutSettings>
{
    private paddle: GameObjects.Rectangle;
    private ball: GameObjects.Arc;
    private bricks: Brick[];
    private vx: number;
    private vy: number;
    private speed: number;
    private launched: boolean;
    private levelIndex: number;
    private lives: number;
    private paddleW: number;
    private wideUntil: number;
    private drops: GameObjects.Text[];
    private info: GameObjects.Text;
    private ready: boolean;

    constructor ()
    {
        super('BreakoutGame');
    }

    protected setupGame ()
    {
        this.bricks = [];
        this.drops = [];
        this.levelIndex = 0;
        this.lives = this.settings.lives;
        this.launched = false;
        this.ready = false;
        this.paddleW = 230;
        this.wideUntil = 0;

        const frame = this.add.graphics();
        frame.lineStyle(8, toNum(COLORS.chalkDim), 0.6).strokeRoundedRect(WALL_L - 8, CEILING - 8, WALL_R - WALL_L + 16, 1600, 20);
        this.paddle = this.add.rectangle(GAME_WIDTH / 2, PADDLE_Y, this.paddleW, 34, toNum(COLORS.paper)).setStrokeStyle(6, toNum(COLORS.primary)).setDepth(5);
        this.ball = this.add.circle(GAME_WIDTH / 2, PADDLE_Y - 40, BALL_R, 0xffffff).setStrokeStyle(5, toNum(COLORS.accent)).setDepth(6);
        this.info = this.add.text(GAME_WIDTH / 2, 1800, GT.breakoutTap, chalkStyle(44, { color: COLORS.chalkDim })).setOrigin(0.5);

        const move = (p: Input.Pointer) =>
        {
            if (!this.isPlaying) return;
            this.paddle.x = Math.min(WALL_R - this.paddleW / 2, Math.max(WALL_L + this.paddleW / 2, p.x));
        };
        this.input.on('pointermove', move);
        this.input.on('pointerdown', move);
        this.input.on('pointerup', () => { if (this.isPlaying && this.ready && !this.launched) this.launch(); });

        this.buildLevel();
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
    }

    protected startGame ()
    {
        void this.beginLevel();
    }

    private buildLevel ()
    {
        for (const b of this.bricks) b.rect.destroy();
        this.bricks = [];
        this.settings.levels[this.levelIndex].forEach((row, r) =>
        {
            [...row].forEach((ch, c) =>
            {
                if (ch === '.') return;
                const hp = ch === '*' ? 1 : Number(ch);
                const rect = this.add.rectangle(LEFT + c * (BRICK_W + GAP) + BRICK_W / 2, BRICK_TOP + r * (BRICK_H + GAP) + BRICK_H / 2, BRICK_W, BRICK_H)
                    .setDepth(4);
                const brick = { rect, hp, bonus: ch === '*' };
                this.paintBrick(brick, r);
                this.bricks.push(brick);
            });
        });
        this.setLeftPill(GT.stageShort(this.levelIndex + 1, this.settings.levels.length));
        this.speed = this.settings.speed[0];
        this.resetBall();
    }

    private paintBrick (brick: Brick, row = 0)
    {
        if (brick.bonus) brick.rect.setFillStyle(toNum(COLORS.accent)).setStrokeStyle(5, 0xffffff);
        else if (brick.hp >= 2) brick.rect.setFillStyle(brick.hp >= 3 ? 0x6c5a8a : 0x8f7bb5).setStrokeStyle(5, 0xffffff, 0.6);
        else brick.rect.setFillStyle(toNum(PALETTE[row % PALETTE.length])).setStrokeStyle(4, 0x000000, 0.2);
    }

    private async beginLevel ()
    {
        await this.banner(GT.stage(this.levelIndex + 1, this.settings.levels.length));
        this.ready = true;
    }

    private resetBall ()
    {
        this.launched = false;
        this.ball.setPosition(this.paddle.x, PADDLE_Y - 40);
        this.info.setVisible(true);
    }

    private launch ()
    {
        this.launched = true;
        this.info.setVisible(false);
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.8;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
    }

    update (time: number, delta: number)
    {
        if (!this.isPlaying) return;
        if (this.wideUntil && time > this.wideUntil) this.setPaddleWidth(230, 0);

        const dt = delta / 1000;
        for (const d of [...this.drops])
        {
            d.y += 380 * dt;
            if (Math.abs(d.y - PADDLE_Y) < 40 && Math.abs(d.x - this.paddle.x) < this.paddleW / 2 + 30)
            {
                this.setPaddleWidth(340, time + 10000);
                sfx.secret();
                d.destroy();
                this.drops.splice(this.drops.indexOf(d), 1);
            }
            else if (d.y > 1900) { d.destroy(); this.drops.splice(this.drops.indexOf(d), 1); }
        }

        if (!this.launched)
        {
            this.ball.x = this.paddle.x;
            return;
        }
        // Sub-steps so a fast ball can't skip through a brick
        const steps = Math.ceil(this.speed * dt / 8);
        for (let i = 0; i < steps && this.launched && this.isPlaying; i++) this.stepBall(dt / steps);
    }

    private setPaddleWidth (w: number, until: number)
    {
        this.paddleW = w;
        this.wideUntil = until;
        this.paddle.setSize(w, 34);
        this.paddle.x = Math.min(WALL_R - w / 2, Math.max(WALL_L + w / 2, this.paddle.x));
    }

    private stepBall (dt: number)
    {
        const b = this.ball;
        b.x += this.vx * dt;
        b.y += this.vy * dt;

        if (b.x < WALL_L + BALL_R) { b.x = WALL_L + BALL_R; this.vx = Math.abs(this.vx); }
        if (b.x > WALL_R - BALL_R) { b.x = WALL_R - BALL_R; this.vx = -Math.abs(this.vx); }
        if (b.y < CEILING + BALL_R) { b.y = CEILING + BALL_R; this.vy = Math.abs(this.vy); }

        // Paddle: the bounce angle depends on where the ball lands, so the player can aim
        if (this.vy > 0 && b.y + BALL_R >= PADDLE_Y - 17 && b.y < PADDLE_Y + 10 && Math.abs(b.x - this.paddle.x) < this.paddleW / 2 + BALL_R)
        {
            const offset = (b.x - this.paddle.x) / (this.paddleW / 2);
            const angle = -Math.PI / 2 + Math.max(-1, Math.min(1, offset)) * 1.05;
            this.speed = Math.min(this.settings.speed[1], this.speed + 12);
            this.vx = Math.cos(angle) * this.speed;
            this.vy = Math.sin(angle) * this.speed;
            b.y = PADDLE_Y - 17 - BALL_R;
            sfx.tap();
        }

        if (b.y > 1900)
        {
            this.loseBall();
            return;
        }

        for (const brick of this.bricks)
        {
            const r = brick.rect;
            const nx = Math.max(r.x - BRICK_W / 2, Math.min(b.x, r.x + BRICK_W / 2));
            const ny = Math.max(r.y - BRICK_H / 2, Math.min(b.y, r.y + BRICK_H / 2));
            if ((b.x - nx) ** 2 + (b.y - ny) ** 2 > BALL_R * BALL_R) continue;
            // Bounce on the axis with the smaller overlap
            const ox = BRICK_W / 2 + BALL_R - Math.abs(b.x - r.x);
            const oy = BRICK_H / 2 + BALL_R - Math.abs(b.y - r.y);
            if (ox < oy) { this.vx = Math.sign(b.x - r.x) * Math.abs(this.vx); b.x += Math.sign(b.x - r.x) * ox; }
            else { this.vy = Math.sign(b.y - r.y) * Math.abs(this.vy); b.y += Math.sign(b.y - r.y) * oy; }
            this.hitBrick(brick);
            break;
        }
    }

    private hitBrick (brick: Brick)
    {
        brick.hp--;
        if (brick.hp > 0)
        {
            sfx.flip();
            this.paintBrick(brick);
            return;
        }
        sfx.coin();
        vibrate(8);
        burst(this, brick.rect.x, brick.rect.y, `#${(brick.rect.fillColor >>> 0).toString(16).padStart(6, '0')}`, 6);
        if (brick.bonus) this.drops.push(this.add.text(brick.rect.x, brick.rect.y, '↔', chalkStyle(64, { color: COLORS.accent })).setOrigin(0.5).setDepth(6));
        brick.rect.destroy();
        this.bricks.splice(this.bricks.indexOf(brick), 1);
        if (this.bricks.length === 0) this.onLevelDone();
    }

    private loseBall ()
    {
        this.launched = false;
        sfx.bad();
        vibrate(150);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0)
        {
            this.lose(GT.outOfLives);
            return;
        }
        this.resetBall();
    }

    private onLevelDone ()
    {
        this.launched = false;
        this.ready = false;
        this.levelIndex++;
        if (this.levelIndex >= this.settings.levels.length)
        {
            this.win();
            return;
        }
        this.time.delayedCall(400, () =>
        {
            if (!this.isPlaying) return;
            this.buildLevel();
            void this.beginLevel();
        });
    }
}
