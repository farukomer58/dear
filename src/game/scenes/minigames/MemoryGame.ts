import { GameObjects, Utils } from 'phaser';
import type { AssetKey } from '../../config/assets';
import { STORY } from '../../config/story';
import { COLORS, GAME_WIDTH } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { addAsset, burst, floatText } from '../../ui/widgets';
import { BaseMinigame, PLAY_AREA } from './BaseMinigame';

export interface MemorySettings
{
    /** Card faces (texture keys), one pair each. 8 faces with 4 columns gives a 4x4 grid. */
    faces: AssetKey[];
    columns: number;
    /** Seconds to find all pairs. */
    timeLimit: number;
    /** All cards are shown face up this long (ms) before the timer starts. 0 = no peek. */
    previewMs: number;
    /** Seconds added for every match made right after another match (2nd, 3rd... in a row). */
    comboBonus: number;
    /** After every N matches the remaining cards swap places. 0 = never. */
    shuffleEvery: number;
}

interface Card
{
    face: AssetKey;
    container: GameObjects.Container;
    back: GameObjects.Image;
    front: GameObjects.Container;
    open: boolean;
    matched: boolean;
}

/**
 * Pairs game with a twist: a short peek at the start, bonus time for back-to-back matches,
 * and the remaining cards shuffle every few matches so memory alone isn't enough.
 */
export class MemoryGame extends BaseMinigame<MemorySettings>
{
    private cards: Card[];
    private picked: Card[];
    private matches: number;
    private totalPairs: number;
    private streak: number;
    /** Blocks taps during the peek and while cards shuffle. */
    private locked: boolean;

    constructor ()
    {
        super('MemoryGame');
    }

    protected setupGame ()
    {
        const faces: AssetKey[] = [...this.settings.faces];
        const deck = Utils.Array.Shuffle([...faces, ...faces]);
        this.cards = [];
        this.picked = [];
        this.matches = 0;
        this.streak = 0;
        this.locked = true;
        this.totalPairs = faces.length;

        const { columns } = this.settings;
        const rows = Math.ceil(deck.length / columns);
        const gap = 24;
        const areaW = GAME_WIDTH - 120;
        const areaH = PLAY_AREA.bottom - PLAY_AREA.top - 40;
        const size = Math.min(230, (areaW - gap * (columns - 1)) / columns, (areaH - gap * (rows - 1)) / rows);
        const startX = GAME_WIDTH / 2 - ((columns - 1) * (size + gap)) / 2;
        const startY = (PLAY_AREA.top + PLAY_AREA.bottom) / 2 - ((rows - 1) * (size + gap)) / 2 + 20;

        deck.forEach((face, i) =>
        {
            const x = startX + (i % columns) * (size + gap);
            const y = startY + Math.floor(i / columns) * (size + gap);

            const back = addAsset(this, 0, 0, 'card-back').setDisplaySize(size, size);
            const front = this.add.container(0, 0, [
                addAsset(this, 0, 0, 'card-front').setDisplaySize(size, size),
                addAsset(this, 0, 0, face).setDisplaySize(size * 0.62, size * 0.62)
            ]).setVisible(false);

            const container = this.add.container(x, y, [back, front]).setSize(size, size).setScale(0);
            const card: Card = { face, container, back, front, open: false, matched: false };
            container.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onCardTap(card));
            this.cards.push(card);

            this.tweens.add({ targets: container, scale: 1, duration: 250, delay: 300 + i * 30, ease: 'Back.Out' });
        });

        this.setRightPill(`0 / ${this.totalPairs}`);
        this.setLeftPill(`⏱ ${this.settings.timeLimit}`);
    }

    protected startGame ()
    {
        const { previewMs, timeLimit } = this.settings;
        const begin = () =>
        {
            this.locked = false;
            this.startTimer(timeLimit);
        };
        if (previewMs <= 0) return begin();

        floatText(this, GAME_WIDTH / 2, PLAY_AREA.top + 170, STORY.ui.memoryPeek, COLORS.accent, 60);
        for (const card of this.cards) this.flip(card, true);
        this.time.delayedCall(previewMs, () =>
        {
            for (const card of this.cards) this.flip(card, false);
            this.time.delayedCall(250, begin);
        });
    }

    private onCardTap (card: Card)
    {
        if (!this.isPlaying || this.locked || card.open || card.matched || this.picked.length >= 2) return;

        this.flip(card, true);
        this.picked.push(card);
        if (this.picked.length < 2) return;

        const [a, b] = this.picked;
        if (a.face === b.face)
        {
            this.time.delayedCall(300, () => this.onMatch(a, b));
        }
        else
        {
            this.streak = 0;
            this.time.delayedCall(800, () =>
            {
                this.flip(a, false);
                this.flip(b, false);
                this.picked = [];
            });
        }
    }

    private onMatch (a: Card, b: Card)
    {
        this.picked = [];
        this.matches++;
        a.matched = b.matched = true;
        sfx.good();
        vibrate(20);
        this.setRightPill(`${this.matches} / ${this.totalPairs}`);

        for (const card of [a, b])
        {
            this.tweens.add({ targets: card.container, scale: 1.12, duration: 120, yoyo: true });
            burst(this, card.container.x, card.container.y, undefined, 6);
        }

        this.streak++;
        const { comboBonus, shuffleEvery } = this.settings;
        if (this.streak >= 2 && comboBonus > 0)
        {
            this.addSeconds(comboBonus);
            sfx.coin();
            floatText(this, (a.container.x + b.container.x) / 2, (a.container.y + b.container.y) / 2,
                STORY.ui.memoryCombo(this.streak, comboBonus), COLORS.accent, 54);
        }

        if (this.matches === this.totalPairs) this.time.delayedCall(500, () => this.win());
        else if (shuffleEvery > 0 && this.matches % shuffleEvery === 0 && this.totalPairs - this.matches >= 2)
        {
            this.time.delayedCall(450, () => this.shuffleRemaining());
        }
    }

    /** The unmatched cards wobble, then fly to each other's places. */
    private shuffleRemaining ()
    {
        if (!this.isPlaying) return;
        this.locked = true;
        floatText(this, GAME_WIDTH / 2, PLAY_AREA.top + 170, STORY.ui.memoryShuffle, COLORS.primary, 60);
        sfx.secret();

        const remaining = this.cards.filter(c => !c.matched);
        const spots = Utils.Array.Shuffle(remaining.map(c => ({ x: c.container.x, y: c.container.y })));
        remaining.forEach((card, i) =>
        {
            this.tweens.chain({
                targets: card.container,
                tweens: [
                    { angle: { from: -6, to: 6 }, duration: 70, yoyo: true, repeat: 3 },
                    { angle: 0, scale: 0.8, duration: 120 },
                    { x: spots[i].x, y: spots[i].y, duration: 420, ease: 'Cubic.InOut' },
                    { scale: 1, duration: 140, ease: 'Back.Out' }
                ]
            });
        });
        this.time.delayedCall(1100, () => { this.locked = false; });
    }

    private flip (card: Card, open: boolean)
    {
        card.open = open;
        sfx.flip();
        this.tweens.chain({
            targets: card.container,
            tweens: [
                {
                    scaleX: 0, duration: 110, ease: 'Sine.In',
                    onComplete: () => { card.front.setVisible(open); card.back.setVisible(!open); }
                },
                { scaleX: 1, duration: 110, ease: 'Sine.Out' }
            ]
        });
    }
}
