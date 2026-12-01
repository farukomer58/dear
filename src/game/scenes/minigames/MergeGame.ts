import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, onSwipe, pick, type SwipeDir } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface MergeSettings
{
    /** Make a tile with this number to win. */
    target: number;
    /** Undo presses available. */
    undos: number;
}

interface Cell { value: number; obj: GameObjects.Container }

const N = 4;
const CELL = 222;
const GAP = 20;
const BOARD = N * CELL + (N + 1) * GAP;
const LEFT = (GAME_WIDTH - BOARD) / 2;
const TOP = 560;
const TILE_COLORS: Record<number, [string, string]> = {
    2: ['#f3ead7', '#5c5a66'], 4: ['#f0e0bd', '#5c5a66'], 8: ['#ffb26b', '#ffffff'], 16: ['#ff9147', '#ffffff'],
    32: ['#ff7354', '#ffffff'], 64: ['#ff5236', '#ffffff'], 128: ['#f5d36b', '#ffffff'], 256: ['#f3c94f', '#ffffff'],
    512: ['#3fbf7f', '#ffffff'], 1024: ['#3d8bfd', '#ffffff'], 2048: ['#b388eb', '#ffffff']
};

const cellX = (c: number) => LEFT + GAP + c * (CELL + GAP) + CELL / 2;
const cellY = (r: number) => TOP + GAP + r * (CELL + GAP) + CELL / 2;

/** Swipe to slide all tiles; equal numbers merge. Reach the target number. */
export class MergeGame extends BaseMinigame<MergeSettings>
{
    private grid: (Cell | null)[][];
    private history: number[][][];
    private undosLeft: number;
    private moving: boolean;
    private best: number;
    private undoButton: GameObjects.Container;

    constructor ()
    {
        super('MergeGame');
    }

    protected setupGame ()
    {
        this.grid = Array.from({ length: N }, () => Array<Cell | null>(N).fill(null));
        this.history = [];
        this.undosLeft = this.settings.undos;
        this.moving = false;
        this.best = 2;

        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.25).fillRoundedRect(LEFT + 6, TOP + 14, BOARD, BOARD, 36);
        g.fillStyle(0xbcae94, 1).fillRoundedRect(LEFT, TOP, BOARD, BOARD, 36);
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
        {
            g.fillStyle(0xd6c9b0, 1).fillRoundedRect(cellX(c) - CELL / 2, cellY(r) - CELL / 2, CELL, CELL, 24);
        }
        this.add.text(GAME_WIDTH / 2, 420, GT.mergeGoal(this.settings.target), chalkStyle(60, { color: COLORS.accent })).setOrigin(0.5);
        this.undoButton = createButton(this, GAME_WIDTH / 2, 1700, '', () => this.undo(), {
            width: 460, height: 120, fontSize: 48, color: COLORS.secondary, shade: COLORS.secondaryDark
        });
        this.updateUndo();

        this.spawn();
        this.spawn();
        this.updateHud();
        onSwipe(this, dir => this.move(dir), { minDistance: 50 });
        this.input.keyboard?.on('keydown', (e: KeyboardEvent) =>
        {
            const map: Record<string, SwipeDir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
            if (map[e.key]) this.move(map[e.key]);
        });
    }

    protected startGame () { /* the board is ready; swiping starts the game */ }

    private makeTile (value: number, r: number, c: number)
    {
        const [bg, fg] = TILE_COLORS[value] ?? ['#2b2a33', '#ffffff'];
        const g = this.add.graphics();
        g.fillStyle(toNum(bg), 1).fillRoundedRect(-CELL / 2, -CELL / 2, CELL, CELL, 24);
        const size = value < 100 ? 100 : value < 1000 ? 84 : 66;
        const text = this.add.text(0, -4, `${value}`, chalkStyle(size, { color: fg, fontStyle: 'bold' })).setOrigin(0.5);
        return this.add.container(cellX(c), cellY(r), [g, text]).setDepth(5);
    }

    private spawn ()
    {
        const empty: [number, number][] = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!this.grid[r][c]) empty.push([r, c]);
        if (!empty.length) return;
        const [r, c] = pick(empty);
        const value = Math.random() < 0.9 ? 2 : 4;
        const obj = this.makeTile(value, r, c).setScale(0);
        this.tweens.add({ targets: obj, scale: 1, duration: 140, ease: 'Back.Out' });
        this.grid[r][c] = { value, obj };
    }

    private snapshot () { return this.grid.map(row => row.map(cell => cell?.value ?? 0)); }

    private move (dir: SwipeDir)
    {
        if (!this.isPlaying || this.moving) return;
        const before = this.snapshot();
        const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
        const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
        // Walk from the edge the tiles slide towards
        const order = [0, 1, 2, 3];
        const rows = dr > 0 ? [...order].reverse() : order;
        const cols = dc > 0 ? [...order].reverse() : order;
        const merged = new Set<Cell>();
        let moved = false;
        let gained = 0;

        for (const r of rows)
        {
            for (const c of cols)
            {
                const cell = this.grid[r][c];
                if (!cell) continue;
                let nr = r, nc = c;
                while (true)
                {
                    const tr = nr + dr, tc = nc + dc;
                    if (tr < 0 || tr >= N || tc < 0 || tc >= N) break;
                    const other = this.grid[tr][tc];
                    if (!other) { nr = tr; nc = tc; continue; }
                    if (other.value === cell.value && !merged.has(other))
                    {
                        // Merge: this tile slides into the other, which doubles
                        this.grid[r][c] = null;
                        other.value *= 2;
                        gained = Math.max(gained, other.value);
                        merged.add(other);
                        this.tweens.add({ targets: cell.obj, x: cellX(tc), y: cellY(tr), duration: 90, onComplete: () => cell.obj.destroy() });
                        const old = other.obj;
                        this.time.delayedCall(90, () =>
                        {
                            old.destroy();
                            other.obj = this.makeTile(other.value, tr, tc);
                            this.tweens.add({ targets: other.obj, scale: 1.15, duration: 80, yoyo: true });
                        });
                        moved = true;
                        nr = -1;
                    }
                    break;
                }
                if (nr === -1) continue;
                if (nr !== r || nc !== c)
                {
                    this.grid[r][c] = null;
                    this.grid[nr][nc] = cell;
                    this.tweens.add({ targets: cell.obj, x: cellX(nc), y: cellY(nr), duration: 90 });
                    moved = true;
                }
            }
        }
        if (!moved) return;

        this.history.push(before);
        if (this.history.length > 10) this.history.shift();
        this.moving = true;
        if (gained) { sfx.coin(); vibrate(10); } else sfx.flip();
        if (gained > this.best)
        {
            this.best = gained;
            if (gained >= 64) burst(this, GAME_WIDTH / 2, TOP + BOARD / 2, COLORS.accent, 12);
        }
        this.time.delayedCall(110, () =>
        {
            this.moving = false;
            if (!this.isPlaying) return;
            this.spawn();
            this.updateHud();
            if (this.best >= this.settings.target) { this.time.delayedCall(300, () => this.win()); return; }
            if (!this.canMove()) this.time.delayedCall(400, () => this.lose(GT.mergeStuck));
        });
    }

    private canMove ()
    {
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
        {
            const v = this.grid[r][c]?.value;
            if (!v) return true;
            if (c < N - 1 && this.grid[r][c + 1]?.value === v) return true;
            if (r < N - 1 && this.grid[r + 1][c]?.value === v) return true;
        }
        return false;
    }

    private undo ()
    {
        if (!this.isPlaying || this.moving || !this.undosLeft || !this.history.length) return;
        const state = this.history.pop()!;
        this.undosLeft--;
        for (const row of this.grid) for (const cell of row) cell?.obj.destroy();
        this.best = 2;
        this.grid = state.map((row, r) => row.map((value, c) =>
        {
            if (!value) return null;
            this.best = Math.max(this.best, value);
            return { value, obj: this.makeTile(value, r, c) };
        }));
        this.updateUndo();
        this.updateHud();
        sfx.secret();
    }

    private updateUndo ()
    {
        (this.undoButton.list[1] as GameObjects.Text).setText(`${GT.undo} (${this.undosLeft})`);
        this.undoButton.setAlpha(this.undosLeft ? 1 : 0.4);
    }

    private updateHud ()
    {
        this.setLeftPill(`🏆 ${this.best}`);
        let sum = 0;
        for (const row of this.grid) for (const cell of row) sum += cell?.value ?? 0;
        this.setRightPill(`Σ ${sum}`);
    }
}
