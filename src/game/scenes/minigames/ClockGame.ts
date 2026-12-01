import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, textStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, floatText, randInt, shuffled } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface ClockSettings
{
    /** Questions where you read the clock (choose the right sentence). */
    readCount: number;
    /** Questions where you set the clock by dragging the minute hand. */
    setCount: number;
    lives: number;
    /** Minute steps used for the times (5 = every five minutes, 15 = quarters only). */
    minuteStep: number;
}

const CX = GAME_WIDTH / 2;
const CY = 820;
const R = 330;

/** Turkish clock sentences: "Üçü çeyrek geçiyor", "Dörde yirmi var"... */
export function timeSentence (h: number, m: number)
{
    const { hours, accusative, dative, minutes } = GT.clockWords;
    const hour = ((h + 11) % 12) + 1;
    const next = (hour % 12) + 1;
    const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
    if (m === 0) return cap(`saat ${hours[hour - 1]}`);
    if (m === 30) return cap(`${hours[hour - 1]} buçuk`);
    if (m < 30) return cap(`${accusative[hour - 1]} ${minutes[m / 5 - 1]} geçiyor`);
    return cap(`${dative[next - 1]} ${minutes[(60 - m) / 5 - 1]} var`);
}

/** Learn to read an analogue clock and the Turkish way of telling the time. */
export class ClockGame extends BaseMinigame<ClockSettings>
{
    private hands: GameObjects.Graphics;
    private minutes: number;
    private target: number;
    private asked: number;
    private lives: number;
    private busy: boolean;
    private setting: boolean;
    private dragging: boolean;
    private prompt: GameObjects.Text;
    private sentence: GameObjects.Text;
    private extras: GameObjects.GameObject[];

    constructor ()
    {
        super('ClockGame');
    }

    protected setupGame ()
    {
        this.asked = 0;
        this.lives = this.settings.lives;
        this.busy = true;
        this.setting = false;
        this.dragging = false;
        this.extras = [];
        this.minutes = 0;

        const face = this.add.graphics();
        face.fillStyle(0x000000, 0.25).fillCircle(CX + 6, CY + 12, R + 20);
        face.fillStyle(toNum(COLORS.paper), 1).fillCircle(CX, CY, R + 20);
        face.lineStyle(12, toNum(COLORS.primaryDark), 1).strokeCircle(CX, CY, R + 20);
        for (let i = 0; i < 60; i++)
        {
            const a = i / 60 * Math.PI * 2;
            const inner = i % 5 === 0 ? R - 36 : R - 16;
            face.lineStyle(i % 5 === 0 ? 8 : 3, toNum(COLORS.ink), 1)
                .lineBetween(CX + Math.sin(a) * inner, CY - Math.cos(a) * inner, CX + Math.sin(a) * R, CY - Math.cos(a) * R);
        }
        for (let h = 1; h <= 12; h++)
        {
            const a = h / 12 * Math.PI * 2;
            this.add.text(CX + Math.sin(a) * (R - 85), CY - Math.cos(a) * (R - 85), `${h}`, textStyle(64, { fontStyle: '700' })).setOrigin(0.5);
        }
        this.hands = this.add.graphics().setDepth(3);
        this.prompt = this.add.text(CX, 390, '', textStyle(46, { color: COLORS.chalk, fontStyle: '700' })).setOrigin(0.5);
        this.sentence = this.add.text(CX, 1240, '', textStyle(64, { color: COLORS.accent, fontStyle: '700' })).setOrigin(0.5);
        this.drawHands();

        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            if (this.setting && !this.busy && Math.hypot(p.x - CX, p.y - CY) < R + 60) { this.dragging = true; this.dragTo(p); }
        });
        this.input.on('pointermove', (p: Input.Pointer) => { if (this.dragging && p.isDown) this.dragTo(p); });
        this.input.on('pointerup', () => { this.dragging = false; });
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
    }

    protected startGame ()
    {
        void this.next();
    }

    private drawHands ()
    {
        const g = this.hands;
        g.clear();
        const m = ((this.minutes % 720) + 720) % 720;
        const hourA = m / 720 * Math.PI * 2;
        const minA = (m % 60) / 60 * Math.PI * 2;
        g.lineStyle(22, toNum(COLORS.ink), 1).lineBetween(CX, CY, CX + Math.sin(hourA) * R * 0.5, CY - Math.cos(hourA) * R * 0.5);
        g.lineStyle(12, toNum(this.setting ? COLORS.secondary : COLORS.ink), 1).lineBetween(CX, CY, CX + Math.sin(minA) * R * 0.85, CY - Math.cos(minA) * R * 0.85);
        if (this.setting) g.fillStyle(toNum(COLORS.secondary), 1).fillCircle(CX + Math.sin(minA) * R * 0.85, CY - Math.cos(minA) * R * 0.85, 26);
        g.fillStyle(toNum(COLORS.primaryDark), 1).fillCircle(CX, CY, 22);
    }

    /** Dragging the minute hand turns the hour hand too, like a real clock. */
    private dragTo (p: Input.Pointer)
    {
        const a = Math.atan2(p.x - CX, -(p.y - CY));
        const minute = Math.round(((a / (Math.PI * 2)) * 60 + 60) % 60 / 5) * 5 % 60;
        const current = ((this.minutes % 60) + 60) % 60;
        let delta = minute - current;
        if (delta > 30) delta -= 60;
        if (delta < -30) delta += 60;
        if (!delta) return;
        this.minutes += delta;
        sfx.flip();
        this.drawHands();
    }

    private randomTime ()
    {
        const step = this.settings.minuteStep;
        return randInt(0, 11) * 60 + randInt(0, 60 / step - 1) * step;
    }

    private async next ()
    {
        for (const e of this.extras) e.destroy();
        this.extras = [];
        const total = this.settings.readCount + this.settings.setCount;
        this.setLeftPill(GT.score(this.asked, total));
        if (this.asked === 0 || this.asked === this.settings.readCount)
        {
            this.busy = true;
            await this.banner(this.asked === 0 ? GT.clockReadTitle : GT.clockSetTitle);
            if (!this.isPlaying) return;
        }
        this.target = this.randomTime();
        if (this.asked < this.settings.readCount) this.askRead(); else this.askSet();
        this.busy = false;
    }

    private askRead ()
    {
        this.setting = false;
        this.minutes = this.target;
        this.drawHands();
        this.prompt.setText(GT.clockReadPrompt);
        this.sentence.setText('');
        // Wrong answers: hands swapped, one hour off, minutes off
        const h = Math.floor(this.target / 60), m = this.target % 60;
        const candidates = new Set<number>([this.target]);
        const tries = [((m / 5) % 12) * 60 + (h * 5) % 60, ((h + 1) % 12) * 60 + m, ((h + 11) % 12) * 60 + m, h * 60 + (m + 15) % 60, h * 60 + (m + 30) % 60];
        for (const t of shuffled(tries)) if (candidates.size < 4) candidates.add(t);
        while (candidates.size < 4) candidates.add(this.randomTime());
        const options = shuffled([...candidates]);
        options.forEach((t, i) =>
        {
            const y = 1345 + i * 125;
            const b = createButton(this, CX, y, timeSentence(Math.floor(t / 60), t % 60), () => this.onRead(t, b), {
                width: 900, height: 108, fontSize: 48, color: COLORS.secondary, shade: COLORS.secondaryDark
            });
            this.extras.push(b);
        });
    }

    private onRead (t: number, button: GameObjects.Container)
    {
        if (!this.isPlaying || this.busy) return;
        this.busy = true;
        this.result(t === this.target, button.x, button.y);
    }

    private askSet ()
    {
        this.setting = true;
        this.minutes = 0;
        this.drawHands();
        this.prompt.setText(GT.clockSetPrompt);
        this.sentence.setText(timeSentence(Math.floor(this.target / 60), this.target % 60));
        this.extras.push(createButton(this, CX, 1500, GT.check, () =>
        {
            if (!this.isPlaying || this.busy) return;
            this.busy = true;
            const shown = ((this.minutes % 720) + 720) % 720;
            this.result(shown === this.target, CX, 1500);
        }, { width: 520, height: 140, color: COLORS.success, shade: '#2a8f5c' }));
    }

    private result (right: boolean, x: number, y: number)
    {
        if (right)
        {
            sfx.good();
            vibrate(10);
            burst(this, x, y, COLORS.success, 12);
            floatText(this, x, y - 80, GT.correct, COLORS.success);
        }
        else
        {
            sfx.bad();
            vibrate(150);
            this.lives--;
            this.setRightPill(GT.lives(this.lives, this.settings.lives));
            // Show the right time on the clock
            this.setting = false;
            this.minutes = this.target;
            this.drawHands();
            this.sentence.setText(timeSentence(Math.floor(this.target / 60), this.target % 60)).setColor(COLORS.danger);
            if (this.lives <= 0) { this.time.delayedCall(1500, () => this.lose(GT.outOfLives)); return; }
        }
        this.time.delayedCall(right ? 800 : 1800, () =>
        {
            if (!this.isPlaying) return;
            this.sentence.setColor(COLORS.accent);
            this.asked++;
            if (this.asked >= this.settings.readCount + this.settings.setCount) { this.win(); return; }
            void this.next();
        });
    }
}
