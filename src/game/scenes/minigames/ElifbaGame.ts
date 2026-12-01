import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, FONTS, GAME_WIDTH, textStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, createPanel, floatText, pick, shuffled } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface OttomanLetter
{
    char: string;
    name: string;
    /** Modern Turkish sound(s) it stands for. */
    sound: string;
    /** Letters in the same group look alike (only dots differ); they are used as tricky wrong answers. */
    group: string;
    /** Joins the next letter (false for ا د ذ ر ز ژ و). */
    joins: boolean;
}

export interface ElifbaSettings
{
    letters: OttomanLetter[];
    /** Questions per stage: 1 isolated letters, 2 letters inside a word (joined forms), 3 sound → letter. */
    perStage: [number, number, number];
    lives: number;
}

const ZWJ = '‍';
const BTN_TOP = 1060;

/** Learn the Ottoman alphabet: name the letter, recognise its joined forms, then find it from its sound. */
export class ElifbaGame extends BaseMinigame<ElifbaSettings>
{
    private stage: number;
    private asked: number;
    private lives: number;
    private busy: boolean;
    private prompt: GameObjects.Text;
    private big: GameObjects.Text;
    private sub: GameObjects.Text;
    private buttons: GameObjects.Container[];
    private queue: OttomanLetter[];

    constructor ()
    {
        super('ElifbaGame');
    }

    protected setupGame ()
    {
        this.stage = 0;
        this.lives = this.settings.lives;
        this.busy = true;
        this.buttons = [];
        createPanel(this, GAME_WIDTH / 2, 680, 900, 560);
        this.prompt = this.add.text(GAME_WIDTH / 2, 460, '', textStyle(44, { color: COLORS.inkSoft, fontStyle: '700' })).setOrigin(0.5);
        this.big = this.add.text(GAME_WIDTH / 2, 690, '', textStyle(230, { fontFamily: FONTS.ottoman, fontStyle: 'normal', padding: { x: 30, y: 60 } }))
            .setOrigin(0.5);
        this.sub = this.add.text(GAME_WIDTH / 2, 900, '', textStyle(40, { color: COLORS.inkSoft })).setOrigin(0.5);
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private async beginStage ()
    {
        this.busy = true;
        this.asked = 0;
        this.setLeftPill(GT.stageShort(this.stage + 1, 3));
        const letters = this.stage === 1 ? this.settings.letters.filter(l => l.joins) : this.settings.letters;
        this.queue = shuffled(letters);
        await this.banner(GT.elifbaStages[this.stage]);
        if (!this.isPlaying) return;
        this.ask();
    }

    private ask ()
    {
        for (const b of this.buttons) b.destroy();
        const letter = this.queue[this.asked % this.queue.length];
        // Wrong answers: look-alike letters first, then any others
        const lookAlikes = shuffled(this.settings.letters.filter(l => l.group === letter.group && l !== letter));
        const others = shuffled(this.settings.letters.filter(l => l.group !== letter.group));
        const options = shuffled([letter, ...[...lookAlikes.slice(0, 2), ...others].slice(0, 3)]);
        const total = this.settings.perStage[this.stage];
        this.sub.setText(GT.score(this.asked + 1, total));

        if (this.stage < 2)
        {
            this.prompt.setText(this.stage === 0 ? GT.elifbaWhich : GT.elifbaWhichJoined);
            let shown = letter.char;
            if (this.stage === 1)
            {
                // Initial, medial or final form, drawn with zero-width joiners
                const form = pick(['initial', 'medial', 'final']);
                shown = form === 'initial' ? letter.char + ZWJ : form === 'medial' ? ZWJ + letter.char + ZWJ : ZWJ + letter.char;
            }
            this.big.setText(shown).setFontSize(230);
            this.buttons = options.map((opt, i) => this.optionButton(i, `${opt.name}  (${opt.sound})`, opt === letter, false));
        }
        else
        {
            this.prompt.setText(GT.elifbaFind);
            this.big.setText(`${letter.name}\n(${letter.sound})`).setFontSize(90).setFontFamily(FONTS.ui);
            this.buttons = options.map((opt, i) => this.optionButton(i, opt.char, opt === letter, true));
        }
        if (this.stage < 2) this.big.setFontFamily(FONTS.ottoman);
        this.busy = false;
    }

    private optionButton (i: number, label: string, correct: boolean, ottoman: boolean)
    {
        const x = GAME_WIDTH / 2 + (i % 2 ? 1 : -1) * 232;
        const y = BTN_TOP + Math.floor(i / 2) * 230 + 100;
        const button = createButton(this, x, y, label, () => this.answer(button, correct), {
            width: 444, height: 190, fontSize: ottoman ? 110 : 48, color: COLORS.secondary, shade: COLORS.secondaryDark
        });
        if (ottoman) (button.list[1] as GameObjects.Text).setFontFamily(FONTS.ottoman).setFontStyle('normal').setPadding(10, 30, 10, 30);
        button.setData('correct', correct);
        return button;
    }

    private answer (button: GameObjects.Container, correct: boolean)
    {
        if (!this.isPlaying || this.busy) return;
        this.busy = true;
        const mark = (b: GameObjects.Container, color: string) =>
        {
            const g = this.add.graphics();
            g.lineStyle(12, toNum(color), 1).strokeRoundedRect(-230, -100, 460, 210, 44);
            b.add(g);
        };
        if (correct)
        {
            sfx.good();
            vibrate(10);
            mark(button, COLORS.success);
            burst(this, button.x, button.y, COLORS.success, 10);
        }
        else
        {
            sfx.bad();
            vibrate(120);
            mark(button, COLORS.danger);
            const right = this.buttons.find(b => b.getData('correct'));
            if (right) mark(right, COLORS.success);
            this.lives--;
            this.setRightPill(GT.lives(this.lives, this.settings.lives));
            floatText(this, GAME_WIDTH / 2, 960, GT.wrong, COLORS.danger);
            if (this.lives <= 0) { this.time.delayedCall(900, () => this.lose(GT.outOfLives)); return; }
        }
        this.time.delayedCall(correct ? 600 : 1300, () =>
        {
            if (!this.isPlaying) return;
            this.asked++;
            if (this.asked < this.settings.perStage[this.stage]) { this.ask(); return; }
            this.stage++;
            if (this.stage >= 3) { this.win(); return; }
            for (const b of this.buttons) b.destroy();
            this.buttons = [];
            void this.beginStage();
        });
    }
}

