import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, floatText, makeTexture, roundRectPath } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface ConnectFourSettings
{
    /** Search depth of the computer per match (higher = stronger). Win the majority of matches. */
    aiDepth: number[];
}

const COLS = 7;
const ROWS = 6;
const CELL = 140;
const LEFT = (GAME_WIDTH - COLS * CELL) / 2;
const TOP = 560;
const ME = 1;
const AI = 2;
const DISC = [0, 0xe5484d, 0xffc93c];

type Board = number[][];

function winner (b: Board): number
{
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
    {
        const p = b[r][c];
        if (!p) continue;
        for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]])
        {
            let k = 1;
            while (k < 4 && b[r + dr * k]?.[c + dc * k] === p) k++;
            if (k === 4) return p;
        }
    }
    return 0;
}

function dropRow (b: Board, c: number)
{
    for (let r = ROWS - 1; r >= 0; r--) if (!b[r][c]) return r;
    return -1;
}

/** Scores every window of four cells for the computer (positive is good for it). */
function evaluate (b: Board)
{
    let score = 0;
    for (let r = 0; r < ROWS; r++) if (b[r][3] === AI) score += 3; else if (b[r][3] === ME) score -= 3;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
    {
        for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]])
        {
            let ai = 0, me = 0, empty = 0;
            for (let k = 0; k < 4; k++)
            {
                const v = b[r + dr * k]?.[c + dc * k];
                if (v === undefined) { ai = -9; break; }
                if (v === AI) ai++; else if (v === ME) me++; else empty++;
            }
            if (ai < 0) continue;
            if (ai === 3 && empty === 1) score += 6;
            else if (ai === 2 && empty === 2) score += 2;
            if (me === 3 && empty === 1) score -= 8;
            else if (me === 2 && empty === 2) score -= 2;
        }
    }
    return score;
}

function minimax (b: Board, depth: number, alpha: number, beta: number, maximizing: boolean): number
{
    const w = winner(b);
    if (w === AI) return 100000 + depth;
    if (w === ME) return -100000 - depth;
    const moves = [3, 2, 4, 1, 5, 0, 6].filter(c => dropRow(b, c) >= 0);
    if (!moves.length) return 0;
    if (depth === 0) return evaluate(b);
    let best = maximizing ? -Infinity : Infinity;
    for (const c of moves)
    {
        const r = dropRow(b, c);
        b[r][c] = maximizing ? AI : ME;
        const v = minimax(b, depth - 1, alpha, beta, !maximizing);
        b[r][c] = 0;
        if (maximizing) { best = Math.max(best, v); alpha = Math.max(alpha, v); }
        else { best = Math.min(best, v); beta = Math.min(beta, v); }
        if (beta <= alpha) break;
    }
    return best;
}

/** Connect four against the computer. It gets smarter every match; win the majority. */
export class ConnectFourGame extends BaseMinigame<ConnectFourSettings>
{
    private board: Board;
    private discs: GameObjects.Arc[];
    private match: number;
    private myWins: number;
    private aiWins: number;
    private turn: number;
    private busy: boolean;
    private hover: GameObjects.Arc;
    private info: GameObjects.Text;

    constructor ()
    {
        super('ConnectFourGame');
    }

    protected setupGame ()
    {
        this.match = 0;
        this.myWins = 0;
        this.aiWins = 0;
        this.discs = [];
        this.busy = true;

        // Frame with real holes (cut out of the texture), so falling discs show through them
        const fw = COLS * CELL + 40, fh = ROWS * CELL + 40;
        makeTexture(this, 'arc-c4-frame', fw, fh, ctx =>
        {
            ctx.fillStyle = '#2563c9';
            roundRectPath(ctx, 0, 0, fw, fh, 30);
            ctx.fill();
            ctx.globalCompositeOperation = 'destination-out';
            for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
            {
                ctx.beginPath();
                ctx.arc(20 + c * CELL + CELL / 2, 20 + r * CELL + CELL / 2, CELL * 0.4, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
        });
        this.add.rectangle(GAME_WIDTH / 2, TOP + ROWS * CELL / 2, fw - 20, fh - 20, toNum(COLORS.board), 0.6);
        this.add.image(LEFT - 20, TOP - 20, 'arc-c4-frame').setOrigin(0).setDepth(4);
        this.hover = this.add.circle(0, TOP - 90, CELL * 0.38, DISC[ME], 0.6).setVisible(false);
        this.info = this.add.text(GAME_WIDTH / 2, 380, '', chalkStyle(54, { color: COLORS.accent })).setOrigin(0.5);

        this.input.on('pointermove', (p: Input.Pointer) => this.showHover(p.x));
        this.input.on('pointerdown', (p: Input.Pointer) => this.showHover(p.x));
        this.input.on('pointerup', (p: Input.Pointer) =>
        {
            this.hover.setVisible(false);
            const c = Math.floor((p.x - LEFT) / CELL);
            if (p.y > TOP - 200 && c >= 0 && c < COLS) this.playerMove(c);
        });
        this.newMatch();
    }

    protected startGame ()
    {
        void this.beginMatch();
    }

    private newMatch ()
    {
        for (const d of this.discs) d.destroy();
        this.discs = [];
        this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
        // Players take turns starting
        this.turn = this.match % 2 === 0 ? ME : AI;
        this.setLeftPill(`🔴 ${this.myWins}`);
        this.setRightPill(`🟡 ${this.aiWins}`);
    }

    private async beginMatch ()
    {
        this.busy = true;
        await this.banner(GT.c4Match(this.match + 1, this.settings.aiDepth.length));
        if (!this.isPlaying) return;
        this.nextTurn();
    }

    private nextTurn ()
    {
        if (this.turn === ME)
        {
            this.busy = false;
            this.info.setText(GT.c4YourTurn);
        }
        else
        {
            this.busy = true;
            this.info.setText(GT.c4Thinking);
            this.time.delayedCall(450, () => this.aiMove());
        }
    }

    private showHover (x: number)
    {
        if (this.busy || !this.isPlaying) return;
        const c = Math.floor((x - LEFT) / CELL);
        if (c < 0 || c >= COLS) { this.hover.setVisible(false); return; }
        this.hover.setVisible(true).setX(LEFT + c * CELL + CELL / 2);
    }

    private playerMove (c: number)
    {
        if (this.busy || !this.isPlaying || dropRow(this.board, c) < 0) return;
        this.busy = true;
        this.drop(c, ME);
    }

    private aiMove ()
    {
        if (!this.isPlaying) return;
        const depth = this.settings.aiDepth[this.match] ?? 4;
        let best = -Infinity;
        let choices: number[] = [];
        for (const c of [3, 2, 4, 1, 5, 0, 6])
        {
            const r = dropRow(this.board, c);
            if (r < 0) continue;
            this.board[r][c] = AI;
            const v = minimax(this.board, depth - 1, -Infinity, Infinity, false);
            this.board[r][c] = 0;
            if (v > best) { best = v; choices = [c]; }
            else if (v === best) choices.push(c);
        }
        // Ties are broken at random, so matches don't repeat
        this.drop(choices[Math.floor(Math.random() * choices.length)], AI);
    }

    private drop (c: number, who: number)
    {
        const r = dropRow(this.board, c);
        this.board[r][c] = who;
        const x = LEFT + c * CELL + CELL / 2;
        const disc = this.add.circle(x, TOP - 90, CELL * 0.4, DISC[who]).setStrokeStyle(6, 0x000000, 0.2).setDepth(3);
        this.discs.push(disc);
        this.tweens.add({
            targets: disc, y: TOP + r * CELL + CELL / 2, duration: 180 + r * 50, ease: 'Bounce.Out',
            onComplete: () =>
            {
                sfx.tap();
                vibrate(10);
                this.afterMove();
            }
        });
    }

    private afterMove ()
    {
        if (!this.isPlaying) return;
        const w = winner(this.board);
        const full = this.board[0].every(v => v);
        if (!w && !full)
        {
            this.turn = this.turn === ME ? AI : ME;
            this.nextTurn();
            return;
        }
        this.busy = true;
        if (w === ME) { this.myWins++; sfx.good(); burst(this, GAME_WIDTH / 2, TOP + 300, COLORS.accent, 20); this.info.setText(GT.c4YouWin); }
        else if (w === AI) { this.aiWins++; sfx.bad(); this.info.setText(GT.c4AiWins); }
        else { floatText(this, GAME_WIDTH / 2, 900, GT.c4Draw, COLORS.chalk, 80); this.info.setText(GT.c4Draw); }
        this.setLeftPill(`🔴 ${this.myWins}`);
        this.setRightPill(`🟡 ${this.aiWins}`);

        const needed = Math.floor(this.settings.aiDepth.length / 2) + 1;
        if (this.myWins >= needed) { this.time.delayedCall(1200, () => this.win()); return; }
        if (this.aiWins >= needed) { this.time.delayedCall(1200, () => this.lose(GT.c4Lost)); return; }
        // A draw replays the same match
        if (w) this.match++;
        this.time.delayedCall(1500, () =>
        {
            if (!this.isPlaying) return;
            this.newMatch();
            void this.beginMatch();
        });
    }
}
