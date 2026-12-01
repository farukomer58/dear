import { GameObjects, Geom } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, PALETTE, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, floatText, makeTexture, pick, randInt } from '../../ui/widgets';
import { BaseMinigame, PLAY_AREA } from './BaseMinigame';

export interface BalloonWave
{
    /** Balloons released in this wave. */
    count: number;
    /** How many different colours appear (2–6). */
    colors: number;
    /** Rising speed in px/s [min, max]. */
    speed: [number, number];
    everyMs: number;
    /** Share (0–1) of balloons in the target colour. */
    targetShare: number;
}

export interface BalloonSettings
{
    waves: BalloonWave[];
    /** Wrong pops + escaped target balloons allowed. */
    lives: number;
}

interface Balloon
{
    sprite: GameObjects.Image;
    color: number;
    speed: number;
    sway: number;
    phase: number;
}

/** Balloons float up; pop only the ones in the colour asked for. The colour changes every wave. */
export class BalloonGame extends BaseMinigame<BalloonSettings>
{
    private balloons: Balloon[];
    private waveIndex: number;
    private spawned: number;
    private target: number;
    private lives: number;
    private targetText: GameObjects.Text;
    private spawning: boolean;

    constructor ()
    {
        super('BalloonGame');
    }

    protected setupGame ()
    {
        this.balloons = [];
        this.waveIndex = 0;
        this.lives = this.settings.lives;
        this.spawning = false;
        makeTexture(this, 'arc-balloon', 150, 230, ctx =>
        {
            ctx.strokeStyle = 'rgba(255,255,255,0.8)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(75, 172);
            ctx.bezierCurveTo(60, 195, 90, 210, 72, 230);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(75, 82, 68, 80, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(66, 165); ctx.lineTo(84, 165); ctx.lineTo(75, 176);
            ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.12)';
            ctx.beginPath();
            ctx.ellipse(88, 98, 50, 62, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.beginPath();
            ctx.ellipse(48, 52, 12, 22, -0.5, 0, Math.PI * 2);
            ctx.fill();
        });
        this.targetText = this.add.text(GAME_WIDTH / 2, 360, '', chalkStyle(68, { stroke: COLORS.ink, strokeThickness: 10 })).setOrigin(0.5).setDepth(10);
        this.setLeftPill(GT.wave(1, this.settings.waves.length));
        this.setRightPill(GT.lives(this.lives, this.settings.lives));

        this.input.on('gameobjectdown', (_p: unknown, obj: GameObjects.GameObject) =>
        {
            const balloon = this.balloons.find(b => b.sprite === obj);
            if (balloon) this.onPop(balloon);
        });
    }

    protected startGame ()
    {
        void this.startWave();
    }

    private async startWave ()
    {
        const wave = this.settings.waves[this.waveIndex];
        this.spawned = 0;
        // Pick a new target colour each wave (never the same as the previous one)
        const previous = this.target;
        do this.target = randInt(0, wave.colors - 1); while (this.target === previous && wave.colors > 1);

        this.setLeftPill(GT.wave(this.waveIndex + 1, this.settings.waves.length));
        this.targetText.setText(`${GT.balloonTarget} ${GT.balloonColors[this.target]}`).setColor(PALETTE[this.target]);
        await this.banner(GT.wave(this.waveIndex + 1, this.settings.waves.length));
        if (!this.isPlaying) return;
        this.tweens.add({ targets: this.targetText, scale: 1.2, duration: 200, yoyo: true, repeat: 2 });
        this.spawning = true;
        this.time.addEvent({
            delay: wave.everyMs, repeat: wave.count - 1, callback: () =>
            {
                if (!this.isPlaying) return;
                this.spawn(wave);
                if (++this.spawned >= wave.count) this.spawning = false;
            }
        });
    }

    private spawn (wave: BalloonWave)
    {
        let color = this.target;
        if (Math.random() > wave.targetShare)
        {
            const others = Array.from({ length: wave.colors }, (_, i) => i).filter(i => i !== this.target);
            color = pick(others);
        }
        const x = randInt(PLAY_AREA.left + 40, PLAY_AREA.right - 40);
        const sprite = this.add.image(x, GAME_HEIGHT + 130, 'arc-balloon').setTint(toNum(PALETTE[color])).setDepth(5);
        // Generous circular hit area over the balloon body only
        sprite.setInteractive({ hitArea: new Geom.Circle(75, 82, 90), hitAreaCallback: Geom.Circle.Contains, useHandCursor: true });
        this.balloons.push({ sprite, color, speed: randInt(...wave.speed), sway: randInt(20, 60), phase: Math.random() * 6 });
    }

    update (time: number, delta: number)
    {
        if (!this.isPlaying) return;
        const dt = delta / 1000;
        for (const b of [...this.balloons])
        {
            b.sprite.y -= b.speed * dt;
            b.sprite.x += Math.sin(time / 500 + b.phase) * b.sway * dt;
            if (b.sprite.y < 150)
            {
                this.remove(b);
                if (b.color === this.target) this.loseLife(GT.balloonEscaped, b.sprite.x, 300);
            }
        }
        if (!this.spawning && this.spawned > 0 && this.balloons.length === 0) this.onWaveDone();
    }

    private onPop (b: Balloon)
    {
        if (!this.isPlaying) return;
        const { x, y } = b.sprite;
        this.remove(b);
        burst(this, x, y - 30, PALETTE[b.color], 12);
        if (b.color === this.target)
        {
            sfx.slice();
            vibrate(10);
            return;
        }
        this.loseLife(GT.wrong, x, y);
    }

    private loseLife (message: string, x: number, y: number)
    {
        sfx.bad();
        vibrate(120);
        floatText(this, x, y, message, COLORS.danger);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0) this.lose(GT.outOfLives);
    }

    private remove (b: Balloon)
    {
        b.sprite.destroy();
        this.balloons.splice(this.balloons.indexOf(b), 1);
    }

    private onWaveDone ()
    {
        this.spawned = 0;
        this.waveIndex++;
        if (this.waveIndex >= this.settings.waves.length)
        {
            this.resultNote = GT.lives(this.lives, this.settings.lives);
            this.win();
            return;
        }
        sfx.coin();
        void this.startWave();
    }
}
