import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface PongSettings
{
    /** Points needed to win the match. */
    pointsToWin: number;
    /** Ball speed at serve and its maximum, px/s. */
    speed: [number, number];
    /** Computer paddle top speed in px/s, at the start and when it is losing badly. */
    aiSpeed: [number, number];
    /** How far off (px) the computer may misjudge where the ball lands. */
    aiError: number;
}

const TOP_Y = 470;
const BOTTOM_Y = 1660;
const PADDLE_W = 230;
const PADDLE_H = 30;
const BALL_R = 20;
const LEFT = 60;
const RIGHT = GAME_WIDTH - 60;

/** Table tennis against the computer: drag your paddle at the bottom, first to N points wins. */
export class PongGame extends BaseMinigame<PongSettings>
{
    private me: GameObjects.Rectangle;
    private ai: GameObjects.Rectangle;
    private ball: GameObjects.Arc;
    private vx: number;
    private vy: number;
    private speed: number;
    private myScore: number;
    private aiScore: number;
    private live: boolean;
    private aiTargetX: number;
    private scoreText: GameObjects.Text;
    private trail: GameObjects.Arc[];

    constructor ()
    {
        super('PongGame');
    }

    protected setupGame ()
    {
        this.myScore = 0;
        this.aiScore = 0;
        this.live = false;
        this.aiTargetX = GAME_WIDTH / 2;

        const table = this.add.graphics();
        table.fillStyle(0x1f5f8b, 1).fillRoundedRect(LEFT - 20, TOP_Y - 80, RIGHT - LEFT + 40, BOTTOM_Y - TOP_Y + 160, 24);
        table.lineStyle(8, 0xffffff, 0.9).strokeRoundedRect(LEFT - 20, TOP_Y - 80, RIGHT - LEFT + 40, BOTTOM_Y - TOP_Y + 160, 24);
        table.lineStyle(6, 0xffffff, 0.6).lineBetween(LEFT - 20, (TOP_Y + BOTTOM_Y) / 2, RIGHT + 20, (TOP_Y + BOTTOM_Y) / 2);
        table.lineStyle(3, 0xffffff, 0.35).lineBetween(GAME_WIDTH / 2, TOP_Y - 80, GAME_WIDTH / 2, BOTTOM_Y + 80);

        this.trail = Array.from({ length: 5 }, (_, i) => this.add.circle(0, 0, BALL_R - i * 3, 0xffffff, 0.25 - i * 0.04).setDepth(4));
        this.me = this.add.rectangle(GAME_WIDTH / 2, BOTTOM_Y, PADDLE_W, PADDLE_H, toNum(COLORS.primary)).setStrokeStyle(4, 0xffffff).setDepth(5);
        this.ai = this.add.rectangle(GAME_WIDTH / 2, TOP_Y, PADDLE_W, PADDLE_H, toNum(COLORS.accent)).setStrokeStyle(4, 0xffffff).setDepth(5);
        this.ball = this.add.circle(GAME_WIDTH / 2, (TOP_Y + BOTTOM_Y) / 2, BALL_R, 0xffffff).setDepth(6);
        this.scoreText = this.add.text(GAME_WIDTH - 90, (TOP_Y + BOTTOM_Y) / 2, '', chalkStyle(64, { color: COLORS.chalk, align: 'center' }))
            .setOrigin(0.5).setAlpha(0.7).setDepth(3);

        const move = (p: Input.Pointer) =>
        {
            if (!this.isPlaying) return;
            this.me.x = Math.min(RIGHT - PADDLE_W / 2, Math.max(LEFT + PADDLE_W / 2, p.x));
        };
        this.input.on('pointerdown', move);
        this.input.on('pointermove', move);
        this.updateScore();
    }

    protected startGame ()
    {
        this.serve(1);
    }

    private updateScore ()
    {
        this.setLeftPill(`🧑 ${this.myScore}`);
        this.setRightPill(`🤖 ${this.aiScore}`);
        this.scoreText.setText(`${this.aiScore}\n—\n${this.myScore}`);
    }

    /** dir 1 = towards the player. */
    private serve (dir: number)
    {
        this.live = false;
        this.ball.setPosition(GAME_WIDTH / 2, (TOP_Y + BOTTOM_Y) / 2).setScale(0);
        this.tweens.add({ targets: this.ball, scale: 1, duration: 400, ease: 'Back.Out' });
        this.time.delayedCall(800, () =>
        {
            if (!this.isPlaying) return;
            this.speed = this.settings.speed[0];
            const angle = (Math.random() - 0.5) * 0.9;
            this.vx = Math.sin(angle) * this.speed;
            this.vy = Math.cos(angle) * this.speed * dir;
            this.live = true;
            this.predict();
        });
    }

    /** The computer guesses where the ball will cross its line (bounces included), with some error. */
    private predict ()
    {
        if (this.vy >= 0) { this.aiTargetX = GAME_WIDTH / 2; return; }
        const t = (this.ball.y - TOP_Y) / -this.vy;
        let x = this.ball.x + this.vx * t;
        const span = RIGHT - LEFT - BALL_R * 2;
        x -= LEFT + BALL_R;
        x = ((x % (2 * span)) + 2 * span) % (2 * span);
        if (x > span) x = 2 * span - x;
        const error = this.settings.aiError * (1 - Math.min(1, (this.myScore - this.aiScore + 2) / 6) * 0.5);
        this.aiTargetX = x + LEFT + BALL_R + (Math.random() - 0.5) * 2 * error;
    }

    update (_time: number, delta: number)
    {
        if (!this.isPlaying) return;
        const dt = delta / 1000;

        // The computer gets a bit faster when it is behind
        const lead = Math.max(0, Math.min(1, (this.myScore - this.aiScore) / 3));
        const [slow, fast] = this.settings.aiSpeed;
        const aiSpeed = slow + (fast - slow) * lead;
        const dx = this.aiTargetX - this.ai.x;
        this.ai.x += Math.sign(dx) * Math.min(Math.abs(dx), aiSpeed * dt);
        this.ai.x = Math.min(RIGHT - PADDLE_W / 2, Math.max(LEFT + PADDLE_W / 2, this.ai.x));

        if (!this.live) return;
        const steps = Math.ceil(this.speed * dt / 10);
        for (let i = 0; i < steps && this.live; i++) this.step(dt / steps);
        this.trail.forEach((t, i) => t.setPosition(this.ball.x - this.vx * dt * i * 1.5, this.ball.y - this.vy * dt * i * 1.5));
    }

    private step (dt: number)
    {
        const b = this.ball;
        b.x += this.vx * dt;
        b.y += this.vy * dt;
        if (b.x < LEFT + BALL_R) { b.x = LEFT + BALL_R; this.vx = Math.abs(this.vx); sfx.flip(); }
        if (b.x > RIGHT - BALL_R) { b.x = RIGHT - BALL_R; this.vx = -Math.abs(this.vx); sfx.flip(); }

        if (this.vy > 0 && b.y + BALL_R >= BOTTOM_Y - PADDLE_H / 2 && b.y < BOTTOM_Y && Math.abs(b.x - this.me.x) < PADDLE_W / 2 + BALL_R)
        {
            this.bounce(this.me, -1);
            vibrate(12);
        }
        else if (this.vy < 0 && b.y - BALL_R <= TOP_Y + PADDLE_H / 2 && b.y > TOP_Y && Math.abs(b.x - this.ai.x) < PADDLE_W / 2 + BALL_R)
        {
            this.bounce(this.ai, 1);
        }

        if (b.y > BOTTOM_Y + 90) this.point(false);
        else if (b.y < TOP_Y - 90) this.point(true);
    }

    /** Where the ball hits the paddle sets the angle, so the player can aim. */
    private bounce (paddle: GameObjects.Rectangle, dir: number)
    {
        const offset = Math.max(-1, Math.min(1, (this.ball.x - paddle.x) / (PADDLE_W / 2)));
        this.speed = Math.min(this.settings.speed[1], this.speed * 1.06);
        const angle = offset * 1.0;
        this.vx = Math.sin(angle) * this.speed;
        this.vy = Math.cos(angle) * this.speed * dir;
        this.ball.y = paddle.y + dir * (PADDLE_H / 2 + BALL_R + 1);
        sfx.tap();
        this.predict();
    }

    private point (mine: boolean)
    {
        this.live = false;
        if (mine) { this.myScore++; sfx.good(); burst(this, this.ball.x, TOP_Y, COLORS.accent, 14); }
        else { this.aiScore++; sfx.bad(); vibrate(120); }
        this.updateScore();
        const goal = this.settings.pointsToWin;
        if (this.myScore >= goal) { this.resultNote = GT.pongFinal(this.myScore, this.aiScore); this.win(); return; }
        if (this.aiScore >= goal) { this.resultNote = GT.pongFinal(this.myScore, this.aiScore); this.lose(GT.pongLost); return; }
        this.serve(mine ? -1 : 1);
    }
}
