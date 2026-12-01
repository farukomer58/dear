import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, textStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, createPanel, floatText, shuffled } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface StroopSettings
{
    /** Correct answers needed. */
    goal: number;
    seconds: number;
    /** Seconds won per correct and lost per wrong answer. */
    bonus: number;
    penalty: number;
    /** From this many correct answers on, the buttons change places every question. */
    shuffleFrom: number;
    /** From this many correct answers on, the question may ask for the word instead of the ink. */
    mixFrom: number;
}

const INKS = ['#e5484d', '#3d8bfd', '#2fa866', '#f2b705', '#9b59d0', '#ff7ab6'];
const INK_SHADES = ['#b3363a', '#2563c9', '#1f7a49', '#b88a00', '#723e9e', '#cc4f8a'];

/** Colour words written in the wrong ink: tap the ink colour (or, later, what the word says). */
export class StroopGame extends BaseMinigame<StroopSettings>
{
    private correct: number;
    private answer: number;
    private word: GameObjects.Text;
    private question: GameObjects.Text;
    private buttons: GameObjects.Container[];
    private order: number[];

    constructor ()
    {
        super('StroopGame');
    }

    protected setupGame ()
    {
        this.correct = 0;
        this.buttons = [];
        this.order = [0, 1, 2, 3, 4, 5];
        createPanel(this, GAME_WIDTH / 2, 720, 940, 520);
        this.question = this.add.text(GAME_WIDTH / 2, 530, '', textStyle(50, { color: COLORS.inkSoft, fontStyle: '700' })).setOrigin(0.5);
        this.word = this.add.text(GAME_WIDTH / 2, 760, '', textStyle(150, { fontStyle: '700' })).setOrigin(0.5);
        this.setLeftPill(`⏱ ${this.settings.seconds}`);
        this.setRightPill(GT.score(0, this.settings.goal));
        this.buildButtons();
        this.nextQuestion();
    }

    protected startGame ()
    {
        this.startTimer(this.settings.seconds);
    }

    private buildButtons ()
    {
        for (const b of this.buttons) b.destroy();
        this.buttons = this.order.map((colorIndex, i) =>
        {
            const x = GAME_WIDTH / 2 + (i % 2 ? 1 : -1) * 235;
            const y = 1150 + Math.floor(i / 2) * 200;
            const color = INKS[colorIndex];
            return createButton(this, x, y, GT.colorNames[colorIndex], () => this.onAnswer(colorIndex, x, y), {
                width: 440, height: 160, fontSize: 52, color, shade: INK_SHADES[colorIndex], textColor: '#ffffff'
            });
        });
    }

    private nextQuestion ()
    {
        const askWord = this.correct >= this.settings.mixFrom && Math.random() < 0.4;
        const meaning = Math.floor(Math.random() * INKS.length);
        let ink = Math.floor(Math.random() * INKS.length);
        if (ink === meaning) ink = (ink + 1 + Math.floor(Math.random() * (INKS.length - 1))) % INKS.length;
        this.answer = askWord ? meaning : ink;
        this.question.setText(askWord ? GT.stroopAskWord : GT.stroopAskInk).setColor(askWord ? COLORS.secondaryDark : COLORS.primaryDark);
        this.word.setText(GT.colorNames[meaning]).setColor(INKS[ink]).setScale(0.7);
        this.tweens.add({ targets: this.word, scale: 1, duration: 150, ease: 'Back.Out' });
        if (this.correct >= this.settings.shuffleFrom)
        {
            this.order = shuffled(this.order);
            this.buildButtons();
        }
    }

    private onAnswer (colorIndex: number, x: number, y: number)
    {
        if (!this.isPlaying) return;
        if (colorIndex === this.answer)
        {
            this.correct++;
            sfx.good();
            vibrate(10);
            burst(this, x, y, COLORS.accent, 8);
            this.addSeconds(this.settings.bonus);
            this.setRightPill(GT.score(this.correct, this.settings.goal));
            if (this.correct >= this.settings.goal) { this.win(); return; }
        }
        else
        {
            sfx.bad();
            vibrate(120);
            floatText(this, x, y - 100, `-${this.settings.penalty}`, COLORS.danger);
            this.addSeconds(-this.settings.penalty);
            this.cameras.main.shake(120, 0.006);
        }
        this.nextQuestion();
    }
}

