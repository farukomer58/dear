import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, PALETTE, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, randInt } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface FloodStage
{
    size: number;
    colors: number;
    /** Moves allowed on top of what a simple greedy strategy needs. */
    spare: number;
}

export interface FloodSettings
{
    stages: FloodStage[];
}

const BOARD = 900;
const TOP = 460;

/** Flood the board from the top-left corner: pick a colour and every connected tile joins your area. */
export class FloodGame extends BaseMinigame<FloodSettings>
{
    private board: number[];
    private rects: GameObjects.Rectangle[];
    private buttons: GameObjects.Container[];
    private stageIndex: number;
    private movesLeft: number;
    private info: GameObjects.Text;
    private ready: boolean;

    constructor ()
    {
        super('FloodGame');
    }

    protected setupGame ()
    {
        this.stageIndex = 0;
        this.rects = [];
        this.buttons = [];
        this.ready = false;
        this.info = this.add.text(GAME_WIDTH / 2, 380, '', chalkStyle(52, { color: COLORS.accent })).setOrigin(0.5);
        // Marks the corner the flood starts from
        this.add.rectangle((GAME_WIDTH - BOARD) / 2, TOP, 34, 34, 0xffffff).setDepth(3).setAngle(45);
        this.buildStage();
    }

    protected startGame ()
    {
        void this.begin();
    }

    private async begin ()
    {
        await this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        this.ready = true;
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private neighbours (i: number, n: number)
    {
        const r = Math.floor(i / n), c = i % n;
        const out: number[] = [];
        if (r > 0) out.push(i - n);
        if (r < n - 1) out.push(i + n);
        if (c > 0) out.push(i - 1);
        if (c < n - 1) out.push(i + 1);
        return out;
    }

    /** Indexes of the area connected to the top-left tile. */
    private region (board: number[], n: number)
    {
        const color = board[0];
        const seen = new Set([0]);
        const stack = [0];
        while (stack.length)
        {
            for (const nb of this.neighbours(stack.pop()!, n))
            {
                if (!seen.has(nb) && board[nb] === color) { seen.add(nb); stack.push(nb); }
            }
        }
        return seen;
    }

    private fill (board: number[], n: number, color: number)
    {
        for (const i of this.region(board, n)) board[i] = color;
    }

    /** Moves a greedy player (always the colour that grows the area most) needs: the move budget. */
    private greedyMoves (start: number[], n: number, colors: number)
    {
        const board = [...start];
        let moves = 0;
        while (this.region(board, n).size < n * n && moves < 100)
        {
            let best = -1, bestSize = -1;
            for (let c = 0; c < colors; c++)
            {
                if (c === board[0]) continue;
                const copy = [...board];
                this.fill(copy, n, c);
                const size = this.region(copy, n).size;
                if (size > bestSize) { bestSize = size; best = c; }
            }
            this.fill(board, n, best);
            moves++;
        }
        return moves;
    }

    private buildStage ()
    {
        for (const r of this.rects) r.destroy();
        for (const b of this.buttons) b.destroy();
        const { size: n, colors } = this.stage;
        this.board = Array.from({ length: n * n }, () => randInt(0, colors - 1));
        this.movesLeft = this.greedyMoves(this.board, n, colors) + this.stage.spare;
        const cell = BOARD / n;
        this.rects = this.board.map((_, i) =>
            this.add.rectangle((GAME_WIDTH - BOARD) / 2 + (i % n) * cell + cell / 2, TOP + Math.floor(i / n) * cell + cell / 2, cell + 1, cell + 1));

        const w = Math.min(170, (980 - (colors - 1) * 16) / colors);
        this.buttons = [...Array(colors).keys()].map(c =>
            createButton(this, GAME_WIDTH / 2 + (c - (colors - 1) / 2) * (w + 16), 1560, '', () => this.choose(c), {
                width: w, height: w, radius: w / 2, color: PALETTE[c], shade: '#1d1d26'
            }));
        this.redraw();
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
    }

    private redraw ()
    {
        this.board.forEach((c, i) => this.rects[i].setFillStyle(toNum(PALETTE[c])));
        const n = this.stage.size;
        const pct = Math.round(this.region(this.board, n).size / (n * n) * 100);
        this.info.setText(`🌊 %${pct}`);
        this.setRightPill(GT.movesLeft(this.movesLeft));
        this.buttons.forEach((b, c) => b.setAlpha(c === this.board[0] ? 0.35 : 1));
    }

    private choose (color: number)
    {
        if (!this.isPlaying || !this.ready || color === this.board[0] || this.movesLeft <= 0) return;
        const n = this.stage.size;
        const before = this.region(this.board, n).size;
        this.fill(this.board, n, color);
        this.movesLeft--;
        const after = this.region(this.board, n).size;
        sfx.note(330 + Math.min(600, (after - before) * 20), 0.2);
        vibrate(8);
        this.redraw();
        if (after === n * n) { this.onStageDone(); return; }
        if (this.movesLeft <= 0) this.time.delayedCall(400, () => this.lose(GT.outOfMoves));
    }

    private onStageDone ()
    {
        this.ready = false;
        sfx.coin();
        burst(this, GAME_WIDTH / 2, TOP + BOARD / 2, COLORS.accent, 20);
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(600, () => this.win()); return; }
        this.time.delayedCall(800, () =>
        {
            if (!this.isPlaying) return;
            this.buildStage();
            void this.begin();
        });
    }
}
