import { GameObjects, Utils } from 'phaser';
import { STORY } from '../../config/story';
import { COLORS, GAME_WIDTH, chalkStyle, textStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, createPanel, floatText } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface QuizQuestion
{
    q: string;
    /** Exactly 4 options work best (the layout has room for 4). */
    options: string[];
    /** Index of the right option in `options`. */
    answer: number;
}

export interface QuizSettings
{
    /** Questions asked per round, picked at random from `questions`. */
    questionCount: number;
    /** Correct answers needed to win. The round ends early once it's reached or out of reach. */
    correctToWin: number;
    secondsPerQuestion: number;
    /** One-time joker per round that hides two wrong answers. */
    fiftyFifty: boolean;
    /** One-time joker per round that adds this many seconds to the current question. 0 = no joker. */
    extraTime: number;
    /** A "streak" cheer appears from this many correct answers in a row. */
    streakFrom: number;
    questions: QuizQuestion[];
}

const ANSWER_TOP = 1000;
const ANSWER_STEP = 190;
const ANSWER_W = 900;
const ANSWER_H = 150;
const JOKER_Y = 1775;

/** Multiple choice with a timer per question, two one-time jokers and streak cheers. */
export class QuizGame extends BaseMinigame<QuizSettings>
{
    private round: QuizQuestion[];
    private current: number;
    private correct: number;
    private wrong: number;
    private answered: boolean;
    private counter: GameObjects.Text;
    private questionText: GameObjects.Text;
    private answerObjects: GameObjects.GameObject[];
    private streak: number;

    constructor ()
    {
        super('QuizGame');
    }

    protected setupGame ()
    {
        const { questions, questionCount } = this.settings;
        this.round = Utils.Array.Shuffle([...questions]).slice(0, questionCount);
        this.current = 0;
        this.correct = 0;
        this.wrong = 0;
        this.answered = true;
        this.answerObjects = [];
        this.streak = 0;
        this.createJokers();

        this.counter = this.add.text(GAME_WIDTH / 2, 370, '', chalkStyle(52, { color: COLORS.accent })).setOrigin(0.5);
        createPanel(this, GAME_WIDTH / 2, 640, 960, 380);
        this.questionText = this.add.text(GAME_WIDTH / 2, 640, '', textStyle(62, {
            fontStyle: '700', wordWrap: { width: 860, useAdvancedWrap: true }
        })).setOrigin(0.5);

        this.setLeftPill(`⏱ ${this.settings.secondsPerQuestion}`);
        this.setRightPill(STORY.ui.quizCounter(0, this.settings.correctToWin));
        this.showQuestion();
    }

    protected startGame ()
    {
        this.answered = false;
        this.startTimer(this.settings.secondsPerQuestion);
    }

    private showQuestion ()
    {
        const question = this.round[this.current];
        this.counter.setText(STORY.ui.quizQuestion(this.current + 1, this.round.length));
        this.questionText.setText(question.q);
        // Long questions shrink to fit the card
        this.questionText.setFontSize(62);
        for (let size = 62; this.questionText.height > 320 && size > 36; size -= 4) this.questionText.setFontSize(size);

        for (const obj of this.answerObjects) obj.destroy();
        this.answerObjects = [];

        const options = Utils.Array.Shuffle(question.options.map((text, i) => ({ text, correct: i === question.answer })));
        options.forEach((option, i) =>
        {
            const y = ANSWER_TOP + i * ANSWER_STEP;
            const button = createButton(this, GAME_WIDTH / 2, y, option.text, () => this.onAnswer(option.correct, y), {
                width: ANSWER_W, height: ANSWER_H, fontSize: 56,
                color: COLORS.secondary, shade: COLORS.secondaryDark
            }).setAlpha(0);
            button.setData('correct', option.correct).setData('y', y);
            this.tweens.add({ targets: button, alpha: 1, duration: 200, delay: i * 60 });
            this.answerObjects.push(button);
        });
    }

    private createJokers ()
    {
        const { fiftyFifty, extraTime } = this.settings;
        const jokers: [string, () => boolean][] = [];
        if (fiftyFifty) jokers.push([STORY.ui.quizFiftyFifty, () => this.useFiftyFifty()]);
        if (extraTime > 0) jokers.push([STORY.ui.quizExtraTime(extraTime), () => { this.addSeconds(extraTime); return true; }]);

        const width = 420, spacing = 470;
        jokers.forEach(([label, use], i) =>
        {
            const x = GAME_WIDTH / 2 + (i - (jokers.length - 1) / 2) * spacing;
            const button = createButton(this, x, JOKER_Y, label, () =>
            {
                if (!this.isPlaying || this.answered || !use()) return;
                sfx.secret();
                button.disableInteractive();
                this.tweens.add({ targets: button, alpha: 0.35, scale: 0.92, duration: 200 });
            }, { width, height: 120, fontSize: 48, color: COLORS.accent, shade: '#d9a21b', textColor: COLORS.ink });
        });
    }

    /** Fades out two wrong answers of the current question. */
    private useFiftyFifty ()
    {
        const wrong = Utils.Array.Shuffle(this.answerObjects.filter(obj =>
            obj instanceof GameObjects.Container && obj.getData('correct') === false));
        for (const button of wrong.slice(0, 2) as GameObjects.Container[])
        {
            button.disableInteractive();
            this.tweens.add({ targets: button, alpha: 0.15, duration: 250 });
        }
        return wrong.length > 0;
    }

    protected onTimeUp ()
    {
        this.onAnswer(false);
    }

    /** `y` is the tapped button, undefined when the time ran out. */
    private onAnswer (isCorrect: boolean, y?: number)
    {
        if (!this.isPlaying || this.answered) return;
        this.answered = true;
        this.stopTimer();

        // Mark the right answer green, and the tapped wrong one red
        for (const obj of [...this.answerObjects])
        {
            const button = obj as GameObjects.Container;
            const by = button.getData('y') as number;
            if (button.getData('correct')) this.markAnswer(by, COLORS.success, '✓');
            else if (by === y) this.markAnswer(by, COLORS.danger, '✗');
        }

        if (isCorrect)
        {
            this.correct++;
            this.streak++;
            sfx.good();
            vibrate(20);
            burst(this, GAME_WIDTH / 2, y ?? 0, COLORS.success, 10);
            if (this.streak >= this.settings.streakFrom)
            {
                floatText(this, GAME_WIDTH / 2, 840, STORY.ui.quizStreak(this.streak), COLORS.accent, 64);
            }
        }
        else
        {
            this.wrong++;
            this.streak = 0;
            sfx.bad();
            vibrate(120);
        }
        this.setRightPill(STORY.ui.quizCounter(this.correct, this.settings.correctToWin));

        this.time.delayedCall(1300, () =>
        {
            if (!this.isPlaying) return;
            if (this.correct >= this.settings.correctToWin) return this.win();
            if (this.wrong > this.round.length - this.settings.correctToWin) return this.lose(STORY.ui.quizLost);

            this.current++;
            this.showQuestion();
            this.answered = false;
            this.startTimer(this.settings.secondsPerQuestion);
        });
    }

    private markAnswer (y: number, color: string, icon: string)
    {
        const g = this.add.graphics();
        g.lineStyle(10, toNum(color), 1).strokeRoundedRect(GAME_WIDTH / 2 - ANSWER_W / 2 - 8, y - ANSWER_H / 2 - 8, ANSWER_W + 16, ANSWER_H + 28, 46);
        const mark = this.add.text(GAME_WIDTH / 2 + ANSWER_W / 2 - 60, y, icon, textStyle(70, {
            fontStyle: '700', color: '#ffffff', stroke: color, strokeThickness: 12
        })).setOrigin(0.5);
        this.answerObjects.push(g, mark);
    }
}
