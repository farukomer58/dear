import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, textStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, createPanel, shuffled } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface TrueFalseStatement
{
    text: string;
    answer: boolean;
    /** Short explanation shown after answering. */
    note?: string;
}

export interface TrueFalseSettings
{
    statements: TrueFalseStatement[];
    count: number;
    lives: number;
    secondsPerCard: number;
}

const CARD_Y = 880;

/** Swipe the card right for "true", left for "false" (or tap the buttons). Learn the fact either way. */
export class TrueFalseGame extends BaseMinigame<TrueFalseSettings>
{
    private queue: TrueFalseStatement[];
    private index: number;
    private correct: number;
    private lives: number;
    private card: GameObjects.Container;
    private cardText: GameObjects.Text;
    private note: GameObjects.Text;
    private answering: boolean;
    private dragStart?: number;

    constructor ()
    {
        super('TrueFalseGame');
    }

    protected setupGame ()
    {
        this.queue = shuffled(this.settings.statements).slice(0, this.settings.count);
        this.index = 0;
        this.correct = 0;
        this.lives = this.settings.lives;
        this.answering = false;

        this.card = createPanel(this, GAME_WIDTH / 2, CARD_Y, 900, 700).setDepth(5);
        this.cardText = this.add.text(0, -60, '', textStyle(60, { fontStyle: '700', wordWrap: { width: 780, useAdvancedWrap: true } })).setOrigin(0.5);
        this.note = this.add.text(0, 230, '', textStyle(38, { color: COLORS.inkSoft, wordWrap: { width: 780, useAdvancedWrap: true } })).setOrigin(0.5);
        this.card.add([this.cardText, this.note]);

        createButton(this, GAME_WIDTH / 2 - 240, 1560, `✗ ${GT.tfFalse}`, () => this.answer(false), {
            width: 440, height: 160, fontSize: 56, color: COLORS.danger, shade: '#b3363a'
        });
        createButton(this, GAME_WIDTH / 2 + 240, 1560, `✓ ${GT.tfTrue}`, () => this.answer(true), {
            width: 440, height: 160, fontSize: 56, color: COLORS.success, shade: '#2a8f5c'
        });
        this.add.text(GAME_WIDTH / 2, 1740, GT.tfHelp, textStyle(38, { color: COLORS.chalk })).setOrigin(0.5);

        // Swipe the card itself
        this.input.on('pointerdown', (p: Input.Pointer) => { if (Math.abs(p.y - CARD_Y) < 350) this.dragStart = p.x; });
        this.input.on('pointermove', (p: Input.Pointer) =>
        {
            if (this.dragStart === undefined || !p.isDown || !this.answering) return;
            const dx = p.x - this.dragStart;
            this.card.setX(GAME_WIDTH / 2 + dx).setAngle(dx / 30);
        });
        this.input.on('pointerup', (p: Input.Pointer) =>
        {
            if (this.dragStart === undefined) return;
            const dx = p.x - this.dragStart;
            this.dragStart = undefined;
            if (this.answering && Math.abs(dx) > 160) this.answer(dx > 0);
            else this.tweens.add({ targets: this.card, x: GAME_WIDTH / 2, angle: 0, duration: 150 });
        });
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        this.showCard();
    }

    protected startGame ()
    {
        this.answering = true;
        this.startTimer(this.settings.secondsPerCard);
    }

    private showCard ()
    {
        const s = this.queue[this.index];
        this.cardText.setText(s.text).setFontSize(60);
        for (let size = 60; this.cardText.height > 420 && size > 36; size -= 4) this.cardText.setFontSize(size);
        this.note.setText('');
        this.card.setPosition(GAME_WIDTH / 2, CARD_Y).setAngle(0).setAlpha(1).setScale(0.9);
        this.tweens.add({ targets: this.card, scale: 1, duration: 200, ease: 'Back.Out' });
        this.setLeftPill(GT.score(this.index + 1, this.queue.length));
    }

    protected onTimeUp ()
    {
        this.answer(!this.queue[this.index].answer);
    }

    private answer (value: boolean)
    {
        if (!this.isPlaying || !this.answering) return;
        this.answering = false;
        this.stopTimer();
        const s = this.queue[this.index];
        const right = value === s.answer;
        this.tweens.add({ targets: this.card, x: GAME_WIDTH / 2 + (value ? 60 : -60), angle: value ? 3 : -3, duration: 150 });
        this.note.setText(`${s.answer ? GT.tfIsTrue : GT.tfIsFalse}${s.note ? ` ${s.note}` : ''}`)
            .setColor(right ? '#2a8f5c' : COLORS.danger);
        if (right)
        {
            this.correct++;
            sfx.good();
            vibrate(10);
            burst(this, GAME_WIDTH / 2, CARD_Y, COLORS.success, 10);
        }
        else
        {
            sfx.bad();
            vibrate(150);
            this.lives--;
            this.setRightPill(GT.lives(this.lives, this.settings.lives));
            if (this.lives <= 0) { this.time.delayedCall(1800, () => this.lose(GT.outOfLives)); return; }
        }
        // Time to read the explanation
        this.time.delayedCall(s.note ? 2000 : 1100, () =>
        {
            if (!this.isPlaying) return;
            this.tweens.add({
                targets: this.card, x: value ? GAME_WIDTH + 700 : -700, alpha: 0, duration: 220,
                onComplete: () =>
                {
                    if (!this.isPlaying) return;
                    this.index++;
                    if (this.index >= this.queue.length) { this.resultNote = GT.score(this.correct, this.queue.length); this.win(); return; }
                    this.showCard();
                    this.answering = true;
                    this.startTimer(this.settings.secondsPerCard);
                }
            });
        });
    }
}
