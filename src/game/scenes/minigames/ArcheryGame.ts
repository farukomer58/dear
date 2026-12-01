import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, floatText } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface ArcheryRound
{
    arrows: number;
    /** Points needed in this round (each arrow scores 0–10). */
    needed: number;
    /** Target x position (the bow is on the left). */
    targetX: number;
    /** Vertical target movement: amplitude in px and speed (0 = still). */
    moveAmp: number;
    moveSpeed: number;
    /** Sideways wind acceleration in px/s² (negative pushes back towards the bow). */
    wind: number;
    /** Length of the aiming guide in seconds of flight. */
    guide: number;
}

export interface ArcherySettings
{
    rounds: ArcheryRound[];
}

const BOW = { x: 130, y: 1380 };
const GRAVITY = 1500;
const MAX_PULL = 330;
const MAX_SPEED = 1900;
const TARGET_H = 300;
const TARGET_Y = 1050;
/** Score rings from the centre outwards (fraction of the half height). */
const RINGS: [number, number, string][] = [[0.12, 10, '#ffd23c'], [0.3, 8, '#ff5d5d'], [0.5, 6, '#3d8bfd'], [0.75, 4, '#2b2a33'], [1, 2, '#ffffff']];

/** Side-view archery: pull back and release, mind gravity and wind. Three rounds, each harder. */
export class ArcheryGame extends BaseMinigame<ArcherySettings>
{
    private target: GameObjects.Container;
    private arrow?: { line: GameObjects.Rectangle; vx: number; vy: number };
    private guide: GameObjects.Graphics;
    private bow: GameObjects.Graphics;
    private roundIndex: number;
    private arrowsLeft: number;
    private points: number;
    private pull?: { x: number; y: number };
    private aiming: { vx: number; vy: number } | undefined;
    private info: GameObjects.Text;
    private windText: GameObjects.Text;
    private t: number;
    private ready: boolean;
    private stuck: GameObjects.Rectangle[];

    constructor ()
    {
        super('ArcheryGame');
    }

    protected setupGame ()
    {
        this.roundIndex = 0;
        this.t = 0;
        this.ready = false;
        this.stuck = [];
        this.arrow = undefined;

        this.add.rectangle(GAME_WIDTH / 2, 1000, GAME_WIDTH, 1400, 0xbfe6ff);
        this.add.rectangle(GAME_WIDTH / 2, 1600, GAME_WIDTH, 400, 0x7cc25f);
        const rings = this.add.graphics();
        for (const [frac, , color] of [...RINGS].reverse())
        {
            rings.fillStyle(toNum(color), 1).fillEllipse(0, 0, 70, TARGET_H * frac);
        }
        rings.lineStyle(4, 0x000000, 0.3).strokeEllipse(0, 0, 70, TARGET_H);
        this.target = this.add.container(900, TARGET_Y, [this.add.rectangle(30, 200, 16, 260, 0x8a5a3b), rings]).setDepth(4);

        this.bow = this.add.graphics().setDepth(6);
        this.guide = this.add.graphics().setDepth(5);
        this.info = this.add.text(GAME_WIDTH / 2, 380, '', chalkStyle(52, { color: COLORS.ink })).setOrigin(0.5).setDepth(8);
        this.windText = this.add.text(GAME_WIDTH / 2, 460, '', chalkStyle(46, { color: COLORS.inkSoft })).setOrigin(0.5).setDepth(8);
        this.add.text(GAME_WIDTH / 2, 1760, GT.archeryHelp, chalkStyle(42, { color: COLORS.ink })).setOrigin(0.5);
        this.drawBow(0, 0);

        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            if (!this.isPlaying || !this.ready || this.arrow || this.arrowsLeft <= 0) return;
            this.pull = { x: p.x, y: p.y };
        });
        this.input.on('pointermove', (p: Input.Pointer) =>
        {
            if (!this.pull || !p.isDown) return;
            this.aim(p.x - this.pull.x, p.y - this.pull.y);
        });
        this.input.on('pointerup', () =>
        {
            if (this.pull && this.aiming) this.shoot();
            this.pull = undefined;
            this.aiming = undefined;
            this.guide.clear();
            if (!this.arrow) this.drawBow(0, 0);
        });
        this.setLeftPill(GT.stageShort(1, this.settings.rounds.length));
    }

    protected startGame ()
    {
        void this.beginRound();
    }

    private get round () { return this.settings.rounds[this.roundIndex]; }

    private async beginRound ()
    {
        this.ready = false;
        this.arrowsLeft = this.round.arrows;
        this.points = 0;
        for (const s of this.stuck) s.destroy();
        this.stuck = [];
        this.target.x = this.round.targetX;
        this.updateInfo();
        this.setLeftPill(GT.stageShort(this.roundIndex + 1, this.settings.rounds.length));
        const w = this.round.wind;
        this.windText.setText(w ? GT.archeryWind(w > 0 ? '→' : '←', Math.round(Math.abs(w) / 40)) : '');
        await this.banner(GT.stage(this.roundIndex + 1, this.settings.rounds.length));
        this.ready = true;
    }

    private updateInfo ()
    {
        this.info.setText(`🎯 ${GT.score(this.points, this.round.needed)}   🏹 ${this.arrowsLeft}`);
        this.setRightPill(`🏹 ${this.arrowsLeft}`);
    }

    /** Pulling back (down-left) aims up-right, like a slingshot. */
    private aim (dx: number, dy: number)
    {
        const len = Math.min(MAX_PULL, Math.hypot(dx, dy));
        if (len < 20) { this.aiming = undefined; this.guide.clear(); return; }
        const angle = Math.atan2(-dy, -dx);
        const speed = len / MAX_PULL * MAX_SPEED;
        this.aiming = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
        this.drawBow(angle, len);

        this.guide.clear();
        const { vx, vy } = this.aiming;
        for (let t = 0.05; t < this.round.guide; t += 0.05)
        {
            const x = BOW.x + vx * t + 0.5 * this.round.wind * t * t;
            const y = BOW.y + vy * t + 0.5 * GRAVITY * t * t;
            this.guide.fillStyle(0xffffff, 0.9 - t / this.round.guide * 0.7).fillCircle(x, y, 7);
        }
    }

    private drawBow (angle: number, pull: number)
    {
        const g = this.bow;
        g.clear();
        const ux = Math.cos(angle), uy = Math.sin(angle);
        const px = -uy, py = ux;
        const tip1 = { x: BOW.x + px * 110 + ux * 30, y: BOW.y + py * 110 + uy * 30 };
        const tip2 = { x: BOW.x - px * 110 + ux * 30, y: BOW.y - py * 110 + uy * 30 };
        const nock = { x: BOW.x - ux * (pull * 0.35), y: BOW.y - uy * (pull * 0.35) };
        g.lineStyle(14, 0x8a5a3b, 1);
        g.beginPath();
        g.moveTo(tip1.x, tip1.y);
        g.lineTo(BOW.x + ux * 60, BOW.y + uy * 60);
        g.lineTo(tip2.x, tip2.y);
        g.strokePath();
        g.lineStyle(3, 0xffffff, 1).lineBetween(tip1.x, tip1.y, nock.x, nock.y).lineBetween(tip2.x, tip2.y, nock.x, nock.y);
        if (!this.arrow) g.lineStyle(8, 0x5b3a22, 1).lineBetween(nock.x, nock.y, nock.x + ux * 130, nock.y + uy * 130);
    }

    private shoot ()
    {
        if (!this.aiming) return;
        this.arrowsLeft--;
        this.updateInfo();
        const line = this.add.rectangle(BOW.x, BOW.y, 120, 8, 0x5b3a22).setDepth(7);
        this.arrow = { line, vx: this.aiming.vx, vy: this.aiming.vy };
        this.drawBow(0, 0);
        sfx.slice();
    }

    update (_time: number, delta: number)
    {
        if (!this.isPlaying) return;
        const dt = delta / 1000;
        this.t += dt;
        if (this.round?.moveAmp) this.target.y = TARGET_Y + Math.sin(this.t * this.round.moveSpeed) * this.round.moveAmp;

        const a = this.arrow;
        if (!a) return;
        const prevX = a.line.x;
        a.vx += this.round.wind * dt;
        a.vy += GRAVITY * dt;
        a.line.x += a.vx * dt;
        a.line.y += a.vy * dt;
        a.line.rotation = Math.atan2(a.vy, a.vx);

        // The arrow tip crosses the target plane
        const tipX = a.line.x + Math.cos(a.line.rotation) * 60;
        const plane = this.target.x - 10;
        if (prevX + Math.cos(a.line.rotation) * 60 < plane && tipX >= plane)
        {
            const tipY = a.line.y + Math.sin(a.line.rotation) * 60;
            const off = Math.abs(tipY - this.target.y) / (TARGET_H / 2);
            const ring = RINGS.find(([frac]) => off <= frac);
            if (ring)
            {
                this.onScore(ring[1], tipY);
                return;
            }
        }
        if (a.line.y > 1700 || a.line.x > GAME_WIDTH + 100 || a.line.x < -100) this.onArrowDone(0);
    }

    private onScore (points: number, y: number)
    {
        const a = this.arrow!;
        // Leave the arrow sticking in the target (it moves with it)
        a.line.setPosition(-50, y - this.target.y);
        this.target.add(a.line);
        this.stuck.push(a.line);
        this.arrow = undefined;
        this.points += points;
        sfx.coin();
        vibrate(points >= 8 ? 40 : 15);
        burst(this, this.target.x, y, points === 10 ? COLORS.accent : COLORS.chalk, points === 10 ? 16 : 8);
        floatText(this, this.target.x - 60, y - 80, `+${points}`, points === 10 ? COLORS.accent : COLORS.ink, 70);
        this.afterShot();
    }

    private onArrowDone (points: number)
    {
        this.arrow?.line.destroy();
        this.arrow = undefined;
        if (!points)
        {
            sfx.bad();
            floatText(this, GAME_WIDTH / 2, 900, GT.archeryMiss, COLORS.danger);
        }
        this.afterShot();
    }

    private afterShot ()
    {
        this.drawBow(0, 0);
        this.updateInfo();
        if (this.points >= this.round.needed)
        {
            this.ready = false;
            this.roundIndex++;
            if (this.roundIndex >= this.settings.rounds.length) { this.time.delayedCall(500, () => this.win()); return; }
            this.time.delayedCall(700, () => { if (this.isPlaying) void this.beginRound(); });
            return;
        }
        if (this.arrowsLeft <= 0) this.time.delayedCall(600, () => this.lose(GT.archeryLost));
    }
}
