import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, textStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface NonogramPicture
{
    name: string;
    /** Rows of the picture, '#' = filled, '.' = empty. All rows the same length. */
    rows: string[];
}

export interface NonogramSettings
{
    pictures: NonogramPicture[];
}

const AREA_W = 1000;
const TOP = 420;
const MAX_BOARD_H = 1120;

/** Picture logic puzzle: the numbers tell how many filled cells follow each other in a row/column. */
export class NonogramGame extends BaseMinigame<NonogramSettings>
{
    private index: number;
    private state: number[][];
    private cellsG: GameObjects.Graphics;
    private clues: GameObjects.Text[];
    private rowClueTexts: GameObjects.Text[];
    private colClueTexts: GameObjects.Text[];
    private mode: 'fill' | 'cross';
    private modeButton: GameObjects.Container;
    private paint?: number;
    private geo: { left: number; top: number; cell: number; rows: number; cols: number };
    private ready: boolean;

    constructor ()
    {
        super('NonogramGame');
    }

    protected setupGame ()
    {
        this.index = 0;
        this.clues = [];
        this.mode = 'fill';
        this.ready = false;
        this.cellsG = this.add.graphics().setDepth(2);
        this.modeButton = createButton(this, GAME_WIDTH / 2, 1700, '', () => this.toggleMode(), {
            width: 480, height: 120, fontSize: 46, color: COLORS.paper, shade: '#d8ccb4', textColor: COLORS.ink
        });
        this.updateModeLabel();

        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            const rc = this.cellAt(p);
            if (!rc || !this.isPlaying || !this.ready) return;
            const [r, c] = rc;
            const target = this.mode === 'fill' ? 1 : 2;
            // The first cell decides: fill (or cross) everything dragged over, or clear it
            this.paint = this.state[r][c] === target ? 0 : target;
            this.apply(r, c);
        });
        this.input.on('pointermove', (p: Input.Pointer) =>
        {
            if (this.paint === undefined || !p.isDown) return;
            const rc = this.cellAt(p);
            if (rc) this.apply(...rc);
        });
        this.input.on('pointerup', () =>
        {
            if (this.paint !== undefined) this.checkSolved();
            this.paint = undefined;
        });
        this.buildPuzzle();
    }

    protected startGame ()
    {
        void this.begin();
    }

    private async begin ()
    {
        await this.banner(GT.stage(this.index + 1, this.settings.pictures.length));
        this.ready = true;
    }

    private get picture () { return this.settings.pictures[this.index]; }

    private toggleMode ()
    {
        this.mode = this.mode === 'fill' ? 'cross' : 'fill';
        this.updateModeLabel();
    }

    private updateModeLabel ()
    {
        (this.modeButton.list[1] as GameObjects.Text).setText(this.mode === 'fill' ? GT.nonoFill : GT.nonoCross);
    }

    private runs (line: boolean[])
    {
        const out: number[] = [];
        let run = 0;
        for (const v of line)
        {
            if (v) run++;
            else if (run) { out.push(run); run = 0; }
        }
        if (run) out.push(run);
        return out.length ? out : [0];
    }

    private solutionRows () { return this.picture.rows.map(row => [...row].map(ch => ch === '#')); }

    private buildPuzzle ()
    {
        for (const t of this.clues) t.destroy();
        this.clues = [];
        const sol = this.solutionRows();
        const rows = sol.length, cols = sol[0].length;
        const rowClues = sol.map(line => this.runs(line));
        const colClues = [...Array(cols).keys()].map(c => this.runs(sol.map(row => row[c])));
        const maxRowClue = Math.max(...rowClues.map(r => r.length));
        const maxColClue = Math.max(...colClues.map(c => c.length));

        // Leave room for the clues on the left and on top
        const cell = Math.floor(Math.min(AREA_W / (cols + maxRowClue * 0.62), MAX_BOARD_H / (rows + maxColClue * 0.62)));
        const clueW = maxRowClue * cell * 0.62, clueH = maxColClue * cell * 0.62;
        const left = (GAME_WIDTH - (clueW + cols * cell)) / 2 + clueW;
        const top = TOP + clueH;
        this.geo = { left, top, cell, rows, cols };
        this.state = Array.from({ length: rows }, () => Array(cols).fill(0));

        const font = Math.round(cell * 0.46);
        this.rowClueTexts = rowClues.map((clue, r) =>
            this.add.text(left - 14, top + r * cell + cell / 2, clue.join('  '), textStyle(font, { color: COLORS.chalk, fontStyle: '700' })).setOrigin(1, 0.5));
        this.colClueTexts = colClues.map((clue, c) =>
            this.add.text(left + c * cell + cell / 2, top - 12, clue.join('\n'), textStyle(font, { color: COLORS.chalk, fontStyle: '700', lineSpacing: -4 }))
                .setOrigin(0.5, 1));
        this.clues.push(...this.rowClueTexts, ...this.colClueTexts);
        this.clues.push(this.add.text(GAME_WIDTH / 2, 360, GT.nonoPicture(this.index + 1), chalkStyle(48, { color: COLORS.accent })).setOrigin(0.5));
        this.redraw();
        this.setLeftPill(GT.stageShort(this.index + 1, this.settings.pictures.length));
        this.setRightPill(`${cols}×${rows}`);
    }

    private cellAt (p: Input.Pointer): [number, number] | undefined
    {
        const { left, top, cell, rows, cols } = this.geo;
        const c = Math.floor((p.x - left) / cell), r = Math.floor((p.y - top) / cell);
        return r >= 0 && c >= 0 && r < rows && c < cols ? [r, c] : undefined;
    }

    private apply (r: number, c: number)
    {
        if (this.paint === undefined || this.state[r][c] === this.paint) return;
        this.state[r][c] = this.paint;
        sfx.flip();
        vibrate(5);
        this.redraw();
    }

    private redraw ()
    {
        const { left, top, cell, rows, cols } = this.geo;
        const g = this.cellsG;
        g.clear();
        g.fillStyle(toNum(COLORS.paper), 1).fillRect(left, top, cols * cell, rows * cell);
        for (let r = 0; r < rows; r++)
        {
            for (let c = 0; c < cols; c++)
            {
                const x = left + c * cell, y = top + r * cell;
                if (this.state[r][c] === 1) g.fillStyle(toNum(COLORS.ink), 1).fillRoundedRect(x + 3, y + 3, cell - 6, cell - 6, 6);
                if (this.state[r][c] === 2)
                {
                    g.lineStyle(4, toNum(COLORS.danger), 0.7);
                    g.lineBetween(x + cell * 0.3, y + cell * 0.3, x + cell * 0.7, y + cell * 0.7);
                    g.lineBetween(x + cell * 0.7, y + cell * 0.3, x + cell * 0.3, y + cell * 0.7);
                }
            }
        }
        for (let i = 0; i <= cols; i++) g.lineStyle(i % 5 === 0 ? 5 : 2, 0x8a7f6a, 1).lineBetween(left + i * cell, top, left + i * cell, top + rows * cell);
        for (let i = 0; i <= rows; i++) g.lineStyle(i % 5 === 0 ? 5 : 2, 0x8a7f6a, 1).lineBetween(left, top + i * cell, left + cols * cell, top + i * cell);

        // Clues turn dim once their line matches
        const filled = this.state.map(row => row.map(v => v === 1));
        const sol = this.solutionRows();
        this.rowClueTexts.forEach((t, r) => t.setAlpha(this.runs(filled[r]).join() === this.runs(sol[r]).join() ? 0.4 : 1));
        this.colClueTexts.forEach((t, c) =>
            t.setAlpha(this.runs(filled.map(row => row[c])).join() === this.runs(sol.map(row => row[c])).join() ? 0.4 : 1));
    }

    /** Any picture that matches all the numbers counts. */
    private checkSolved ()
    {
        const filled = this.state.map(row => row.map(v => v === 1));
        const sol = this.solutionRows();
        const ok = filled.every((row, r) => this.runs(row).join() === this.runs(sol[r]).join())
            && sol[0].every((_, c) => this.runs(filled.map(row => row[c])).join() === this.runs(sol.map(row => row[c])).join());
        if (!ok) return;

        this.ready = false;
        sfx.bloom();
        const { left, top, cell, rows, cols } = this.geo;
        burst(this, left + cols * cell / 2, top + rows * cell / 2, COLORS.accent, 24);
        const name = this.add.text(GAME_WIDTH / 2, top + rows * cell + 80, `${this.picture.name}!`, chalkStyle(70, { color: COLORS.accent })).setOrigin(0.5);
        this.clues.push(name);
        this.index++;
        if (this.index >= this.settings.pictures.length) { this.time.delayedCall(1200, () => this.win()); return; }
        this.time.delayedCall(1600, () =>
        {
            if (!this.isPlaying) return;
            this.buildPuzzle();
            void this.begin();
        });
    }
}
