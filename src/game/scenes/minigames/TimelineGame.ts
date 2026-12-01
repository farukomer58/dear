import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, textStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createTile, floatText, shake, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface TimelineEvent
{
    text: string;
    year: number;
}

export interface TimelineSettings
{
    events: TimelineEvent[];
    /** Rounds, and cards to sort per round. */
    rounds: number;
    perRound: number[];
    lives: number;
}

interface Card { tile: Tile; event: TimelineEvent; done: boolean; year: GameObjects.Text }

const TOP = 520;
const CARD_H = 165;
const STEP = 185;

/** Put historical events in order: tap them from the oldest to the newest. */
export class TimelineGame extends BaseMinigame<TimelineSettings>
{
    private round: number;
    private lives: number;
    private cards: Card[];
    private next: number;
    private order: TimelineEvent[];
    private pool: TimelineEvent[];
    private busy: boolean;

    constructor ()
    {
        super('TimelineGame');
    }

    protected setupGame ()
    {
        this.round = 0;
        this.lives = this.settings.lives;
        this.cards = [];
        this.busy = true;
        this.pool = shuffled(this.settings.events);
        this.add.text(GAME_WIDTH / 2, 410, GT.timelineHelp, chalkStyle(46, { color: COLORS.accent })).setOrigin(0.5);
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
    }

    protected startGame ()
    {
        void this.beginRound();
    }

    private async beginRound ()
    {
        this.busy = true;
        for (const c of this.cards) { c.tile.box.destroy(); c.year.destroy(); }
        this.setLeftPill(GT.stageShort(this.round + 1, this.settings.rounds));
        await this.banner(GT.stage(this.round + 1, this.settings.rounds));
        if (!this.isPlaying) return;

        // Events with different years, taken from a shuffled pool so rounds don't repeat
        const count = this.settings.perRound[this.round] ?? 5;
        const chosen: TimelineEvent[] = [];
        while (chosen.length < count)
        {
            if (!this.pool.length) this.pool = shuffled(this.settings.events);
            const e = this.pool.shift()!;
            if (!chosen.some(c => c.year === e.year || c.text === e.text)) chosen.push(e);
        }
        this.order = [...chosen].sort((a, b) => a.year - b.year);
        this.next = 0;
        const step = Math.min(STEP, 1180 / count);
        this.cards = chosen.map((event, i) =>
        {
            const y = TOP + i * step + CARD_H / 2;
            const tile = createTile(this, GAME_WIDTH / 2, y, 960, Math.min(CARD_H, step - 16), event.text, { color: COLORS.paper, fontSize: 44 });
            tile.text.setWordWrapWidth(700, true).setX(-60);
            const year = this.add.text(GAME_WIDTH / 2 + 400, y, '', textStyle(48, { fontStyle: '700', color: COLORS.success })).setOrigin(0.5).setDepth(2);
            const card: Card = { tile, event, done: false, year };
            tile.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onCard(card));
            tile.box.setX(GAME_WIDTH + 600);
            this.tweens.add({ targets: tile.box, x: GAME_WIDTH / 2, duration: 300, delay: i * 70, ease: 'Cubic.Out' });
            return card;
        });
        this.busy = false;
    }

    private onCard (card: Card)
    {
        if (!this.isPlaying || this.busy || card.done) return;
        const expected = this.order[this.next];
        if (card.event.year === expected.year)
        {
            card.done = true;
            this.next++;
            sfx.good();
            vibrate(10);
            card.tile.paint('#c8f2d8', COLORS.success);
            card.year.setText(`${this.next}. ${card.event.year}`);
            burst(this, card.tile.box.x + 400, card.tile.box.y, COLORS.success, 6);
            if (this.next >= this.order.length) this.onRoundDone();
            return;
        }
        sfx.bad();
        vibrate(150);
        shake(this, card.tile.box);
        card.tile.paint('#ffd0d0', COLORS.danger);
        this.time.delayedCall(450, () => { if (!card.done) card.tile.paint(COLORS.paper); });
        // Teach something: show the year of the card that was tapped too early
        floatText(this, card.tile.box.x, card.tile.box.y - 70, GT.timelineYear(card.event.year), COLORS.danger, 50);
        this.lives--;
        this.setRightPill(GT.lives(this.lives, this.settings.lives));
        if (this.lives <= 0) this.time.delayedCall(800, () => this.lose(GT.outOfLives));
    }

    private onRoundDone ()
    {
        this.busy = true;
        sfx.coin();
        this.round++;
        if (this.round >= this.settings.rounds) { this.time.delayedCall(1200, () => this.win()); return; }
        this.time.delayedCall(1500, () => void this.beginRound());
    }
}
