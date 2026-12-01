import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, makeTexture, randInt } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface FlapStage
{
    /** Towers to fly through to finish the stage. */
    gates: number;
    /** Height of the opening in px. */
    gap: number;
    /** Scroll speed in px/s. */
    speed: number;
    /** Horizontal distance between towers in px. */
    spacing: number;
}

export interface FlapSettings
{
    stages: FlapStage[];
    lives: number;
}

interface Gate { top: GameObjects.Container; bottom: GameObjects.Container; x: number; gapY: number; passed: boolean }

const SKY_TOP = 300;
const SEA_Y = 1760;
const BIRD_X = 300;
const GRAVITY = 2700;
const FLAP = -920;
const TOWER_W = 150;

/** Tap to flap: guide the seagull through the gaps between the towers. */
export class FlapGame extends BaseMinigame<FlapSettings>
{
    private bird: GameObjects.Image;
    private vy: number;
    private gates: Gate[];
    private stageIndex: number;
    private passed: number;
    private spawned: number;
    private lives: number;
    private flying: boolean;
    private waitingTap: boolean;
    private info: GameObjects.Text;
    private hint: GameObjects.Text;
    private clouds: GameObjects.Ellipse[];

    constructor ()
    {
        super('FlapGame');
    }

    protected setupGame ()
    {
        this.gates = [];
        this.stageIndex = 0;
        this.lives = this.settings.lives;
        this.flying = false;
        this.waitingTap = false;
        this.vy = 0;

        this.add.rectangle(GAME_WIDTH / 2, (SKY_TOP + SEA_Y) / 2, GAME_WIDTH, SEA_Y - SKY_TOP, 0x8fd3ff);
        this.add.rectangle(GAME_WIDTH / 2, SEA_Y + 80, GAME_WIDTH, 160, 0x2d7fc1).setDepth(6);
        this.clouds = Array.from({ length: 5 }, (_, i) =>
            this.add.ellipse(i * 260, 420 + (i % 3) * 140, 220, 80, 0xffffff, 0.8));

        makeTexture(this, 'arc-gull', 150, 110, ctx =>
        {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.ellipse(70, 60, 55, 34, 0, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(112, 44, 24, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#9aa7b5';
            ctx.beginPath(); ctx.moveTo(40, 50); ctx.quadraticCurveTo(70, 0, 95, 45); ctx.fill();
            ctx.fillStyle = '#ffb43c';
            ctx.beginPath(); ctx.moveTo(132, 40); ctx.lineTo(150, 50); ctx.lineTo(132, 56); ctx.fill();
            ctx.fillStyle = '#1b1b1b';
            ctx.beginPath(); ctx.arc(118, 38, 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffb43c';
            ctx.fillRect(55, 90, 6, 16); ctx.fillRect(75, 90, 6, 16);
        });
        this.bird = this.add.image(BIRD_X, 900, 'arc-gull').setDepth(8);
        this.info = this.add.text(GAME_WIDTH / 2, 360, '', chalkStyle(56, { color: COLORS.ink })).setOrigin(0.5).setDepth(9);
        this.hint = this.add.text(GAME_WIDTH / 2, 1200, GT.flapTap, chalkStyle(64, { color: COLORS.ink })).setOrigin(0.5).setDepth(9).setVisible(false);

        this.input.on('pointerdown', () => this.flap());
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
        this.passed = 0;
        this.spawned = 0;
        this.updateInfo();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (this.isPlaying) this.waitForTap();
    }

    private waitForTap ()
    {
        for (const g of this.gates) { g.top.destroy(); g.bottom.destroy(); }
        this.gates = [];
        this.bird.setPosition(BIRD_X, 900).setAngle(0);
        this.vy = 0;
        this.flying = false;
        this.waitingTap = true;
        this.hint.setVisible(true);
    }

    private flap ()
    {
        if (!this.isPlaying) return;
        if (this.waitingTap)
        {
            this.waitingTap = false;
            this.hint.setVisible(false);
            this.flying = true;
            this.spawnGate(GAME_WIDTH + 100);
        }
        if (!this.flying) return;
        this.vy = FLAP;
        sfx.flip();
    }

    private updateInfo ()
    {
        this.info.setText(`🗼 ${GT.score(this.passed, this.stage.gates)}`);
    }

    private makeTower (height: number, flip: boolean)
    {
        const g = this.add.graphics();
        // A slim minaret: shaft, balcony and a pointed cap facing the gap
        g.fillStyle(0xe8dcc4, 1).fillRect(-TOWER_W / 2 + 20, 0, TOWER_W - 40, height);
        g.fillStyle(0xc9b48f, 1).fillRect(-TOWER_W / 2, 30, TOWER_W, 26);
        g.fillStyle(0x6f8fa8, 1).fillTriangle(-TOWER_W / 2 + 20, 0, TOWER_W / 2 - 20, 0, 0, -70);
        g.lineStyle(4, 0x9c8a6a, 1).strokeRect(-TOWER_W / 2 + 20, 0, TOWER_W - 40, height);
        const c = this.add.container(0, 0, [g]).setDepth(5);
        if (flip) c.setScale(1, -1);
        return c;
    }

    private spawnGate (x: number)
    {
        const gap = this.stage.gap;
        const gapY = randInt(SKY_TOP + 140 + gap / 2, SEA_Y - 140 - gap / 2);
        // Bottom tower grows up from the sea; the top one hangs down (drawn flipped)
        const bottom = this.makeTower(SEA_Y - (gapY + gap / 2) + 100, false);
        bottom.setPosition(x, gapY + gap / 2 + 70);
        const top = this.makeTower(gapY - gap / 2 - SKY_TOP + 100, true);
        top.setPosition(x, gapY - gap / 2 - 70);
        this.gates.push({ top, bottom, x, gapY, passed: false });
        this.spawned++;
    }

    update (_time: number, delta: number)
    {
        const dt = delta / 1000;
        for (const c of this.clouds)
        {
            c.x -= 40 * dt;
            if (c.x < -150) c.x = GAME_WIDTH + 150;
        }
        if (!this.isPlaying) return;
        if (this.waitingTap)
        {
            this.bird.y = 900 + Math.sin(this.time.now / 250) * 20;
            return;
        }
        if (!this.flying) return;

        this.vy += GRAVITY * dt;
        this.bird.y += this.vy * dt;
        this.bird.setAngle(Math.max(-25, Math.min(70, this.vy / 14)));

        const speed = this.stage.speed;
        for (const g of [...this.gates])
        {
            g.x -= speed * dt;
            g.top.x = g.x;
            g.bottom.x = g.x;
            if (!g.passed && g.x < BIRD_X - TOWER_W / 2)
            {
                g.passed = true;
                this.passed++;
                sfx.coin();
                this.updateInfo();
                if (this.passed >= this.stage.gates) { this.onStageDone(); return; }
            }
            if (g.x < -200)
            {
                g.top.destroy();
                g.bottom.destroy();
                this.gates.splice(this.gates.indexOf(g), 1);
            }
        }
        const last = this.gates[this.gates.length - 1];
        if (this.spawned < this.stage.gates && (!last || last.x < GAME_WIDTH + 100 - this.stage.spacing)) this.spawnGate(GAME_WIDTH + 100);

        // Collisions: a slightly smaller circle than the sprite feels fair
        const r = 34;
        const by = this.bird.y;
        const hitTower = this.gates.some(g => Math.abs(g.x - BIRD_X) < TOWER_W / 2 - 14 + r
            && (by - r < g.gapY - this.stage.gap / 2 || by + r > g.gapY + this.stage.gap / 2));
        if (hitTower || by > SEA_Y - 20 || by < SKY_TOP + 20) this.crash();
    }

    private crash ()
    {
        this.flying = false;
        sfx.bad();
        vibrate(200);
        this.cameras.main.shake(200, 0.01);
        burst(this, this.bird.x, this.bird.y, '#ffffff', 14);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0)
        {
            this.lose(GT.outOfLives);
            return;
        }
        // Gates already passed in this stage still count
        const remaining = this.stage.gates - this.passed;
        this.time.delayedCall(700, () =>
        {
            if (!this.isPlaying) return;
            this.spawned = this.stage.gates - remaining;
            this.waitForTap();
        });
    }

    private onStageDone ()
    {
        this.flying = false;
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length)
        {
            this.win();
            return;
        }
        void this.beginStage();
    }
}
