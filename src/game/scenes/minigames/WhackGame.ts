import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, emojiText, emojiTexture, floatText, makeTexture, pick } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface WhackStage
{
    goal: number;
    seconds: number;
    /** How long a mole stays up (ms). */
    upMs: number;
    /** Pause between two pop-ups (ms). */
    everyMs: number;
    /** Most characters up at the same time. */
    maxUp: number;
    /** Chance that the friend (bunny, don't hit!) pops up instead of a mole. */
    friendChance: number;
    /** Chance of a golden mole worth `goldPoints`. */
    goldChance: number;
}

export interface WhackSettings
{
    stages: WhackStage[];
    lives: number;
    goldPoints: number;
}

type Kind = 'mole' | 'gold' | 'friend';

interface Hole
{
    x: number;
    y: number;
    sprite: GameObjects.Image;
    kind?: Kind;
    up: boolean;
    hit: boolean;
}

const COLS = 3;
const ROWS = 4;
const CELL_W = 310;
const CELL_H = 300;
const TOP = 620;
const RISE = 210;
const FIELD = '#6fbf5b';

/** Whack the moles that pop out of the holes, never the bunny. Three faster stages. */
export class WhackGame extends BaseMinigame<WhackSettings>
{
    private holes: Hole[];
    private stageIndex: number;
    private score: number;
    private lives: number;
    private progressText: GameObjects.Text;

    constructor ()
    {
        super('WhackGame');
    }

    protected setupGame ()
    {
        this.holes = [];
        this.stageIndex = 0;
        this.lives = this.settings.lives;
        makeTexture(this, 'arc-mole', 190, 210, ctx =>
        {
            ctx.fillStyle = '#8a5a3b';
            ctx.beginPath(); ctx.ellipse(95, 120, 85, 110, 0, Math.PI, 0); ctx.lineTo(180, 210); ctx.lineTo(10, 210); ctx.fill();
            ctx.fillStyle = '#c99a72';
            ctx.beginPath(); ctx.ellipse(95, 120, 50, 45, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1b1b1b';
            ctx.beginPath(); ctx.arc(65, 70, 11, 0, Math.PI * 2); ctx.arc(125, 70, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(69, 66, 4, 0, Math.PI * 2); ctx.arc(129, 66, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff8fa3';
            ctx.beginPath(); ctx.ellipse(95, 100, 20, 14, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(84, 124, 10, 16); ctx.fillRect(97, 124, 10, 16);
        });
        emojiTexture(this, '🐰', 150);

        // Grass field with holes; each row is drawn over the one above so the hole fronts hide the characters
        const field = this.add.graphics().setDepth(1);
        field.fillStyle(0x000000, 0.25).fillRoundedRect(50, TOP - 190, GAME_WIDTH - 100, ROWS * CELL_H + 120, 50);
        field.fillStyle(toNum(FIELD), 1).fillRoundedRect(40, TOP - 200, GAME_WIDTH - 80, ROWS * CELL_H + 120, 50);

        for (let r = 0; r < ROWS; r++)
        {
            for (let c = 0; c < COLS; c++)
            {
                const x = GAME_WIDTH / 2 + (c - 1) * CELL_W;
                const y = TOP + r * CELL_H;
                const depth = 10 + r * 3;
                this.add.ellipse(x, y, 230, 80, 0x3b2516).setDepth(depth);
                const sprite = this.add.image(x, y + RISE, 'arc-mole').setOrigin(0.5, 1).setDepth(depth + 1).setVisible(false);
                const front = this.add.graphics().setDepth(depth + 2);
                front.fillStyle(toNum(FIELD), 1).fillRect(x - 150, y, 300, RISE + 10);
                front.fillStyle(0x5a3a24, 1).slice(x, y, 115, 0, Math.PI, false).fillPath();
                front.fillStyle(toNum(FIELD), 1).fillEllipse(x, y + 8, 236, 40);
                const hole: Hole = { x, y, sprite, up: false, hit: false };
                this.holes.push(hole);
                const zone = this.add.zone(x, y - 60, CELL_W - 10, CELL_H).setInteractive().setDepth(40);
                zone.on('pointerdown', () => this.onWhack(hole));
            }
        }

        this.progressText = this.add.text(GAME_WIDTH / 2, 340, '', chalkStyle(56, { color: COLORS.accent })).setOrigin(0.5).setDepth(50);
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.setLeftPill(`⏱ ${this.settings.stages[0].seconds}`);
    }

    protected startGame ()
    {
        void this.startStage();
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private async startStage ()
    {
        this.score = 0;
        this.updateProgress();
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (!this.isPlaying) return;
        this.startTimer(this.stage.seconds);
        this.scheduleNext(200);
    }

    private updateProgress ()
    {
        this.progressText.setText(`${GT.stageShort(this.stageIndex + 1, this.settings.stages.length)}   🔨 ${GT.score(this.score, this.stage.goal)}`);
    }

    private scheduleNext (delay: number)
    {
        const stage = this.stageIndex;
        this.time.delayedCall(delay, () =>
        {
            if (!this.isPlaying || stage !== this.stageIndex) return;
            this.popUp();
            this.scheduleNext(this.stage.everyMs * (0.75 + Math.random() * 0.5));
        });
    }

    private popUp ()
    {
        const free = this.holes.filter(h => !h.up);
        if (this.holes.length - free.length >= this.stage.maxUp || !free.length) return;
        const hole = pick(free);
        const roll = Math.random();
        const kind: Kind = roll < this.stage.friendChance ? 'friend' : roll < this.stage.friendChance + this.stage.goldChance ? 'gold' : 'mole';
        hole.kind = kind;
        hole.up = true;
        hole.hit = false;
        const s = hole.sprite;
        s.setTexture(kind === 'friend' ? emojiTexture(this, '🐰', 150) : 'arc-mole').setVisible(true).setScale(1).setAngle(0);
        if (kind === 'gold') s.setTint(0xffd23c); else s.clearTint();
        s.y = hole.y + RISE;
        this.tweens.add({ targets: s, y: hole.y + 40, duration: 130, ease: 'Back.Out' });
        this.time.delayedCall(this.stage.upMs, () => this.hide(hole, kind));
    }

    private hide (hole: Hole, kind: Kind)
    {
        if (!hole.up || hole.kind !== kind) return;
        this.tweens.add({
            targets: hole.sprite, y: hole.y + RISE, duration: 120,
            onComplete: () => { hole.up = false; hole.sprite.setVisible(false); }
        });
    }

    private onWhack (hole: Hole)
    {
        if (!this.isPlaying || !hole.up || hole.hit || !hole.kind) return;
        // Only counts while the character is visibly out of the hole
        if (hole.sprite.y > hole.y + RISE - 60) return;
        hole.hit = true;
        const hammer = emojiText(this, hole.x + 70, hole.y - 160, '🔨', 110).setDepth(60).setAngle(40);
        this.tweens.add({ targets: hammer, angle: -20, duration: 90, yoyo: true, onComplete: () => hammer.destroy() });
        this.tweens.killTweensOf(hole.sprite);
        this.tweens.add({ targets: hole.sprite, scaleY: 0.6, duration: 80, yoyo: true, onComplete: () => this.hide(hole, hole.kind!) });

        if (hole.kind === 'friend')
        {
            sfx.bad();
            vibrate(150);
            floatText(this, hole.x, hole.y - 180, '🐰 ✗', COLORS.danger);
            this.lives--;
            this.setRightPill(GT.lives(this.lives, this.settings.lives));
            if (this.lives <= 0) this.lose(GT.outOfLives);
            return;
        }

        const points = hole.kind === 'gold' ? this.settings.goldPoints : 1;
        this.score += points;
        sfx.coin();
        vibrate(15);
        burst(this, hole.x, hole.y - 80, hole.kind === 'gold' ? COLORS.accent : '#c99a72', 10);
        floatText(this, hole.x, hole.y - 180, `+${points}`, COLORS.accent);
        this.updateProgress();
        if (this.score >= this.stage.goal) this.onStageDone();
    }

    private onStageDone ()
    {
        this.stopTimer();
        this.stageIndex++;
        for (const h of this.holes) if (h.up && h.kind) this.hide(h, h.kind);
        if (this.stageIndex >= this.settings.stages.length)
        {
            this.time.delayedCall(300, () => this.win());
            return;
        }
        void this.startStage();
    }
}
