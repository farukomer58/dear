import { GT } from '../../config/gameText';
import { COLORS, FONTS, GAME_WIDTH, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createTile, floatText, shake, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface MatchPairsSettings
{
    /** [left, right] pairs, e.g. [Ottoman word, meaning]. */
    pairs: [string, string][];
    /** Pairs to match to win (new ones keep coming in). */
    goal: number;
    /** Pairs on screen at once. */
    visible: number;
    seconds: number;
    /** Seconds lost per wrong match. */
    penalty: number;
    /** 'ottoman' shows that column in Arabic script (Amiri, right to left). */
    leftFont?: 'ottoman' | 'ui';
    leftTitle: string;
    rightTitle: string;
}

interface Card { tile: Tile; side: 0 | 1; pair: number; slot: number; done: boolean }

const CARD_W = 470;
const CARD_H = 170;
const TOP = 560;
const STEP = 200;

/** Two columns: tap a card on the left and its partner on the right. Matched pairs are replaced by new ones. */
export class MatchPairsGame extends BaseMinigame<MatchPairsSettings>
{
    private deck: number[];
    private cards: Card[];
    private selected?: Card;
    private matched: number;

    constructor ()
    {
        super('MatchPairsGame');
    }

    protected setupGame ()
    {
        this.deck = shuffled([...this.settings.pairs.keys()]);
        this.cards = [];
        this.matched = 0;
        this.selected = undefined;
        this.add.text(GAME_WIDTH / 2 - CARD_W / 2 - 15, 420, this.settings.leftTitle, chalkStyle(48, { color: COLORS.accent })).setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2 + CARD_W / 2 + 15, 420, this.settings.rightTitle, chalkStyle(48, { color: COLORS.accent })).setOrigin(0.5);

        // Each slot of each column gets a pair; the right column is shuffled separately
        const first = this.deck.splice(0, this.settings.visible);
        const rightOrder = shuffled(first);
        first.forEach((pair, slot) => this.cards.push(this.makeCard(0, pair, slot)));
        rightOrder.forEach((pair, slot) => this.cards.push(this.makeCard(1, pair, slot)));
        this.setLeftPill(`⏱ ${this.settings.seconds}`);
        this.updateHud();
    }

    protected startGame ()
    {
        this.startTimer(this.settings.seconds);
    }

    private makeCard (side: 0 | 1, pair: number, slot: number): Card
    {
        const ottoman = side === 0 && this.settings.leftFont === 'ottoman';
        const x = GAME_WIDTH / 2 + (side ? 1 : -1) * (CARD_W / 2 + 15);
        const y = TOP + slot * STEP;
        const label = this.settings.pairs[pair][side];
        const tile = createTile(this, x, y, CARD_W, CARD_H, label, {
            color: COLORS.paper, fontSize: ottoman ? 84 : 46, fontFamily: ottoman ? FONTS.ottoman : undefined
        });
        if (ottoman) tile.text.setFontStyle('normal').setPadding(10, 26, 10, 26).setRTL(true);
        tile.text.setWordWrapWidth(CARD_W - 40, true).setAlign('center');
        // Long labels shrink to fit the card
        for (let size = ottoman ? 84 : 46; (tile.text.height > CARD_H - 20 || tile.text.width > CARD_W - 30) && size > 26; size -= 4) tile.text.setFontSize(size);
        const card: Card = { tile, side, pair, slot, done: false };
        tile.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onCard(card));
        tile.box.setScale(0);
        this.tweens.add({ targets: tile.box, scale: 1, duration: 200, ease: 'Back.Out' });
        return card;
    }

    private onCard (card: Card)
    {
        if (!this.isPlaying || card.done) return;
        sfx.tap();
        if (!this.selected || this.selected.side === card.side)
        {
            if (this.selected) this.selected.tile.paint(COLORS.paper);
            this.selected = card;
            card.tile.paint('#bcd8ff', COLORS.secondary);
            return;
        }
        const other = this.selected;
        this.selected = undefined;
        if (other.pair === card.pair)
        {
            this.onMatch(other, card);
            return;
        }
        sfx.bad();
        vibrate(120);
        for (const c of [other, card])
        {
            c.tile.paint('#ffd0d0', COLORS.danger);
            shake(this, c.tile.box, 10);
            this.time.delayedCall(400, () => { if (!c.done) c.tile.paint(COLORS.paper); });
        }
        floatText(this, card.tile.box.x, card.tile.box.y - 60, `-${this.settings.penalty}`, COLORS.danger);
        this.addSeconds(-this.settings.penalty);
    }

    private onMatch (a: Card, b: Card)
    {
        this.matched++;
        sfx.good();
        vibrate(15);
        for (const c of [a, b])
        {
            c.done = true;
            c.tile.paint('#c8f2d8', COLORS.success);
            burst(this, c.tile.box.x, c.tile.box.y, COLORS.success, 6);
        }
        this.updateHud();
        if (this.matched >= this.settings.goal) { this.time.delayedCall(400, () => this.win()); return; }

        this.time.delayedCall(450, () =>
        {
            if (!this.isPlaying) return;
            for (const c of [a, b])
            {
                this.tweens.add({ targets: c.tile.box, scale: 0, alpha: 0, duration: 160, onComplete: () => c.tile.box.destroy() });
                this.cards.splice(this.cards.indexOf(c), 1);
            }
            // Refill both freed slots with a new pair (the two halves land in different rows)
            if (!this.deck.length) this.deck = shuffled([...this.settings.pairs.keys()].filter(p => !this.cards.some(c => c.pair === p)));
            const next = this.deck.shift();
            if (next === undefined) return;
            this.time.delayedCall(180, () =>
            {
                if (!this.isPlaying) return;
                this.cards.push(this.makeCard(0, next, a.side === 0 ? a.slot : b.slot));
                this.cards.push(this.makeCard(1, next, a.side === 1 ? a.slot : b.slot));
            });
        });
    }

    private updateHud ()
    {
        this.setRightPill(GT.score(this.matched, this.settings.goal));
    }
}

