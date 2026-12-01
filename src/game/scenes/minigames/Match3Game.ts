import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, emojiTexture, floatText, wait } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface Match3Stage
{
    target: number;
    moves: number;
    /** Different fruits on the board (3–6). */
    kinds: number;
}

export interface Match3Settings
{
    stages: Match3Stage[];
}

interface Gem { kind: number; special: boolean; sprite: GameObjects.Image; star?: GameObjects.Text }

const COLS = 7;
const ROWS = 8;
const CELL = 136;
const LEFT = (GAME_WIDTH - COLS * CELL) / 2;
const TOP = 470;
const FRUITS = ['🍓', '🍋', '🍇', '🍊', '🍏', '🫐'];
const FRUIT_COLORS = ['#ff5d5d', '#ffd23c', '#b388eb', '#ff9f43', '#3fbf7f', '#3d8bfd'];

const cx = (c: number) => LEFT + c * CELL + CELL / 2;
const cy = (r: number) => TOP + r * CELL + CELL / 2;

/** Swap neighbouring fruits to line up three or more. Four in a row makes a ✨ that clears a cross. */
export class Match3Game extends BaseMinigame<Match3Settings>
{
    private grid: (Gem | null)[][];
    private stageIndex: number;
    private score: number;
    private movesLeft: number;
    private busy: boolean;
    private start?: { r: number; c: number; x: number; y: number };
    private info: GameObjects.Text;

    constructor ()
    {
        super('Match3Game');
    }

    protected setupGame ()
    {
        this.stageIndex = 0;
        this.busy = true;
        this.grid = [];
        const bg = this.add.graphics();
        bg.fillStyle(0x000000, 0.3).fillRoundedRect(LEFT - 14, TOP - 14, COLS * CELL + 28, ROWS * CELL + 28, 30);
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
        {
            bg.fillStyle((r + c) % 2 ? 0xfff6e4 : 0xf3e6cc, 0.9).fillRect(LEFT + c * CELL, TOP + r * CELL, CELL, CELL);
        }
        for (const f of FRUITS) emojiTexture(this, f, 100);
        this.info = this.add.text(GAME_WIDTH / 2, 380, '', chalkStyle(54, { color: COLORS.accent })).setOrigin(0.5);

        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            const c = Math.floor((p.x - LEFT) / CELL), r = Math.floor((p.y - TOP) / CELL);
            if (r >= 0 && c >= 0 && r < ROWS && c < COLS) this.start = { r, c, x: p.x, y: p.y };
        });
        this.input.on('pointermove', (p: Input.Pointer) =>
        {
            if (!this.start || !p.isDown) return;
            const dx = p.x - this.start.x, dy = p.y - this.start.y;
            if (Math.hypot(dx, dy) < 45) return;
            const { r, c } = this.start;
            this.start = undefined;
            if (Math.abs(dx) > Math.abs(dy)) void this.trySwap(r, c, r, c + Math.sign(dx));
            else void this.trySwap(r, c, r + Math.sign(dy), c);
        });
        this.input.on('pointerup', () => { this.start = undefined; });
        this.buildStage();
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private async beginStage ()
    {
        this.busy = true;
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        this.busy = false;
    }

    private makeGem (kind: number, r: number, c: number, special = false): Gem
    {
        const sprite = this.add.image(cx(c), cy(r), emojiTexture(this, FRUITS[kind], 100)).setDepth(3);
        const gem: Gem = { kind, special, sprite };
        if (special) this.makeSpecial(gem);
        return gem;
    }

    private makeSpecial (gem: Gem)
    {
        gem.special = true;
        gem.star = this.add.text(gem.sprite.x + 36, gem.sprite.y - 36, '✨', chalkStyle(46)).setOrigin(0.5).setDepth(4);
        this.tweens.add({ targets: gem.sprite, scale: gem.sprite.scaleX * 1.12, duration: 400, yoyo: true, repeat: -1 });
    }

    private buildStage ()
    {
        for (const row of this.grid) for (const g of row) { g?.sprite.destroy(); g?.star?.destroy(); }
        this.score = 0;
        this.movesLeft = this.stage.moves;
        const k = this.stage.kinds;
        // Fill without ready-made matches
        this.grid = [];
        for (let r = 0; r < ROWS; r++)
        {
            this.grid.push([]);
            for (let c = 0; c < COLS; c++)
            {
                let kind: number;
                do kind = Math.floor(Math.random() * k);
                while ((c >= 2 && this.grid[r][c - 1]?.kind === kind && this.grid[r][c - 2]?.kind === kind)
                    || (r >= 2 && this.grid[r - 1][c]?.kind === kind && this.grid[r - 2][c]?.kind === kind));
                this.grid[r].push(this.makeGem(kind, r, c));
            }
        }
        if (!this.hasMove()) this.reshuffle();
        this.updateHud();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
    }

    private updateHud ()
    {
        this.info.setText(`⭐ ${GT.score(this.score, this.stage.target)}`);
        this.setRightPill(GT.movesLeft(this.movesLeft));
    }

    private async trySwap (r1: number, c1: number, r2: number, c2: number)
    {
        if (!this.isPlaying || this.busy || r2 < 0 || c2 < 0 || r2 >= ROWS || c2 >= COLS) return;
        this.busy = true;
        this.swap(r1, c1, r2, c2);
        sfx.flip();
        await wait(this, 160);
        const matches = this.findMatches();
        if (!matches.size)
        {
            // No match: swap back
            this.swap(r1, c1, r2, c2);
            sfx.bad();
            await wait(this, 160);
            this.busy = false;
            return;
        }
        this.movesLeft--;
        this.updateHud();
        await this.resolve(matches, [r2, c2]);
        if (!this.isPlaying) return;
        if (this.score >= this.stage.target) { this.onStageDone(); return; }
        if (this.movesLeft <= 0) { this.resultNote = GT.finalScore(this.score); this.lose(GT.outOfMoves); return; }
        if (!this.hasMove()) this.reshuffle();
        this.busy = false;
    }

    private swap (r1: number, c1: number, r2: number, c2: number)
    {
        const a = this.grid[r1][c1], b = this.grid[r2][c2];
        this.grid[r1][c1] = b;
        this.grid[r2][c2] = a;
        for (const [g, r, c] of [[b, r1, c1], [a, r2, c2]] as [Gem | null, number, number][])
        {
            if (!g) continue;
            this.tweens.add({ targets: g.sprite, x: cx(c), y: cy(r), duration: 150 });
            if (g.star) this.tweens.add({ targets: g.star, x: cx(c) + 36, y: cy(r) - 36, duration: 150 });
        }
    }

    /** Returns "r,c" keys of all matched cells; runs of 4+ are reported for specials. */
    private findMatches (runs?: { cells: [number, number][] }[])
    {
        const out = new Set<string>();
        const scan = (horizontal: boolean) =>
        {
            const outer = horizontal ? ROWS : COLS, inner = horizontal ? COLS : ROWS;
            for (let a = 0; a < outer; a++)
            {
                let run: [number, number][] = [];
                for (let b = 0; b <= inner; b++)
                {
                    const [r, c] = horizontal ? [a, b] : [b, a];
                    const g = b < inner ? this.grid[r][c] : null;
                    const prev = run.length ? this.grid[run[0][0]][run[0][1]] : null;
                    if (g && prev && g.kind === prev.kind) run.push([r, c]);
                    else
                    {
                        if (run.length >= 3)
                        {
                            for (const [rr, cc] of run) out.add(`${rr},${cc}`);
                            runs?.push({ cells: run });
                        }
                        run = g ? [[r, c]] : [];
                    }
                }
            }
        };
        scan(true);
        scan(false);
        return out;
    }

    private async resolve (initial: Set<string>, swapped: [number, number])
    {
        let matches = initial;
        let chain = 1;
        let first = true;
        while (matches.size)
        {
            const runs: { cells: [number, number][] }[] = [];
            this.findMatches(runs);
            // Specials in the match clear their whole row and column
            const toClear = new Set(matches);
            for (const key of matches)
            {
                const [r, c] = key.split(',').map(Number);
                if (!this.grid[r][c]?.special) continue;
                for (let i = 0; i < COLS; i++) toClear.add(`${r},${i}`);
                for (let i = 0; i < ROWS; i++) toClear.add(`${i},${c}`);
                this.cameras.main.shake(150, 0.006);
                sfx.boom();
            }
            // A run of 4+ leaves a special behind (at the swapped cell when it is part of the run)
            const newSpecials: [number, number, number][] = [];
            for (const run of runs)
            {
                if (run.cells.length < 4) continue;
                const at = (first && run.cells.find(([r, c]) => r === swapped[0] && c === swapped[1])) || run.cells[Math.floor(run.cells.length / 2)];
                const kind = this.grid[at[0]][at[1]]!.kind;
                newSpecials.push([at[0], at[1], kind]);
                toClear.delete(`${at[0]},${at[1]}`);
            }

            const gained = toClear.size * 10 * chain;
            this.score += gained;
            for (const key of toClear)
            {
                const [r, c] = key.split(',').map(Number);
                const g = this.grid[r][c];
                if (!g) continue;
                this.grid[r][c] = null;
                g.star?.destroy();
                this.tweens.killTweensOf(g.sprite);
                burst(this, g.sprite.x, g.sprite.y, FRUIT_COLORS[g.kind], 4);
                this.tweens.add({ targets: g.sprite, scale: 0, alpha: 0, duration: 160, onComplete: () => g.sprite.destroy() });
            }
            for (const [r, c] of newSpecials)
            {
                const g = this.grid[r][c];
                if (g && !g.special) this.makeSpecial(g);
            }
            sfx.note(520 + chain * 90, 0.15);
            vibrate(10);
            if (chain > 1) floatText(this, GAME_WIDTH / 2, 700, GT.match3Chain(chain), COLORS.accent, 64);
            this.updateHud();
            await wait(this, 180);
            this.collapse();
            await wait(this, 260);
            matches = this.findMatches();
            chain++;
            first = false;
        }
    }

    /** Gems fall into the gaps and new ones drop in from the top. */
    private collapse ()
    {
        for (let c = 0; c < COLS; c++)
        {
            let write = ROWS - 1;
            for (let r = ROWS - 1; r >= 0; r--)
            {
                const g = this.grid[r][c];
                if (!g) continue;
                if (write !== r)
                {
                    this.grid[write][c] = g;
                    this.grid[r][c] = null;
                    this.tweens.add({ targets: g.sprite, y: cy(write), duration: 200, ease: 'Bounce.Out' });
                    if (g.star) this.tweens.add({ targets: g.star, y: cy(write) - 36, duration: 200 });
                }
                write--;
            }
            for (let r = write; r >= 0; r--)
            {
                const g = this.makeGem(Math.floor(Math.random() * this.stage.kinds), r, c);
                g.sprite.y = cy(r) - (write + 1) * CELL - 40;
                this.tweens.add({ targets: g.sprite, y: cy(r), duration: 240, ease: 'Bounce.Out' });
                this.grid[r][c] = g;
            }
        }
    }

    private hasMove ()
    {
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
        {
            for (const [dr, dc] of [[0, 1], [1, 0]])
            {
                const r2 = r + dr, c2 = c + dc;
                if (r2 >= ROWS || c2 >= COLS) continue;
                [this.grid[r][c], this.grid[r2][c2]] = [this.grid[r2][c2], this.grid[r][c]];
                const found = this.findMatches().size > 0;
                [this.grid[r][c], this.grid[r2][c2]] = [this.grid[r2][c2], this.grid[r][c]];
                if (found) return true;
            }
        }
        return false;
    }

    private reshuffle ()
    {
        for (let attempt = 0; attempt < 50; attempt++)
        {
            for (const row of this.grid) for (const g of row) if (g) g.kind = Math.floor(Math.random() * this.stage.kinds);
            if (!this.findMatches().size && this.hasMove()) break;
        }
        for (const row of this.grid) for (const g of row) g?.sprite.setTexture(emojiTexture(this, FRUITS[g.kind], 100));
        floatText(this, GAME_WIDTH / 2, 700, GT.match3Shuffle, COLORS.chalk, 60);
    }

    private onStageDone ()
    {
        this.busy = true;
        sfx.win();
        burst(this, GAME_WIDTH / 2, TOP + ROWS * CELL / 2, COLORS.accent, 24);
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(700, () => this.win()); return; }
        this.time.delayedCall(900, () =>
        {
            if (!this.isPlaying) return;
            this.buildStage();
            void this.beginStage();
        });
    }
}

