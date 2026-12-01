import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createTile, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface SudokuStage
{
    /** Box size [rows, cols]; the grid is (rows*cols) x (rows*cols): [2,2] = 4x4, [2,3] = 6x6, [3,3] = 9x9. */
    box: [number, number];
    /** Givens to remove (the puzzle always keeps exactly one solution, so fewer may be removed). */
    holes: number;
}

export interface SudokuSettings
{
    stages: SudokuStage[];
    /** Wrong numbers allowed over the whole game. */
    mistakes: number;
}

const BOARD = 980;
const TOP = 380;

/** Generates a full grid by shuffling a valid pattern. */
function makeSolution (bh: number, bw: number)
{
    const n = bh * bw;
    const pattern = (r: number, c: number) => (bw * (r % bh) + Math.floor(r / bh) + c) % n;
    const groupShuffle = (groups: number, size: number) =>
        shuffled([...Array(groups).keys()]).flatMap(g => shuffled([...Array(size).keys()]).map(i => g * size + i));
    const rows = groupShuffle(bw, bh);
    const cols = groupShuffle(bh, bw);
    const digits = shuffled([...Array(n).keys()].map(d => d + 1));
    return rows.map(r => cols.map(c => digits[pattern(r, c)]));
}

/** Counts solutions up to `limit` (backtracking on the most constrained cell). */
function countSolutions (grid: number[][], bh: number, bw: number, limit = 2): number
{
    const n = bh * bw;
    let best: [number, number, number[]] | undefined;
    for (let r = 0; r < n; r++)
    {
        for (let c = 0; c < n; c++)
        {
            if (grid[r][c]) continue;
            const used = new Set<number>();
            for (let i = 0; i < n; i++) { used.add(grid[r][i]); used.add(grid[i][c]); }
            const br = r - r % bh, bc = c - c % bw;
            for (let i = 0; i < bh; i++) for (let j = 0; j < bw; j++) used.add(grid[br + i][bc + j]);
            const options = [...Array(n).keys()].map(d => d + 1).filter(d => !used.has(d));
            if (!options.length) return 0;
            if (!best || options.length < best[2].length) best = [r, c, options];
        }
    }
    if (!best) return 1;
    let count = 0;
    const [r, c, options] = best;
    for (const d of options)
    {
        grid[r][c] = d;
        count += countSolutions(grid, bh, bw, limit - count);
        grid[r][c] = 0;
        if (count >= limit) break;
    }
    return count;
}

/** Sudoku in growing sizes: 4x4, 6x6, 9x9. Every puzzle has exactly one solution. */
export class SudokuGame extends BaseMinigame<SudokuSettings>
{
    private stageIndex: number;
    private solution: number[][];
    private puzzle: number[][];
    private cells: { tile: Tile; r: number; c: number; given: boolean; value: number }[];
    private keys: Tile[];
    private selected?: { r: number; c: number };
    private mistakes: number;
    private lines: GameObjects.Graphics;

    constructor ()
    {
        super('SudokuGame');
    }

    protected setupGame ()
    {
        this.stageIndex = 0;
        this.mistakes = 0;
        this.cells = [];
        this.keys = [];
        this.lines = this.add.graphics().setDepth(6);
        this.buildStage();
    }

    protected startGame ()
    {
        void this.banner(GT.stage(1, this.settings.stages.length));
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private buildStage ()
    {
        for (const c of this.cells) c.tile.box.destroy();
        for (const k of this.keys) k.box.destroy();
        this.selected = undefined;
        const [bh, bw] = this.stage.box;
        const n = bh * bw;
        this.solution = makeSolution(bh, bw);
        this.puzzle = this.solution.map(row => [...row]);
        let removed = 0;
        for (const i of shuffled([...Array(n * n).keys()]))
        {
            if (removed >= this.stage.holes) break;
            const r = Math.floor(i / n), c = i % n;
            const keep = this.puzzle[r][c];
            this.puzzle[r][c] = 0;
            if (countSolutions(this.puzzle.map(row => [...row]), bh, bw) !== 1) this.puzzle[r][c] = keep;
            else removed++;
        }

        const cell = BOARD / n;
        const left = (GAME_WIDTH - BOARD) / 2;
        this.cells = [];
        for (let r = 0; r < n; r++)
        {
            for (let c = 0; c < n; c++)
            {
                const given = this.puzzle[r][c] !== 0;
                const tile = createTile(this, left + c * cell + cell / 2, TOP + r * cell + cell / 2, cell - 4, cell - 4, given ? `${this.puzzle[r][c]}` : '', {
                    color: given ? '#efe4cc' : COLORS.paper, radius: 8, shade: '', fontSize: Math.round(cell * 0.55),
                    textColor: given ? COLORS.ink : COLORS.secondaryDark
                });
                const entry = { tile, r, c, given, value: this.puzzle[r][c] };
                tile.box.setInteractive().on('pointerdown', () => this.select(entry.r, entry.c));
                this.cells.push(entry);
            }
        }
        // Thick lines between the boxes
        this.lines.clear();
        this.lines.lineStyle(8, toNum(COLORS.ink), 1).strokeRect(left - 2, TOP - 2, BOARD + 4, BOARD + 4);
        for (let i = 1; i < n; i++)
        {
            if (i % bw === 0) this.lines.lineBetween(left + i * cell, TOP, left + i * cell, TOP + BOARD);
            if (i % bh === 0) this.lines.lineBetween(left, TOP + i * cell, left + BOARD, TOP + i * cell);
        }

        // Number pad: one key per digit, plus erase
        const keysPerRow = n <= 6 ? n + 1 : 5;
        const keyW = Math.min(170, (BOARD - (keysPerRow - 1) * 16) / keysPerRow);
        const labels = [...[...Array(n).keys()].map(d => `${d + 1}`), '⌫'];
        this.keys = labels.map((label, i) =>
        {
            const row = Math.floor(i / keysPerRow);
            const inRow = Math.min(keysPerRow, labels.length - row * keysPerRow);
            const x = GAME_WIDTH / 2 + ((i % keysPerRow) - (inRow - 1) / 2) * (keyW + 16);
            const y = TOP + BOARD + 120 + row * 150;
            const key = createTile(this, x, y, keyW, 130, label, { color: label === '⌫' ? '#efe4cc' : COLORS.accent, fontSize: 64 });
            key.box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.enter(label === '⌫' ? 0 : Number(label), key));
            return key;
        });

        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        this.updateMistakes();
        this.highlight();
    }

    private updateMistakes ()
    {
        this.setRightPill(`✗ ${this.mistakes} / ${this.settings.mistakes}`);
    }

    private select (r: number, c: number)
    {
        if (!this.isPlaying) return;
        this.selected = { r, c };
        sfx.tap();
        this.highlight();
    }

    /** Selected cell blue, its row/column/box tinted, same numbers highlighted. */
    private highlight ()
    {
        const [bh, bw] = this.stage.box;
        const sel = this.selected;
        const selValue = sel ? this.cells.find(e => e.r === sel.r && e.c === sel.c)?.value : 0;
        for (const e of this.cells)
        {
            let color = e.given ? '#efe4cc' : COLORS.paper;
            if (sel)
            {
                const sameBox = Math.floor(e.r / bh) === Math.floor(sel.r / bh) && Math.floor(e.c / bw) === Math.floor(sel.c / bw);
                if (e.r === sel.r || e.c === sel.c || sameBox) color = e.given ? '#dfe7d0' : '#eaf3df';
                if (selValue && e.value === selValue) color = '#ffe8a3';
                if (e.r === sel.r && e.c === sel.c) color = '#bcd8ff';
            }
            e.tile.paint(color, undefined, '');
        }
    }

    private enter (digit: number, key: Tile)
    {
        if (!this.isPlaying || !this.selected) return;
        this.tweens.add({ targets: key.box, scale: 0.92, duration: 60, yoyo: true });
        const { r, c } = this.selected;
        const entry = this.cells.find(e => e.r === r && e.c === c)!;
        if (entry.given) return;
        if (digit === 0)
        {
            entry.value = 0;
            entry.tile.text.setText('');
            this.highlight();
            return;
        }
        if (digit !== this.solution[r][c])
        {
            this.mistakes++;
            this.updateMistakes();
            sfx.bad();
            vibrate(120);
            entry.tile.text.setText(`${digit}`).setColor(COLORS.danger);
            entry.tile.paint('#ffd0d0', undefined, '');
            this.time.delayedCall(500, () =>
            {
                if (entry.value !== digit) entry.tile.text.setText(entry.value ? `${entry.value}` : '').setColor(COLORS.secondaryDark);
                this.highlight();
            });
            if (this.mistakes >= this.settings.mistakes) this.lose(GT.sudokuLost);
            return;
        }
        entry.value = digit;
        entry.tile.text.setText(`${digit}`).setColor(COLORS.secondaryDark);
        sfx.good();
        this.highlight();
        this.checkUnits(r, c);
        if (this.cells.every(e => e.value)) this.onStageDone();
    }

    /** A little burst for every row, column or box completed by this move. */
    private checkUnits (r: number, c: number)
    {
        const [bh, bw] = this.stage.box;
        const groups = [
            this.cells.filter(e => e.r === r),
            this.cells.filter(e => e.c === c),
            this.cells.filter(e => Math.floor(e.r / bh) === Math.floor(r / bh) && Math.floor(e.c / bw) === Math.floor(c / bw))
        ];
        for (const group of groups)
        {
            if (!group.every(e => e.value)) continue;
            for (const e of group) this.tweens.add({ targets: e.tile.box, scale: 1.08, duration: 90, yoyo: true, delay: (e.r + e.c) * 15 });
            vibrate(15);
        }
    }

    private onStageDone ()
    {
        this.selected = undefined;
        burst(this, GAME_WIDTH / 2, TOP + BOARD / 2, COLORS.accent, 20);
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(600, () => this.win()); return; }
        sfx.coin();
        this.time.delayedCall(700, () =>
        {
            if (!this.isPlaying) return;
            this.buildStage();
            void this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        });
    }
}

