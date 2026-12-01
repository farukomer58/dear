import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, emojiText, randInt, shuffled } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface PipesStage
{
    cols: number;
    rows: number;
    seconds: number;
}

export interface PipesSettings
{
    stages: PipesStage[];
}

interface Pipe
{
    box: GameObjects.Container;
    g: GameObjects.Graphics;
    base: number;
    turns: number;
    leaf?: GameObjects.Text;
    r: number;
    c: number;
}

// Pipe arms as bits: N, E, S, W
const DIRS: [number, number, number][] = [[1, -1, 0], [2, 0, 1], [4, 1, 0], [8, 0, -1]];
const OPPOSITE: Record<number, number> = { 1: 4, 2: 8, 4: 1, 8: 2 };
const rotate = (mask: number, turns: number) =>
{
    let m = mask;
    for (let i = 0; i < turns % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
    return m;
};

const TOP = 470;
const WET = '#3d8bfd';
const DRY = '#9aa3ad';

/** Rotate the pipes so water from the tap reaches every flower. No leaks allowed. */
export class PipesGame extends BaseMinigame<PipesSettings>
{
    private pipes: Pipe[];
    private stageIndex: number;
    private source: Pipe;
    private size: number;
    private info: GameObjects.Text;
    private ready: boolean;

    constructor ()
    {
        super('PipesGame');
    }

    protected setupGame ()
    {
        this.pipes = [];
        this.stageIndex = 0;
        this.ready = false;
        this.info = this.add.text(GAME_WIDTH / 2, 370, '', chalkStyle(56, { color: COLORS.accent })).setOrigin(0.5);
        this.buildStage();
    }

    protected startGame ()
    {
        void this.beginStage();
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private async beginStage ()
    {
        this.ready = false;
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        if (!this.isPlaying) return;
        this.ready = true;
        this.startTimer(this.stage.seconds);
    }

    /** A random spanning tree over the grid (every cell connected, no loops), then scrambled. */
    private buildStage ()
    {
        for (const p of this.pipes) { p.box.destroy(); p.leaf?.destroy(); }
        const { cols, rows } = this.stage;
        const masks = Array(cols * rows).fill(0);
        const start = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
        const visited = new Set([start]);
        const frontier = [start];
        while (frontier.length)
        {
            // Mostly continue from a random frontier cell: gives branchy, interesting trees
            const idx = randInt(0, frontier.length - 1);
            const cur = frontier[idx];
            const r = Math.floor(cur / cols), c = cur % cols;
            const options = shuffled(DIRS).filter(([, dr, dc]) =>
            {
                const nr = r + dr, nc = c + dc;
                return nr >= 0 && nc >= 0 && nr < rows && nc < cols && !visited.has(nr * cols + nc);
            });
            if (!options.length) { frontier.splice(idx, 1); continue; }
            const [bit, dr, dc] = options[0];
            const next = (r + dr) * cols + (c + dc);
            masks[cur] |= bit;
            masks[next] |= OPPOSITE[bit];
            visited.add(next);
            frontier.push(next);
        }

        this.size = Math.floor(Math.min(980 / cols, 1180 / rows));
        const left = (GAME_WIDTH - cols * this.size) / 2;
        this.pipes = masks.map((base, i) =>
        {
            const r = Math.floor(i / cols), c = i % cols;
            const x = left + c * this.size + this.size / 2, y = TOP + r * this.size + this.size / 2;
            const bgTile = this.add.rectangle(0, 0, this.size - 6, this.size - 6, 0xf6ecd8).setStrokeStyle(3, 0xd8ccb4);
            const g = this.add.graphics();
            const turns = randInt(0, 3);
            const box = this.add.container(x, y, [bgTile, g]).setSize(this.size, this.size).setAngle(turns * 90).setInteractive({ useHandCursor: true });
            const pipe: Pipe = { box, g, base, turns, r, c };
            box.on('pointerdown', () => this.turn(pipe));
            const isLeaf = [1, 2, 4, 8].includes(base) && i !== start;
            if (isLeaf) pipe.leaf = emojiText(this, x, y, '🌱', this.size * 0.42).setDepth(5);
            return pipe;
        });
        this.source = this.pipes[start];
        emojiText(this, this.source.box.x, this.source.box.y, '💧', this.size * 0.4).setDepth(5).setName('source');
        // A scrambled board could start solved by chance: give one tile an extra turn
        if (this.solved()) this.pipes[0].turns++;
        for (const p of this.pipes) p.box.setAngle(p.turns * 90);
        this.updateWater();
        this.setRightPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        this.setLeftPill(`⏱ ${this.stage.seconds}`);
    }

    private mask (p: Pipe) { return rotate(p.base, p.turns); }

    private neighbour (p: Pipe, dr: number, dc: number)
    {
        const { cols, rows } = this.stage;
        const r = p.r + dr, c = p.c + dc;
        return r >= 0 && c >= 0 && r < rows && c < cols ? this.pipes[r * cols + c] : undefined;
    }

    /** Cells reached by water and whether any open pipe end leaks. */
    private flow ()
    {
        const wet = new Set<Pipe>([this.source]);
        const queue = [this.source];
        let leaks = false;
        while (queue.length)
        {
            const cur = queue.pop()!;
            const m = this.mask(cur);
            for (const [bit, dr, dc] of DIRS)
            {
                if (!(m & bit)) continue;
                const n = this.neighbour(cur, dr, dc);
                if (!n || !(this.mask(n) & OPPOSITE[bit])) { leaks = true; continue; }
                if (!wet.has(n)) { wet.add(n); queue.push(n); }
            }
        }
        return { wet, leaks };
    }

    private solved ()
    {
        const { wet, leaks } = this.flow();
        return !leaks && wet.size === this.pipes.length;
    }

    private updateWater ()
    {
        const { wet } = this.flow();
        const s = this.size;
        const w = s * 0.26;
        for (const p of this.pipes)
        {
            const color = toNum(wet.has(p) ? WET : DRY);
            const g = p.g;
            g.clear();
            // Arms drawn unrotated; the container's angle turns them
            for (const [bit, dr, dc] of DIRS)
            {
                if (!(p.base & bit)) continue;
                g.fillStyle(color, 1);
                if (dr) g.fillRect(-w / 2, dr < 0 ? -s / 2 : 0, w, s / 2);
                else g.fillRect(dc < 0 ? -s / 2 : 0, -w / 2, s / 2, w);
            }
            g.fillStyle(color, 1).fillCircle(0, 0, w * 0.75);
            p.leaf?.setText(wet.has(p) ? '🌷' : '🌱');
        }
        const flowers = this.pipes.filter(p => p.leaf);
        this.info.setText(`🌷 ${flowers.filter(p => wet.has(p)).length} / ${flowers.length}`);
    }

    private turn (p: Pipe)
    {
        if (!this.isPlaying || !this.ready) return;
        p.turns++;
        sfx.flip();
        vibrate(6);
        this.tweens.killTweensOf(p.box);
        this.tweens.add({ targets: p.box, angle: { from: (p.turns - 1) * 90, to: p.turns * 90 }, duration: 120, ease: 'Sine.Out' });
        this.updateWater();
        if (this.solved()) this.onStageDone();
    }

    private onStageDone ()
    {
        this.ready = false;
        this.stopTimer();
        sfx.bloom();
        for (const p of this.pipes) if (p.leaf) burst(this, p.leaf.x, p.leaf.y, '#ff8fc7', 6);
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(700, () => this.win()); return; }
        this.time.delayedCall(1000, () =>
        {
            if (!this.isPlaying) return;
            this.children.getByName('source')?.destroy();
            this.buildStage();
            void this.beginStage();
        });
    }
}
