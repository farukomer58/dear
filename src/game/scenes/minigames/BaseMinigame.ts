import { GameObjects, Scene, Time } from 'phaser';
import { ARCADE_GAMES, ARCADE_UI, arcadeGame } from '../../config/arcade';
import type { AssetKey } from '../../config/assets';
import { STORY } from '../../config/story';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, chalkStyle, textStyle } from '../../config/theme';
import { arcadeProgress, progress } from '../../systems/progress';
import { sfx, vibrate } from '../../systems/sfx';
import {
    addAsset, confetti, createButton, createIconButton, createOverlay, createPanel, createPill, enterScene, goTo
} from '../../ui/widgets';

/** Story lessons pass `levelIndex`; the arcade (Oyun Salonu) passes `arcadeId` instead. */
export interface MinigameData
{
    levelIndex?: number;
    arcadeId?: string;
}

/** What the shell needs to know about the game being played, from a story level or an arcade entry. */
export interface GameInfo
{
    title: string;
    howToPlay: string;
    background?: AssetKey;
}

/** Play area below the HUD, for subclasses that place things at random positions. */
export const PLAY_AREA = { top: 330, bottom: GAME_HEIGHT - 120, left: 100, right: GAME_WIDTH - 100 };

/**
 * Shared shell for every challenge: background, HUD, intro card, countdown, timer and
 * win/lose screens. Winning awards the level's clue word (see systems/progress.ts).
 *
 * To create a new challenge, extend this class and implement:
 *   - setupGame(): build the board (called once per attempt, before the intro card)
 *   - startGame(): start the action (after the countdown)
 * then call `this.win()` and `this.lose(reason)` from your logic.
 * Check `this.isPlaying` in input handlers / update() so nothing happens after the end.
 *
 * Note: Phaser reuses the scene instance on retry, so reset all state in setupGame(),
 * not in field initialisers.
 */
export abstract class BaseMinigame<TSettings> extends Scene
{
    protected level: GameInfo;
    protected settings: TSettings;
    protected isPlaying = false;
    /** Set by a game to show a line (score, time...) on the win screen in the arcade. */
    protected resultNote = '';

    private storyLevelIndex = 0;
    private arcadeId?: string;
    private leftPill: GameObjects.Text;
    private rightPill: GameObjects.Text;
    private secondsLeft = 0;
    private timer?: Time.TimerEvent;

    protected abstract setupGame (): void;
    protected abstract startGame (): void;

    init (data: MinigameData)
    {
        this.arcadeId = data?.arcadeId;
        this.storyLevelIndex = data?.levelIndex ?? 0;
        const source = this.arcadeId ? arcadeGame(this.arcadeId) : undefined;
        const level = source ?? STORY.levels[this.storyLevelIndex];
        if (!source) this.arcadeId = undefined;
        this.level = level;
        this.settings = level.settings as TSettings;
        this.isPlaying = false;
        this.timer = undefined;
        this.resultNote = '';
    }

    /** True when started from the arcade menu: no clue, results go to the arcade. */
    protected get inArcade () { return this.arcadeId !== undefined; }

    private backToMenu ()
    {
        if (this.arcadeId) goTo(this, 'Arcade', { focus: this.arcadeId });
        else goTo(this, 'Classroom');
    }

    create ()
    {
        enterScene(this);
        addAsset(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, this.level.background ?? 'board-bg');
        this.buildHud();
        this.setupGame();
        this.showIntro();
    }

    // -----------------------------------------------------------------------
    // HUD
    // -----------------------------------------------------------------------

    private buildHud ()
    {
        createIconButton(this, 100, 100, '✕', () => this.backToMenu());
        const title = this.add.text(GAME_WIDTH / 2, 100, this.level.title, chalkStyle(76)).setOrigin(0.5);
        // Long titles shrink to stay clear of the close button
        if (title.width > 760) title.setScale(760 / title.width);
        this.leftPill = createPill(this, 240, 230, 340).text;
        this.rightPill = createPill(this, GAME_WIDTH - 240, 230, 340).text;
    }

    protected setLeftPill (text: string) { this.leftPill.setText(text); }
    protected setRightPill (text: string) { this.rightPill.setText(text); }

    /** Counts down in the left pill and calls onTimeUp() at zero. Calling it again restarts it. */
    protected startTimer (seconds: number)
    {
        this.stopTimer();
        this.secondsLeft = seconds;
        this.leftPill.setColor(COLORS.chalk);
        this.setLeftPill(`⏱ ${seconds}`);
        this.timer = this.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () =>
            {
                if (!this.isPlaying) return;
                this.addSeconds(-1);
            }
        });
    }

    protected stopTimer ()
    {
        this.timer?.remove();
        this.timer = undefined;
    }

    /** Adds (or with a negative value, removes) time from a running timer, e.g. as a penalty. */
    protected addSeconds (delta: number)
    {
        if (!this.timer) return;
        this.secondsLeft = Math.max(0, this.secondsLeft + delta);
        this.setLeftPill(`⏱ ${this.secondsLeft}`);
        if (this.secondsLeft <= 5)
        {
            this.leftPill.setColor(COLORS.danger);
            this.tweens.add({ targets: this.leftPill, scale: 1.25, duration: 120, yoyo: true });
            sfx.flip();
        }
        if (this.secondsLeft <= 0)
        {
            this.stopTimer();
            this.onTimeUp();
        }
    }

    /** Override to change what happens when the timer runs out. */
    protected onTimeUp ()
    {
        this.lose(STORY.ui.timeUp);
    }

    // -----------------------------------------------------------------------
    // Intro & countdown
    // -----------------------------------------------------------------------

    private showIntro ()
    {
        const { ui } = STORY;
        const overlay = createOverlay(this).setDepth(90);
        const panel = createPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 900, 900).setDepth(91);

        let clueLine: string;
        if (this.arcadeId)
        {
            const wins = arcadeProgress.wins(this.arcadeId);
            clueLine = wins ? ARCADE_UI.introWins(wins) : ARCADE_UI.introNew;
        }
        else
        {
            const known = progress.earnedClue(this.storyLevelIndex);
            clueLine = known ? ui.clueIntroKnown(known) : ui.clueIntroNew;
        }

        const title = this.add.text(0, -330, this.level.title, textStyle(80, { fontStyle: '700' })).setOrigin(0.5);
        if (title.width > 800) title.setScale(800 / title.width);

        panel.add([
            title,
            this.add.text(0, -110, this.level.howToPlay, textStyle(this.level.howToPlay.length > 150 ? 42 : 50, {
                color: COLORS.inkSoft, wordWrap: { width: 760, useAdvancedWrap: true }
            })).setOrigin(0.5),
            this.add.text(0, 120, clueLine, textStyle(42, {
                color: COLORS.primaryDark, wordWrap: { width: 760, useAdvancedWrap: true }
            })).setOrigin(0.5),
            createButton(this, 0, 320, ui.startChallenge, () =>
            {
                overlay.destroy();
                panel.destroy();
                void this.countdown();
            })
        ]);

        panel.setScale(0.85).setAlpha(0);
        this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 300, ease: 'Back.Out' });
    }

    private async countdown ()
    {
        for (const word of STORY.ui.countdown)
        {
            const text = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, word, chalkStyle(150, { color: COLORS.accent }))
                .setOrigin(0.5).setDepth(80).setScale(0.5);
            sfx.tap();
            await new Promise<void>(resolve => this.tweens.add({
                targets: text, scale: 1.2, alpha: { from: 1, to: 0 }, duration: 650, ease: 'Cubic.Out',
                onComplete: () => { text.destroy(); resolve(); }
            }));
        }
        this.isPlaying = true;
        this.startGame();
    }

    // -----------------------------------------------------------------------
    // Win, lose
    // -----------------------------------------------------------------------

    protected win ()
    {
        if (!this.endGame()) return;
        sfx.win();
        confetti(this);

        if (this.arcadeId)
        {
            const id = this.arcadeId;
            arcadeProgress.recordWin(id);
            const next = ARCADE_GAMES[(ARCADE_GAMES.findIndex(g => g.id === id) + 1) % ARCADE_GAMES.length];
            this.showResult(ARCADE_UI.winTitle, this.resultNote || ARCADE_UI.winMessage, [
                [ARCADE_UI.nextGame(next.emoji), () => goTo(this, next.scene, { arcadeId: next.id })],
                [ARCADE_UI.playAgain, () => this.retry()],
                [ARCADE_UI.backToArcade, () => this.backToMenu()]
            ]);
            return;
        }

        progress.completeLevel(this.storyLevelIndex);

        const word = progress.earnedClue(this.storyLevelIndex);
        this.showResult(STORY.ui.winTitle, word ? STORY.ui.winMessage(word) : '', [
            [STORY.ui.continue, () => goTo(this, 'Classroom', { celebrate: true })]
        ]);
    }

    protected lose (reason: string)
    {
        if (!this.endGame()) return;
        sfx.lose();
        vibrate(200);
        this.cameras.main.shake(250, 0.008);
        this.showResult(reason, this.arcadeId ? (this.resultNote || ARCADE_UI.loseMessage) : STORY.ui.loseMessage, [
            [STORY.ui.tryAgain, () => this.retry()],
            [this.arcadeId ? ARCADE_UI.backToArcade : STORY.ui.backToClass, () => this.backToMenu()]
        ]);
    }

    /** Stops gameplay and all timers. Returns false if the game had already ended. */
    private endGame ()
    {
        if (!this.isPlaying) return false;
        this.isPlaying = false;
        this.timer = undefined;
        this.time.removeAllEvents();
        return true;
    }

    private retry ()
    {
        goTo(this, this.scene.key, { levelIndex: this.storyLevelIndex, arcadeId: this.arcadeId });
    }

    /** Big text in the middle of the screen, e.g. "Seviye 2". Resolves when it has faded. */
    protected banner (message: string, color: string = COLORS.accent, ms = 1100)
    {
        const text = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, message, chalkStyle(120, {
            color, stroke: COLORS.ink, strokeThickness: 10, wordWrap: { width: 980, useAdvancedWrap: true }
        })).setOrigin(0.5).setDepth(85).setScale(0.4).setAlpha(0);
        if (text.width > 980) text.setScale(980 / text.width);
        const scale = text.scale;
        sfx.secret();
        return new Promise<void>(resolve =>
        {
            this.tweens.add({ targets: text, scale: Math.max(scale, 1), alpha: 1, duration: 260, ease: 'Back.Out' });
            this.tweens.add({
                targets: text, alpha: 0, delay: ms - 250, duration: 250,
                onComplete: () => { text.destroy(); resolve(); }
            });
        });
    }

    private showResult (title: string, message: string, actions: [string, () => void][])
    {
        const overlay = createOverlay(this, 0).setDepth(100);
        this.tweens.add({ targets: overlay, fillAlpha: 0.65, duration: 300 });

        const h = 520 + actions.length * 170;
        const panel = createPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 900, h).setDepth(101);
        panel.add([
            this.add.text(0, -h / 2 + 110, title, textStyle(76, { fontStyle: '700' })).setOrigin(0.5),
            this.add.text(0, -h / 2 + 300, message, textStyle(56, {
                color: COLORS.primaryDark, wordWrap: { width: 760, useAdvancedWrap: true }
            })).setOrigin(0.5)
        ]);

        actions.forEach(([label, onClick], i) =>
        {
            const secondary = i > 0;
            panel.add(createButton(this, 0, h / 2 - (actions.length - i) * 170 + 30, label, onClick, secondary
                ? { color: COLORS.secondary, shade: COLORS.secondaryDark, width: 560, height: 130, fontSize: 52 }
                : {}));
        });

        panel.setScale(0.85).setAlpha(0);
        this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 350, delay: 200, ease: 'Back.Out' });
    }
}
