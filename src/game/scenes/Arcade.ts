import { GameObjects, Input, Scene } from 'phaser';
import { ARCADE_GAMES, ARCADE_UI, CATEGORIES, type ArcadeDef, type CategoryId } from '../config/arcade';
import { CATEGORY_COLORS, COLORS, GAME_HEIGHT, GAME_WIDTH, chalkStyle, textStyle, toNum } from '../config/theme';
import { arcadeProgress } from '../systems/progress';
import { sfx } from '../systems/sfx';
import { addAsset, createButton, createIconButton, createMuteButton, emojiText, enterScene, goTo } from '../ui/widgets';

const HEADER_H = 480;
const COLS = 2;
const CARD_W = 480;
const CARD_H = 250;
const GAP = 30;
const TOP = HEADER_H + 40;
/** Finger travel (px) after which a touch counts as scrolling instead of a tap. */
const DRAG_SLOP = 22;

/** Remembered while the game runs, so coming back from a game keeps the chosen tab. */
let lastCategory: CategoryId | 'all' = 'all';

/**
 * Oyun Salonu: every minigame as a card in a scrollable grid, filtered by category.
 * The header stays fixed (scroll factor 0); the cards scroll with the camera.
 */
export class Arcade extends Scene
{
    private cards: { game: ArcadeDef; x: number; y: number; box: GameObjects.Container }[];
    private chips: { id: CategoryId | 'all'; button: GameObjects.Container }[];
    private maxScroll: number;
    private velocity: number;
    private drag?: { startY: number; lastY: number; lastT: number; moved: number };
    private focus?: string;

    constructor ()
    {
        super('Arcade');
    }

    init (data: { focus?: string })
    {
        this.focus = data?.focus;
        this.cards = [];
        this.chips = [];
        this.velocity = 0;
        this.drag = undefined;
    }

    create ()
    {
        enterScene(this);
        addAsset(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 'board-bg').setScrollFactor(0);
        this.buildHeader();
        this.showCategory(lastCategory, this.focus);
        this.setupScrolling();
    }

    private buildHeader ()
    {
        const fixed = (obj: GameObjects.GameObject & { setScrollFactor: (n: number) => unknown; setDepth: (n: number) => unknown }, depth = 52) =>
        {
            obj.setScrollFactor(0);
            obj.setDepth(depth);
            return obj;
        };
        const bg = this.add.graphics();
        bg.fillStyle(toNum(COLORS.board), 1).fillRect(0, 0, GAME_WIDTH, HEADER_H);
        bg.fillStyle(0x000000, 0.25).fillRect(0, HEADER_H, GAME_WIDTH, 10);
        fixed(bg, 50);

        fixed(createIconButton(this, 100, 100, '‹', () => goTo(this, 'Title')));
        fixed(createMuteButton(this, GAME_WIDTH - 100, 100));
        fixed(this.add.text(GAME_WIDTH / 2, 90, ARCADE_UI.title, chalkStyle(84, { color: COLORS.accent })).setOrigin(0.5));
        fixed(this.add.text(GAME_WIDTH / 2, 175, ARCADE_UI.wonCounter(arcadeProgress.wonCount, ARCADE_GAMES.length), textStyle(40, {
            color: COLORS.chalk, fontStyle: '700'
        })).setOrigin(0.5));

        // Category chips in two rows
        const rows = [CATEGORIES.slice(0, 4), CATEGORIES.slice(4)];
        rows.forEach((row, r) =>
        {
            const w = 236, gap = 16;
            row.forEach((cat, i) =>
            {
                const x = GAME_WIDTH / 2 + (i - (row.length - 1) / 2) * (w + gap);
                const color = cat.id === 'all' ? COLORS.chalk : CATEGORY_COLORS[cat.id];
                const button = createButton(this, x, 290 + r * 110, cat.label, () => this.showCategory(cat.id), {
                    width: w, height: 88, fontSize: 38, radius: 44, color, shade: '#1d3a32', textColor: COLORS.ink
                });
                fixed(button);
                this.chips.push({ id: cat.id, button });
            });
        });
    }

    private showCategory (id: CategoryId | 'all', focus?: string)
    {
        lastCategory = id;
        for (const chip of this.chips) chip.button.setAlpha(chip.id === id ? 1 : 0.55).setScale(chip.id === id ? 1.04 : 0.96);
        for (const card of this.cards) card.box.destroy();

        const games = ARCADE_GAMES.filter(g => id === 'all' || g.category === id);
        const left = (GAME_WIDTH - (COLS * CARD_W + (COLS - 1) * GAP)) / 2 + CARD_W / 2;
        this.cards = games.map((game, i) =>
        {
            const x = left + (i % COLS) * (CARD_W + GAP);
            const y = TOP + Math.floor(i / COLS) * (CARD_H + GAP) + CARD_H / 2;
            return { game, x, y, box: this.buildCard(game, x, y, ARCADE_GAMES.indexOf(game) + 1) };
        });

        const rows = Math.ceil(games.length / COLS);
        this.maxScroll = Math.max(0, TOP + rows * (CARD_H + GAP) + 80 - GAME_HEIGHT);
        const target = focus ? this.cards.find(c => c.game.id === focus) : undefined;
        this.cameras.main.scrollY = target ? Math.min(this.maxScroll, Math.max(0, target.y - GAME_HEIGHT / 2)) : 0;
        this.velocity = 0;
    }

    private buildCard (game: ArcadeDef, x: number, y: number, number: number)
    {
        const accent = CATEGORY_COLORS[game.category];
        const wins = arcadeProgress.wins(game.id);
        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.3).fillRoundedRect(-CARD_W / 2 + 4, -CARD_H / 2 + 12, CARD_W, CARD_H, 36);
        g.fillStyle(toNum(COLORS.paper), 1).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 36);
        g.fillStyle(toNum(accent), 1).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, 150, CARD_H, { tl: 36, bl: 36, tr: 0, br: 0 });
        if (wins) g.lineStyle(8, toNum(COLORS.success), 1).strokeRoundedRect(-CARD_W / 2 + 4, -CARD_H / 2 + 4, CARD_W - 8, CARD_H - 8, 34);

        const title = this.add.text(-CARD_W / 2 + 175, -18, game.title, textStyle(44, {
            fontStyle: '700', align: 'left', wordWrap: { width: 280, useAdvancedWrap: true }
        })).setOrigin(0, 0.5);
        if (title.height > 150) title.setScale(150 / title.height);

        const parts: GameObjects.GameObject[] = [
            g,
            emojiText(this, -CARD_W / 2 + 75, -6, game.emoji, 84),
            title,
            this.add.text(-CARD_W / 2 + 175, CARD_H / 2 - 42, `#${number}  ${CATEGORIES.find(c => c.id === game.category)?.label ?? ''}`, textStyle(30, {
                color: COLORS.inkSoft
            })).setOrigin(0, 0.5)
        ];
        if (wins) parts.push(this.add.text(CARD_W / 2 - 40, -CARD_H / 2 + 40, '✓', textStyle(52, { fontStyle: '700', color: COLORS.success })).setOrigin(0.5));
        return this.add.container(x, y, parts).setSize(CARD_W, CARD_H);
    }

    // -----------------------------------------------------------------------
    // Drag to scroll (with a little momentum), tap to open
    // -----------------------------------------------------------------------

    private setupScrolling ()
    {
        const cam = this.cameras.main;
        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            if (p.y < HEADER_H) return;
            this.drag = { startY: p.y, lastY: p.y, lastT: this.time.now, moved: 0 };
            this.velocity = 0;
        });
        this.input.on('pointermove', (p: Input.Pointer) =>
        {
            if (!this.drag || !p.isDown) return;
            const dy = p.y - this.drag.lastY;
            const dt = Math.max(1, this.time.now - this.drag.lastT);
            this.drag.moved = Math.max(this.drag.moved, Math.abs(p.y - this.drag.startY));
            cam.scrollY = Math.min(this.maxScroll, Math.max(0, cam.scrollY - dy));
            this.velocity = -dy / dt * 1000;
            this.drag.lastY = p.y;
            this.drag.lastT = this.time.now;
        });
        this.input.on('pointerup', (p: Input.Pointer) =>
        {
            const drag = this.drag;
            this.drag = undefined;
            if (!drag) return;
            if (drag.moved > DRAG_SLOP) return;
            this.velocity = 0;
            const wx = p.x, wy = p.y + cam.scrollY;
            const card = this.cards.find(c => Math.abs(wx - c.x) < CARD_W / 2 && Math.abs(wy - c.y) < CARD_H / 2);
            if (!card) return;
            sfx.tap();
            this.tweens.add({ targets: card.box, scale: 0.95, duration: 80, yoyo: true });
            goTo(this, card.game.scene, { arcadeId: card.game.id });
        });
        // Mouse wheel for desktop testing
        this.input.on('wheel', (_p: Input.Pointer, _o: unknown, _dx: number, dy: number) =>
        {
            cam.scrollY = Math.min(this.maxScroll, Math.max(0, cam.scrollY + dy));
        });
    }

    update (_time: number, delta: number)
    {
        if (this.drag || Math.abs(this.velocity) < 5) return;
        const cam = this.cameras.main;
        cam.scrollY = Math.min(this.maxScroll, Math.max(0, cam.scrollY + this.velocity * delta / 1000));
        this.velocity *= Math.pow(0.05, delta / 1000);
        if (cam.scrollY <= 0 || cam.scrollY >= this.maxScroll) this.velocity = 0;
    }
}
