import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, emojiText, onSwipe, type SwipeDir } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface SnakeStage
{
    /** Apples to eat to finish the stage. */
    apples: number;
    /** Starting step time in ms (lower = faster). It speeds up a little with every apple. */
    stepMs: number;
    /** Wall blocks as [column, row, width, height] in grid cells. */
    walls: [number, number, number, number][];
}

export interface SnakeSettings
{
    stages: SnakeStage[];
    lives: number;
    /** Fastest possible step time in ms. */
    minStepMs: number;
}

export const SNAKE_COLS = 15;
export const SNAKE_ROWS = 19;
const CELL = 64;
const LEFT = (GAME_WIDTH - SNAKE_COLS * CELL) / 2;
const TOP = 440;

const DIRS: Record<SwipeDir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** Classic snake on a grid: swipe to steer, eat apples, avoid walls and your own tail. */
export class SnakeGame extends BaseMinigame<SnakeSettings>
{
    private body: { c: number; r: number; rect: GameObjects.Rectangle }[];
    private dir: [number, number];
    private queue: [number, number][];
    private walls: Set<string>;
    private wallObjects: GameObjects.GameObject[];
    private apple: { c: number; r: number; obj: GameObjects.Text };
    private stageIndex: number;
    private eaten: number;
    private lives: number;
    private stepMs: number;
    private acc: number;
    private moving: boolean;
    private info: GameObjects.Text;

    constructor ()
    {
        super('SnakeGame');
    }

    protected setupGame ()
    {
        this.body = [];
        this.wallObjects = [];
        this.stageIndex = 0;
        this.lives = this.settings.lives;
        this.moving = false;
        this.acc = 0;

        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.3).fillRoundedRect(LEFT - 14, TOP - 14, SNAKE_COLS * CELL + 28, SNAKE_ROWS * CELL + 28, 24);
        for (let r = 0; r < SNAKE_ROWS; r++)
        {
            for (let c = 0; c < SNAKE_COLS; c++)
            {
                g.fillStyle((r + c) % 2 ? 0xa8d672 : 0xb5df80, 1).fillRect(LEFT + c * CELL, TOP + r * CELL, CELL, CELL);
            }
        }
        this.apple = { c: 0, r: 0, obj: emojiText(this, 0, 0, '🍎', 52).setDepth(5) };
        this.info = this.add.text(GAME_WIDTH / 2, 355, '', chalkStyle(52, { color: COLORS.accent })).setOrigin(0.5);
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.setLeftPill(GT.stageShort(1, this.settings.stages.length));

        onSwipe(this, dir => this.steer(dir), { minDistance: 40, continuous: true });
        this.input.keyboard?.on('keydown', (e: KeyboardEvent) =>
        {
            const map: Record<string, SwipeDir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
            if (map[e.key]) this.steer(map[e.key]);
        });
        this.buildStage();
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private buildStage ()
    {
        for (const obj of this.wallObjects) obj.destroy();
        this.wallObjects = [];
        this.walls = new Set();
        for (const [c0, r0, w, h] of this.stage.walls)
        {
            for (let c = c0; c < c0 + w; c++) for (let r = r0; r < r0 + h; r++) this.walls.add(`${c},${r}`);
            this.wallObjects.push(this.add.rectangle(LEFT + c0 * CELL, TOP + r0 * CELL, w * CELL, h * CELL, 0x6b4f3a)
                .setOrigin(0).setStrokeStyle(4, 0x4a3426).setDepth(3));
        }
        this.eaten = 0;
        this.resetSnake();
        this.placeApple();
        this.updateInfo();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
    }

    private async beginStage ()
    {
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (!this.isPlaying) return;
        this.moving = true;
    }

    private resetSnake ()
    {
        for (const s of this.body) s.rect.destroy();
        this.body = [];
        const r = SNAKE_ROWS - 3;
        for (let i = 0; i < 4; i++) this.addSegment(3 - i + 2, r, false);
        this.dir = [1, 0];
        this.queue = [];
        this.stepMs = this.stage.stepMs;
        this.paint();
    }

    private addSegment (c: number, r: number, atHead: boolean)
    {
        const rect = this.add.rectangle(0, 0, CELL - 6, CELL - 6, 0x2f9e5b).setDepth(4);
        const seg = { c, r, rect };
        if (atHead) this.body.unshift(seg); else this.body.push(seg);
    }

    private paint ()
    {
        this.body.forEach((s, i) =>
        {
            s.rect.setPosition(LEFT + s.c * CELL + CELL / 2, TOP + s.r * CELL + CELL / 2);
            s.rect.setFillStyle(i === 0 ? 0x1f6b3d : i % 2 ? 0x2f9e5b : 0x37b066);
            s.rect.setSize(i === 0 ? CELL - 2 : CELL - 8, i === 0 ? CELL - 2 : CELL - 8);
        });
    }

    private steer (dir: SwipeDir)
    {
        if (!this.isPlaying) return;
        const next = DIRS[dir];
        const last = this.queue[this.queue.length - 1] ?? this.dir;
        // No reversing into yourself, and ignore repeats
        if (next[0] === -last[0] && next[1] === -last[1]) return;
        if (next[0] === last[0] && next[1] === last[1]) return;
        if (this.queue.length < 2) this.queue.push(next);
    }

    private occupied (c: number, r: number)
    {
        return this.walls.has(`${c},${r}`) || this.body.some(s => s.c === c && s.r === r);
    }

    private placeApple ()
    {
        let c: number, r: number;
        do { c = Math.floor(Math.random() * SNAKE_COLS); r = Math.floor(Math.random() * SNAKE_ROWS); }
        while (this.occupied(c, r));
        this.apple.c = c;
        this.apple.r = r;
        this.apple.obj.setPosition(LEFT + c * CELL + CELL / 2, TOP + r * CELL + CELL / 2).setScale(0);
        this.tweens.add({ targets: this.apple.obj, scale: 1, duration: 200, ease: 'Back.Out' });
    }

    update (_time: number, delta: number)
    {
        if (!this.isPlaying || !this.moving) return;
        this.acc += delta;
        if (this.acc < this.stepMs) return;
        this.acc = 0;
        this.step();
    }

    private step ()
    {
        if (this.queue.length) this.dir = this.queue.shift()!;
        const head = this.body[0];
        const c = head.c + this.dir[0], r = head.r + this.dir[1];
        const tail = this.body[this.body.length - 1];
        const hitsBody = this.body.some(s => s !== tail && s.c === c && s.r === r);
        if (c < 0 || r < 0 || c >= SNAKE_COLS || r >= SNAKE_ROWS || this.walls.has(`${c},${r}`) || hitsBody)
        {
            this.crash();
            return;
        }

        if (c === this.apple.c && r === this.apple.r)
        {
            this.addSegment(c, r, true);
            this.eaten++;
            this.stepMs = Math.max(this.settings.minStepMs, this.stepMs - 4);
            sfx.coin();
            vibrate(10);
            burst(this, this.apple.obj.x, this.apple.obj.y, COLORS.danger, 8);
            this.updateInfo();
            if (this.eaten >= this.stage.apples)
            {
                this.paint();
                this.onStageDone();
                return;
            }
            this.placeApple();
        }
        else
        {
            // Move the tail rectangle to the new head: no objects are created while moving
            const seg = this.body.pop()!;
            seg.c = c;
            seg.r = r;
            this.body.unshift(seg);
        }
        this.paint();
    }

    private updateInfo ()
    {
        this.info.setText(`🍎 ${GT.score(this.eaten, this.stage.apples)}`);
    }

    private crash ()
    {
        this.moving = false;
        sfx.bad();
        vibrate(200);
        this.cameras.main.shake(200, 0.01);
        for (const s of this.body) s.rect.setFillStyle(toNum(COLORS.danger));
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0)
        {
            this.lose(GT.outOfLives);
            return;
        }
        this.time.delayedCall(700, () =>
        {
            if (!this.isPlaying) return;
            this.resetSnake();
            this.moving = true;
        });
    }

    private onStageDone ()
    {
        this.moving = false;
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length)
        {
            this.win();
            return;
        }
        this.time.delayedCall(500, () =>
        {
            if (!this.isPlaying) return;
            this.buildStage();
            void this.beginStage();
        });
    }
}
