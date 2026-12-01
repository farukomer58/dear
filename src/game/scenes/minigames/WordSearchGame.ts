import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, PALETTE, chalkStyle, textStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { trUpper } from '../../systems/poem';
import { burst, pick, shuffled } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface WordSearchPuzzle
{
    theme: string;
    words: string[];
}

export interface WordSearchSettings
{
    puzzles: WordSearchPuzzle[];
    size: number;
    /** Directions allowed per puzzle (same order as `puzzles`): 'easy' = → ↓, 'diagonal' adds ↘ ↗, 'all' adds backwards. */
    directions: ('easy' | 'diagonal' | 'all')[];
    /** Seconds per puzzle. */
    seconds: number;
}

const DIR_SETS: Record<string, [number, number][]> = {
    easy: [[0, 1], [1, 0]],
    diagonal: [[0, 1], [1, 0], [1, 1], [-1, 1]],
    all: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]]
};
const ALPHABET = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
const TOP = 420;
const BOARD = 980;

/** Find the hidden words: drag across the letters in a straight line. */
export class WordSearchGame extends BaseMinigame<WordSearchSettings>
{
    private puzzleIndex: number;
    private grid: string[][];
    private letters: GameObjects.Text[];
    private words: { word: string; label: GameObjects.Text; found: boolean }[];
    private drag?: { r: number; c: number; er: number; ec: number };
    private live: GameObjects.Graphics;
    private marks: GameObjects.Graphics;
    private cell: number;
    private ready: boolean;
    private theme: GameObjects.Text;

    constructor ()
    {
        super('WordSearchGame');
    }

    protected setupGame ()
    {
        this.puzzleIndex = 0;
        this.letters = [];
        this.words = [];
        this.ready = false;
        this.cell = BOARD / this.settings.size;
        const bg = this.add.graphics();
        bg.fillStyle(0x000000, 0.25).fillRoundedRect((GAME_WIDTH - BOARD) / 2 + 6, TOP + 12, BOARD, BOARD, 30);
        bg.fillStyle(toNum(COLORS.paper), 1).fillRoundedRect((GAME_WIDTH - BOARD) / 2, TOP, BOARD, BOARD, 30);
        this.marks = this.add.graphics().setDepth(2);
        this.live = this.add.graphics().setDepth(2);
        this.theme = this.add.text(GAME_WIDTH / 2, 355, '', chalkStyle(50, { color: COLORS.accent })).setOrigin(0.5);

        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            const rc = this.cellAt(p.x, p.y);
            if (!rc || !this.ready || !this.isPlaying) return;
            this.drag = { r: rc[0], c: rc[1], er: rc[0], ec: rc[1] };
            this.drawLive();
        });
        this.input.on('pointermove', (p: Input.Pointer) =>
        {
            if (!this.drag || !p.isDown) return;
            const { r, c } = this.drag;
            // Snap to the closest of the 8 directions
            const fx = (p.x - ((GAME_WIDTH - BOARD) / 2 + c * this.cell + this.cell / 2)) / this.cell;
            const fy = (p.y - (TOP + r * this.cell + this.cell / 2)) / this.cell;
            const angle = Math.round(Math.atan2(fy, fx) / (Math.PI / 4)) * (Math.PI / 4);
            const len = Math.round(Math.max(Math.abs(fx), Math.abs(fy)));
            const dr = Math.round(Math.sin(angle)), dc = Math.round(Math.cos(angle));
            const n = this.settings.size;
            let steps = len;
            while (steps > 0 && (r + dr * steps < 0 || r + dr * steps >= n || c + dc * steps < 0 || c + dc * steps >= n)) steps--;
            this.drag.er = r + dr * steps;
            this.drag.ec = c + dc * steps;
            this.drawLive();
        });
        this.input.on('pointerup', () =>
        {
            if (this.drag) this.checkSelection();
            this.drag = undefined;
            this.live.clear();
        });
        this.buildPuzzle();
    }

    protected startGame ()
    {
        void this.beginPuzzle();
    }

    private async beginPuzzle ()
    {
        this.ready = false;
        await this.banner(GT.stage(this.puzzleIndex + 1, this.settings.puzzles.length));
        if (!this.isPlaying) return;
        this.ready = true;
        this.startTimer(this.settings.seconds);
    }

    private cellAt (x: number, y: number): [number, number] | undefined
    {
        const c = Math.floor((x - (GAME_WIDTH - BOARD) / 2) / this.cell);
        const r = Math.floor((y - TOP) / this.cell);
        const n = this.settings.size;
        return r >= 0 && c >= 0 && r < n && c < n ? [r, c] : undefined;
    }

    private centre (r: number, c: number) { return { x: (GAME_WIDTH - BOARD) / 2 + c * this.cell + this.cell / 2, y: TOP + r * this.cell + this.cell / 2 }; }

    private buildPuzzle ()
    {
        for (const l of this.letters) l.destroy();
        for (const w of this.words) w.label.destroy();
        this.marks.clear();
        const n = this.settings.size;
        const puzzle = this.settings.puzzles[this.puzzleIndex];
        const dirs = DIR_SETS[this.settings.directions[this.puzzleIndex] ?? 'all'];
        this.grid = Array.from({ length: n }, () => Array<string>(n).fill(''));
        const placed: string[] = [];
        const words = [...puzzle.words].map(w => trUpper(w).replace(/\s/g, '')).sort((a, b) => b.length - a.length);
        for (const word of words)
        {
            const chars = [...word];
            for (let attempt = 0; attempt < 300; attempt++)
            {
                const [dr, dc] = pick(dirs);
                const r0 = Math.floor(Math.random() * n), c0 = Math.floor(Math.random() * n);
                const fits = chars.every((ch, i) =>
                {
                    const r = r0 + dr * i, c = c0 + dc * i;
                    return r >= 0 && c >= 0 && r < n && c < n && (this.grid[r][c] === '' || this.grid[r][c] === ch);
                });
                if (!fits) continue;
                chars.forEach((ch, i) => { this.grid[r0 + dr * i][c0 + dc * i] = ch; });
                placed.push(word);
                break;
            }
        }
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!this.grid[r][c]) this.grid[r][c] = pick([...ALPHABET]);

        this.letters = [];
        for (let r = 0; r < n; r++)
        {
            for (let c = 0; c < n; c++)
            {
                const { x, y } = this.centre(r, c);
                this.letters.push(this.add.text(x, y, this.grid[r][c], textStyle(Math.round(this.cell * 0.55), { fontStyle: '700' })).setOrigin(0.5).setDepth(3));
            }
        }

        const list = shuffled(placed);
        const cols = 3;
        this.words = list.map((word, i) =>
        {
            const x = GAME_WIDTH / 2 + ((i % cols) - 1) * 330;
            const y = TOP + BOARD + 70 + Math.floor(i / cols) * 80;
            const label = this.add.text(x, y, word, textStyle(44, { color: COLORS.chalk, fontStyle: '700' })).setOrigin(0.5);
            return { word, label, found: false };
        });
        this.theme.setText(`${puzzle.theme}`);
        this.updateHud();
    }

    private updateHud ()
    {
        this.setRightPill(GT.score(this.words.filter(w => w.found).length, this.words.length));
    }

    private path ()
    {
        if (!this.drag) return [];
        const { r, c, er, ec } = this.drag;
        const steps = Math.max(Math.abs(er - r), Math.abs(ec - c));
        const dr = Math.sign(er - r), dc = Math.sign(ec - c);
        return Array.from({ length: steps + 1 }, (_, i) => [r + dr * i, c + dc * i] as [number, number]);
    }

    private drawCapsule (g: GameObjects.Graphics, cells: [number, number][], color: number, alpha: number)
    {
        const a = this.centre(...cells[0]);
        const b = this.centre(...cells[cells.length - 1]);
        const w = this.cell * 0.78;
        g.lineStyle(w, color, alpha).lineBetween(a.x, a.y, b.x, b.y);
        g.fillStyle(color, alpha).fillCircle(a.x, a.y, w / 2).fillCircle(b.x, b.y, w / 2);
    }

    private drawLive ()
    {
        this.live.clear();
        const cells = this.path();
        if (cells.length) this.drawCapsule(this.live, cells, toNum(COLORS.secondary), 0.35);
    }

    private checkSelection ()
    {
        const cells = this.path();
        if (cells.length < 2) return;
        const text = cells.map(([r, c]) => this.grid[r][c]).join('');
        const reversed = [...text].reverse().join('');
        const entry = this.words.find(w => !w.found && (w.word === text || w.word === reversed));
        if (!entry)
        {
            sfx.flip();
            return;
        }
        entry.found = true;
        const color = toNum(PALETTE[this.words.filter(w => w.found).length % PALETTE.length]);
        this.drawCapsule(this.marks, cells, color, 0.45);
        entry.label.setColor(COLORS.chalkDim).setAlpha(0.6).setText(`✓ ${entry.word}`);
        sfx.good();
        vibrate(20);
        const mid = this.centre(...cells[Math.floor(cells.length / 2)]);
        burst(this, mid.x, mid.y, COLORS.accent, 10);
        this.updateHud();
        if (this.words.every(w => w.found)) this.onPuzzleDone();
    }

    private onPuzzleDone ()
    {
        this.ready = false;
        this.stopTimer();
        sfx.coin();
        this.puzzleIndex++;
        if (this.puzzleIndex >= this.settings.puzzles.length) { this.time.delayedCall(600, () => this.win()); return; }
        this.time.delayedCall(900, () =>
        {
            if (!this.isPlaying) return;
            this.buildPuzzle();
            void this.beginPuzzle();
        });
    }
}
