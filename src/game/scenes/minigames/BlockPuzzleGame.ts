import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, PALETTE, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, floatText, pick } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface BlockPuzzleSettings
{
    /** Points needed to win. 1 point per placed square, 10 × lines² per clear. */
    target: number;
}

const N = 8;
const CELL = 112;
const LEFT = (GAME_WIDTH - N * CELL) / 2;
const TOP = 470;
const TRAY_Y = 1570;
const TRAY_SCALE = 0.5;
/** While dragging, the piece floats this far above the finger so it stays visible. */
const LIFT = 230;

/** Shapes as [row, col] cells. */
const SHAPES: [number, number][][] = [
    [[0, 0]],
    [[0, 0], [0, 1]], [[0, 0], [1, 0]],
    [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]],
    [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [3, 0]],
    [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
    [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]],
    [[0, 0], [0, 1], [0, 2], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 0]]
];

interface Piece { cells: [number, number][]; color: number; box: GameObjects.Container; home: { x: number; y: number }; used: boolean }

/** Drag the pieces onto the board; full rows and columns disappear. Reach the target before you run out of space. */
export class BlockPuzzleGame extends BaseMinigame<BlockPuzzleSettings>
{
    private grid: (GameObjects.Rectangle | null)[][];
    private pieces: Piece[];
    private dragging?: Piece;
    private ghost: GameObjects.Graphics;
    private score: number;
    private info: GameObjects.Text;

    constructor ()
    {
        super('BlockPuzzleGame');
    }

    protected setupGame ()
    {
        this.grid = Array.from({ length: N }, () => Array(N).fill(null));
        this.pieces = [];
        this.score = 0;
        const bg = this.add.graphics();
        bg.fillStyle(0x000000, 0.3).fillRoundedRect(LEFT - 14, TOP - 14, N * CELL + 28, N * CELL + 28, 26);
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
        {
            bg.fillStyle(0x23403a, 1).fillRoundedRect(LEFT + c * CELL + 3, TOP + r * CELL + 3, CELL - 6, CELL - 6, 12);
        }
        this.ghost = this.add.graphics().setDepth(4);
        this.info = this.add.text(GAME_WIDTH / 2, 380, '', chalkStyle(56, { color: COLORS.accent })).setOrigin(0.5);

        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            if (!this.isPlaying) return;
            const piece = this.pieces.find(pc => !pc.used && Math.abs(p.x - pc.home.x) < 170 && Math.abs(p.y - pc.home.y) < 170);
            if (!piece) return;
            this.dragging = piece;
            piece.box.setScale(1).setDepth(10);
            this.moveDrag(p);
            sfx.tap();
        });
        this.input.on('pointermove', (p: Input.Pointer) => { if (this.dragging && p.isDown) this.moveDrag(p); });
        this.input.on('pointerup', () => this.release());
        this.deal();
        this.updateHud();
    }

    protected startGame () { /* dragging starts the game */ }

    private size (cells: [number, number][])
    {
        return [Math.max(...cells.map(([r]) => r)) + 1, Math.max(...cells.map(([, c]) => c)) + 1];
    }

    private deal ()
    {
        for (const p of this.pieces) p.box.destroy();
        this.pieces = [0, 1, 2].map(i =>
        {
            const cells = pick(SHAPES);
            const color = toNum(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
            const [h, w] = this.size(cells);
            const g = this.add.graphics();
            for (const [r, c] of cells)
            {
                g.fillStyle(color, 1).fillRoundedRect((c - w / 2) * CELL + 3, (r - h / 2) * CELL + 3, CELL - 6, CELL - 6, 14);
                g.fillStyle(0xffffff, 0.25).fillRoundedRect((c - w / 2) * CELL + 10, (r - h / 2) * CELL + 8, CELL - 20, 14, 6);
            }
            const home = { x: GAME_WIDTH / 2 + (i - 1) * 330, y: TRAY_Y };
            const box = this.add.container(home.x, home.y, [g]).setScale(0).setDepth(5);
            this.tweens.add({ targets: box, scale: TRAY_SCALE, duration: 200, delay: i * 80, ease: 'Back.Out' });
            return { cells, color, box, home, used: false };
        });
        if (!this.anyFits()) this.time.delayedCall(500, () => this.stuck());
    }

    /** Top-left grid cell the dragged piece would occupy. */
    private target (p: Piece): [number, number]
    {
        const [h, w] = this.size(p.cells);
        const c = Math.round((p.box.x - w * CELL / 2 - LEFT) / CELL);
        const r = Math.round((p.box.y - h * CELL / 2 - TOP) / CELL);
        return [r, c];
    }

    private fits (cells: [number, number][], r0: number, c0: number)
    {
        return cells.every(([r, c]) => r0 + r >= 0 && c0 + c >= 0 && r0 + r < N && c0 + c < N && !this.grid[r0 + r][c0 + c]);
    }

    private moveDrag (p: Input.Pointer)
    {
        const piece = this.dragging!;
        piece.box.setPosition(p.x, p.y - LIFT);
        const [r0, c0] = this.target(piece);
        this.ghost.clear();
        if (!this.fits(piece.cells, r0, c0)) return;
        for (const [r, c] of piece.cells)
        {
            this.ghost.fillStyle(piece.color, 0.35).fillRoundedRect(LEFT + (c0 + c) * CELL + 3, TOP + (r0 + r) * CELL + 3, CELL - 6, CELL - 6, 12);
        }
    }

    private release ()
    {
        const piece = this.dragging;
        this.dragging = undefined;
        this.ghost.clear();
        if (!piece || !this.isPlaying) return;
        const [r0, c0] = this.target(piece);
        if (!this.fits(piece.cells, r0, c0))
        {
            this.tweens.add({ targets: piece.box, x: piece.home.x, y: piece.home.y, scale: TRAY_SCALE, duration: 160 });
            piece.box.setDepth(5);
            return;
        }
        piece.used = true;
        piece.box.destroy();
        for (const [r, c] of piece.cells)
        {
            const rect = this.add.rectangle(LEFT + (c0 + c) * CELL + CELL / 2, TOP + (r0 + r) * CELL + CELL / 2, CELL - 6, CELL - 6, piece.color)
                .setStrokeStyle(4, 0xffffff, 0.25).setDepth(3);
            this.grid[r0 + r][c0 + c] = rect;
        }
        this.score += piece.cells.length;
        sfx.flip();
        vibrate(8);
        this.clearLines();
        this.updateHud();
        if (this.score >= this.settings.target) { this.time.delayedCall(500, () => this.win()); return; }
        if (this.pieces.every(pc => pc.used)) this.deal();
        else if (!this.anyFits()) this.time.delayedCall(500, () => this.stuck());
    }

    private clearLines ()
    {
        const rows = [...Array(N).keys()].filter(r => this.grid[r].every(Boolean));
        const cols = [...Array(N).keys()].filter(c => this.grid.every(row => row[c]));
        const lines = rows.length + cols.length;
        if (!lines) return;
        const cells = new Set<GameObjects.Rectangle>();
        for (const r of rows) for (let c = 0; c < N; c++) cells.add(this.grid[r][c]!);
        for (const c of cols) for (let r = 0; r < N; r++) cells.add(this.grid[r][c]!);
        for (const r of rows) for (let c = 0; c < N; c++) this.grid[r][c] = null;
        for (const c of cols) for (let r = 0; r < N; r++) this.grid[r][c] = null;
        let i = 0;
        for (const rect of cells)
        {
            this.tweens.add({ targets: rect, scale: 0, alpha: 0, duration: 220, delay: (i++ % N) * 25, onComplete: () => rect.destroy() });
        }
        const points = 10 * lines * lines;
        this.score += points;
        sfx.coin();
        vibrate(25);
        burst(this, GAME_WIDTH / 2, TOP + N * CELL / 2, COLORS.accent, 10 + lines * 6);
        floatText(this, GAME_WIDTH / 2, TOP + N * CELL / 2, lines > 1 ? GT.blockCombo(lines, points) : `+${points}`, COLORS.accent, 70);
    }

    private anyFits ()
    {
        return this.pieces.some(p => !p.used && [...Array(N * N).keys()].some(i => this.fits(p.cells, Math.floor(i / N), i % N)));
    }

    private stuck ()
    {
        if (!this.isPlaying) return;
        this.resultNote = GT.finalScore(this.score);
        this.lose(GT.blockStuck);
    }

    private updateHud ()
    {
        this.info.setText(`⭐ ${GT.score(this.score, this.settings.target)}`);
        this.setLeftPill(`⭐ ${this.score}`);
        this.setRightPill(`🎯 ${this.settings.target}`);
    }
}
