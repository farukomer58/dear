import { GameObjects, Input, Math as PMath } from 'phaser';
import type { AssetKey } from '../../config/assets';
import { STORY } from '../../config/story';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { addAsset, burst, floatText } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export type CrossingGround = 'road' | 'pavement' | 'grass' | 'path';

export interface CrossingLane
{
    ground: CrossingGround;
    /** Textures that move along this lane, picked at random. Leave empty for a safe lane (a checkpoint). */
    hazards: AssetKey[];
    /** px per second; negative = right to left. */
    speed?: number;
    /** Free space between two hazards in px [min, max]. */
    gap?: [number, number];
}

export interface CrossingSettings
{
    /** Lanes from bottom to top. A start pavement below and the goal row above are added automatically. */
    lanes: CrossingLane[];
    lives: number;
    timeLimit: number;
    /** Baby bottles placed on random dangerous lanes; picking one up adds `bottleBonus` seconds. */
    bottles: number;
    bottleBonus: number;
}

interface Hazard
{
    sprite: GameObjects.Image;
    /** Half the hit width, a bit smaller than the picture so close calls feel fair. */
    half: number;
}

interface Lane
{
    def: CrossingLane;
    y: number;
    hazards: Hazard[];
    /** Distance the lane still has to scroll before the next hazard enters. */
    untilNext: number;
}

interface Bottle { sprite: GameObjects.Image; row: number; col: number }

const TOP = 300;
const BOTTOM = GAME_HEIGHT - 30;
const COLUMNS = 9;
const COL_W = GAME_WIDTH / COLUMNS;
/** Half the player's hit width. */
const PLAYER_HALF = 36;
const INVULNERABLE_MS = 1300;
const SWIPE_MIN = 45;

const GROUND_COLORS: Record<CrossingGround, number> = {
    road: 0x3d4148,
    pavement: 0xb8b0a2,
    grass: 0x5fae4e,
    path: 0xc9a66b
};

/** Carry the baby across roads, a bike path and a park: tap to step forward, swipe to choose a direction. */
export class CrossingGame extends BaseMinigame<CrossingSettings>
{
    private rowH: number;
    private rows: number;
    private lanes: (Lane | null)[];
    private row: number;
    private col: number;
    private checkpoint: number;
    private lives: number;
    private invulnerableUntil: number;
    private player: GameObjects.Image;
    private playerScale: number;
    private bottles: Bottle[];
    private swipeStart?: { x: number; y: number };

    constructor ()
    {
        super('CrossingGame');
    }

    protected setupGame ()
    {
        const { lanes } = this.settings;
        this.rows = lanes.length + 2;
        this.rowH = (BOTTOM - TOP) / this.rows;
        this.row = 0;
        this.col = Math.floor(COLUMNS / 2);
        this.checkpoint = 0;
        this.lives = this.settings.lives;
        this.invulnerableUntil = 0;
        this.swipeStart = undefined;

        this.drawGround();

        // Row 0 is the start pavement, the last row the goal; lanes sit in between
        this.lanes = [null, ...lanes.map((def, i) => this.createLane(def, i + 1)), null];
        this.placeBottles();

        this.player = addAsset(this, 0, 0, 'crossing-player').setDepth(6);
        this.playerScale = this.player.scaleX;
        this.placePlayer(false);

        this.input.on('pointerdown', (p: Input.Pointer) => { this.swipeStart = { x: p.x, y: p.y }; });
        this.input.on('pointerup', (p: Input.Pointer) => this.onRelease(p));
        this.input.keyboard?.on('keydown', (e: KeyboardEvent) =>
        {
            const step = ({ ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, number[]>)[e.key];
            if (step) this.move(step[0], step[1]);
        });

        this.setLeftPill(`⏱ ${this.settings.timeLimit}`);
        this.updateHud();
    }

    protected startGame ()
    {
        this.startTimer(this.settings.timeLimit);
    }

    private rowY (row: number) { return BOTTOM - (row + 0.5) * this.rowH; }
    private colX (col: number) { return (col + 0.5) * COL_W; }

    private updateHud ()
    {
        this.setRightPill('❤'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, this.settings.lives - this.lives)));
    }

    // -----------------------------------------------------------------------
    // Board
    // -----------------------------------------------------------------------

    private drawGround ()
    {
        const g = this.add.graphics();
        const grounds: CrossingGround[] = ['pavement', ...this.settings.lanes.map(l => l.ground), 'pavement'];

        grounds.forEach((ground, row) =>
        {
            const top = BOTTOM - (row + 1) * this.rowH;
            g.fillStyle(GROUND_COLORS[ground], 1).fillRect(0, top, GAME_WIDTH, this.rowH + 1);

            if (ground === 'pavement')
            {
                g.lineStyle(3, 0x000000, 0.12);
                for (let x = 0; x < GAME_WIDTH; x += 90) g.lineBetween(x, top, x, top + this.rowH);
                g.fillStyle(0x8a8378, 1).fillRect(0, top, GAME_WIDTH, 8).fillRect(0, top + this.rowH - 8, GAME_WIDTH, 8);
            }
            else if (ground === 'grass')
            {
                g.fillStyle(0x4f9a40, 1);
                for (let x = 30; x < GAME_WIDTH; x += 70) g.fillCircle(x + (row % 2) * 30, top + this.rowH * 0.3 + (x % 3) * 18, 7);
            }
            else if (ground === 'path')
            {
                g.fillStyle(0x5fae4e, 1).fillRect(0, top, GAME_WIDTH, 10).fillRect(0, top + this.rowH - 10, GAME_WIDTH, 10);
            }
            else if (grounds[row + 1] === 'road')
            {
                // Dashed line between two road lanes
                g.fillStyle(0xf8f5ec, 0.8);
                for (let x = 20; x < GAME_WIDTH; x += 120) g.fillRect(x, top - 4, 60, 8);
            }
        });

        // Goal row: the school, with a label
        const goalY = this.rowY(this.rows - 1);
        const goal = addAsset(this, GAME_WIDTH / 2, goalY, 'crossing-goal').setDepth(2);
        this.tweens.add({ targets: goal, scale: goal.scaleX * 1.08, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        this.add.text(GAME_WIDTH / 2 + 170, goalY, STORY.ui.crossingGoal, chalkStyle(52, { stroke: COLORS.ink, strokeThickness: 8 }))
            .setOrigin(0, 0.5).setDepth(2);
    }

    private createLane (def: CrossingLane, row: number): Lane
    {
        const lane: Lane = { def, y: this.rowY(row), hazards: [], untilNext: 0 };
        if (!def.hazards.length || !def.speed) return lane;

        // Pre-fill the lane so traffic is already flowing when the game starts
        const dir = Math.sign(def.speed);
        let x = dir > 0 ? GAME_WIDTH + 100 : -100;
        x -= dir * PMath.Between(0, 300);
        while (dir > 0 ? x > -200 : x < GAME_WIDTH + 200)
        {
            const h = this.spawnHazard(lane, x);
            x -= dir * (h.sprite.displayWidth + this.randomGap(def));
        }
        lane.untilNext = this.randomGap(def) * 0.5;
        return lane;
    }

    private randomGap (def: CrossingLane)
    {
        const [min, max] = def.gap ?? [300, 600];
        return PMath.Between(min, max);
    }

    private spawnHazard (lane: Lane, x?: number)
    {
        const speed = lane.def.speed ?? 0;
        const sprite = addAsset(this, 0, lane.y, PMath.RND.pick(lane.def.hazards)).setDepth(4);
        // Art faces left; mirror it when driving right
        sprite.setFlipX(speed > 0);
        const w = sprite.displayWidth;
        sprite.x = x ?? (speed > 0 ? -w / 2 - 10 : GAME_WIDTH + w / 2 + 10);
        const hazard = { sprite, half: w * 0.42 };
        lane.hazards.push(hazard);
        return hazard;
    }

    private placeBottles ()
    {
        this.bottles = [];
        const dangerous = this.lanes.map((l, row) => (l?.def.hazards.length ? row : -1)).filter(r => r > 0);
        const rows = PMath.RND.shuffle(dangerous).slice(0, this.settings.bottles);
        for (const row of rows)
        {
            const col = PMath.Between(0, COLUMNS - 1);
            const sprite = addAsset(this, this.colX(col), this.rowY(row), 'baby-bottle').setDepth(3);
            this.tweens.add({ targets: sprite, y: sprite.y - 10, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
            this.bottles.push({ sprite, row, col });
        }
    }

    // -----------------------------------------------------------------------
    // Player
    // -----------------------------------------------------------------------

    /** A short tap steps forward; a swipe steps in its main direction. */
    private onRelease (p: Input.Pointer)
    {
        if (!this.swipeStart) return;
        const dx = p.x - this.swipeStart.x, dy = p.y - this.swipeStart.y;
        this.swipeStart = undefined;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return this.move(0, 1);
        if (Math.abs(dx) > Math.abs(dy)) this.move(Math.sign(dx), 0);
        else this.move(0, dy < 0 ? 1 : -1);
    }

    private move (dCol: number, dRow: number)
    {
        if (!this.isPlaying) return;
        const col = PMath.Clamp(this.col + dCol, 0, COLUMNS - 1);
        const row = PMath.Clamp(this.row + dRow, 0, this.rows - 1);
        if (col === this.col && row === this.row) return;

        this.col = col;
        this.row = row;
        sfx.flip();
        this.placePlayer(true);
        this.collectBottle();

        if (!this.lanes[row]?.def.hazards.length) this.checkpoint = Math.max(this.checkpoint, row);
        if (row === this.rows - 1)
        {
            vibrate(30);
            burst(this, this.player.x, this.rowY(row), COLORS.accent, 16);
            this.time.delayedCall(200, () => this.win());
        }
    }

    private placePlayer (animate: boolean)
    {
        const x = this.colX(this.col), y = this.rowY(this.row);
        this.tweens.killTweensOf(this.player);
        this.player.setScale(this.playerScale);
        if (!animate) return void this.player.setPosition(x, y);

        this.tweens.add({ targets: this.player, x, y, duration: 90, ease: 'Sine.Out' });
        this.tweens.add({ targets: this.player, scaleY: this.playerScale * 0.85, duration: 45, yoyo: true });
    }

    private collectBottle ()
    {
        const bottle = this.bottles.find(b => b.row === this.row && b.col === this.col);
        if (!bottle) return;
        this.bottles.splice(this.bottles.indexOf(bottle), 1);
        this.addSeconds(this.settings.bottleBonus);
        sfx.coin();
        burst(this, bottle.sprite.x, bottle.sprite.y, COLORS.chalk, 8);
        floatText(this, bottle.sprite.x, bottle.sprite.y - 60, STORY.ui.crossingBottle(this.settings.bottleBonus), COLORS.accent, 50);
        this.tweens.killTweensOf(bottle.sprite);
        bottle.sprite.destroy();
    }

    private onHit ()
    {
        this.lives--;
        this.updateHud();
        sfx.honk();
        sfx.bad();
        vibrate(180);
        this.cameras.main.shake(220, 0.01);
        floatText(this, this.player.x, this.player.y - 70, STORY.ui.crossingHit, COLORS.danger, 60);
        if (this.lives <= 0) return this.lose(STORY.ui.crossingLost);

        // Back to the last safe pavement, blinking for a moment (see update())
        this.invulnerableUntil = this.time.now + INVULNERABLE_MS;
        this.row = this.checkpoint;
        this.placePlayer(true);
    }

    // -----------------------------------------------------------------------
    // Traffic
    // -----------------------------------------------------------------------

    update (time: number, delta: number)
    {
        const dt = delta / 1000;

        for (const lane of this.lanes)
        {
            const speed = lane?.def.speed;
            if (!lane || !speed || !lane.def.hazards.length) continue;

            for (const h of [...lane.hazards])
            {
                h.sprite.x += speed * dt;
                const w = h.sprite.displayWidth;
                if (h.sprite.x < -w || h.sprite.x > GAME_WIDTH + w)
                {
                    lane.hazards.splice(lane.hazards.indexOf(h), 1);
                    h.sprite.destroy();
                }
            }

            lane.untilNext -= Math.abs(speed) * dt;
            if (lane.untilNext <= 0)
            {
                const h = this.spawnHazard(lane);
                lane.untilNext = h.sprite.displayWidth + this.randomGap(lane.def);
            }
        }

        const blinking = time < this.invulnerableUntil;
        this.player.setAlpha(blinking && Math.floor(time / 100) % 2 ? 0.3 : 1);
        if (!this.isPlaying || blinking) return;
        const lane = this.lanes[this.row];
        if (lane?.hazards.some(h => Math.abs(h.sprite.x - this.player.x) < h.half + PLAYER_HALF)) this.onHit();
    }
}
