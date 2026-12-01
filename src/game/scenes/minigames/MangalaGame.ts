import { GameObjects } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, chalkStyle, textStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, floatText, wait } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface MangalaSettings
{
    stonesPerPit: number;
    /** How many moves ahead the computer looks (1–5). */
    aiDepth: number;
}

/*
 * Board indexes in sowing order (counter-clockwise):
 *   0–5   your pits, left to right (bottom row)
 *   6     your store (right)
 *   7–12  computer's pits, right to left (top row)
 *   13    computer's store (left)
 */
const MY_STORE = 6;
const AI_STORE = 13;
const PIT_R = 60;
const ROW_AI = 840;
const ROW_ME = 1090;
const STEP = 126;
const FIRST_X = GAME_WIDTH / 2 - 2.5 * STEP;

interface MoveResult { board: number[]; again: boolean; path: number[]; captured: number; over: boolean }

const isMine = (i: number) => i >= 0 && i <= 5;
const isAi = (i: number) => i >= 7 && i <= 12;
const storeOf = (me: boolean) => (me ? MY_STORE : AI_STORE);

/** Plays one move by the rules of Mangala and returns the new board (pure, also used by the computer). */
function play (start: number[], pit: number, me: boolean): MoveResult
{
    const board = [...start];
    const path: number[] = [];
    let stones = board[pit];
    board[pit] = 0;
    let pos = pit;
    const skip = storeOf(!me);
    if (stones === 1)
    {
        // A single stone moves to the next pit
        pos = (pos + 1) % 14;
        if (pos === skip) pos = (pos + 1) % 14;
        board[pos]++;
        path.push(pos);
    }
    else
    {
        // The first stone goes back into the pit it was taken from
        board[pit]++;
        path.push(pit);
        stones--;
        while (stones > 0)
        {
            pos = (pos + 1) % 14;
            if (pos === skip) continue;
            board[pos]++;
            path.push(pos);
            stones--;
        }
    }

    let again = pos === storeOf(me);
    let captured = 0;
    const own = me ? isMine : isAi;
    const theirs = me ? isAi : isMine;
    if (!again && theirs(pos) && board[pos] % 2 === 0)
    {
        // Making an opponent's pit even captures it
        captured = board[pos];
        board[storeOf(me)] += board[pos];
        board[pos] = 0;
    }
    else if (!again && own(pos) && board[pos] === 1 && board[12 - pos] > 0)
    {
        // Last stone in your own empty pit: take it and the stones opposite
        captured = board[12 - pos] + 1;
        board[storeOf(me)] += captured;
        board[pos] = 0;
        board[12 - pos] = 0;
    }

    // Game ends when a side is empty; whoever emptied their side takes the other side's stones
    const mineLeft = board.slice(0, 6).reduce((a, b) => a + b, 0);
    const aiLeft = board.slice(7, 13).reduce((a, b) => a + b, 0);
    let over = false;
    if (mineLeft === 0 || aiLeft === 0)
    {
        over = true;
        again = false;
        if (mineLeft === 0) { board[MY_STORE] += aiLeft; for (let i = 7; i <= 12; i++) board[i] = 0; }
        else { board[AI_STORE] += mineLeft; for (let i = 0; i <= 5; i++) board[i] = 0; }
    }
    return { board, again, path, captured, over };
}

function search (board: number[], depth: number, aiTurn: boolean, alpha: number, beta: number): number
{
    const moves = (aiTurn ? [7, 8, 9, 10, 11, 12] : [0, 1, 2, 3, 4, 5]).filter(i => board[i] > 0);
    if (depth === 0 || !moves.length) return board[AI_STORE] - board[MY_STORE];
    let best = aiTurn ? -Infinity : Infinity;
    for (const m of moves)
    {
        const r = play(board, m, !aiTurn);
        const v = r.over
            ? (r.board[AI_STORE] - r.board[MY_STORE]) * 10
            : search(r.board, depth - 1, r.again ? aiTurn : !aiTurn, alpha, beta);
        if (aiTurn) { best = Math.max(best, v); alpha = Math.max(alpha, v); }
        else { best = Math.min(best, v); beta = Math.min(beta, v); }
        if (beta <= alpha) break;
    }
    return best;
}

/** Mangala, the traditional Turkish stone game, against the computer. Collect more stones in your store. */
export class MangalaGame extends BaseMinigame<MangalaSettings>
{
    private board: number[];
    private pits: { x: number; y: number; count: GameObjects.Text; stones: GameObjects.Graphics; ring: GameObjects.Arc }[];
    private myTurn: boolean;
    private busy: boolean;
    private info: GameObjects.Text;

    constructor ()
    {
        super('MangalaGame');
    }

    protected setupGame ()
    {
        const n = this.settings.stonesPerPit;
        this.board = [n, n, n, n, n, n, 0, n, n, n, n, n, n, 0];
        this.myTurn = true;
        this.busy = true;

        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.3).fillRoundedRect(28, ROW_AI - 150, GAME_WIDTH - 44, ROW_ME - ROW_AI + 300, 120);
        g.fillStyle(0xb7834d, 1).fillRoundedRect(20, ROW_AI - 160, GAME_WIDTH - 40, ROW_ME - ROW_AI + 300, 120);
        g.lineStyle(8, 0x8a5a3b, 1).strokeRoundedRect(20, ROW_AI - 160, GAME_WIDTH - 40, ROW_ME - ROW_AI + 300, 120);

        this.pits = Array.from({ length: 14 }, (_, i) =>
        {
            let x: number, y: number;
            if (i <= 5) { x = FIRST_X + i * STEP; y = ROW_ME; }
            else if (i === MY_STORE) { x = GAME_WIDTH - 95; y = (ROW_AI + ROW_ME) / 2; }
            else if (i <= 12) { x = FIRST_X + (12 - i) * STEP; y = ROW_AI; }
            else { x = 95; y = (ROW_AI + ROW_ME) / 2; }
            const store = i === MY_STORE || i === AI_STORE;
            if (store) g.fillStyle(0x7a4f2c, 1).fillRoundedRect(x - 55, y - 220, 110, 440, 55);
            else g.fillStyle(0x7a4f2c, 1).fillCircle(x, y, PIT_R);
            const ring = this.add.circle(x, y, store ? 0 : PIT_R + 6).setStrokeStyle(8, toNum(COLORS.accent)).setVisible(false);
            const stones = this.add.graphics();
            const count = this.add.text(x, store ? y + 270 : (i <= 5 ? y + 115 : y - 115), '', textStyle(46, { color: COLORS.chalk, fontStyle: '700' }))
                .setOrigin(0.5);
            if (!store && i <= 5)
            {
                this.add.zone(x, y, STEP, 260).setInteractive({ useHandCursor: true }).on('pointerdown', () => void this.playerMove(i));
            }
            return { x, y, count, stones, ring };
        });
        this.add.text(95, ROW_AI - 220, '🤖', textStyle(60)).setOrigin(0.5);
        this.add.text(GAME_WIDTH - 95, ROW_ME + 230, '🧑', textStyle(60)).setOrigin(0.5);
        this.info = this.add.text(GAME_WIDTH / 2, 470, '', chalkStyle(56, { color: COLORS.accent })).setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2, 1500, GT.mangalaRules, textStyle(36, {
            color: COLORS.chalk, wordWrap: { width: 960, useAdvancedWrap: true }, lineSpacing: 6
        })).setOrigin(0.5, 0);
        this.render();
    }

    protected startGame ()
    {
        this.busy = false;
        this.info.setText(GT.c4YourTurn);
        this.highlightMoves();
    }

    private render ()
    {
        this.pits.forEach((p, i) =>
        {
            const n = this.board[i];
            p.count.setText(`${n}`);
            p.stones.clear();
            const store = i === MY_STORE || i === AI_STORE;
            // Draw up to 20 stones as little pebbles in a loose spiral
            for (let k = 0; k < Math.min(n, 20); k++)
            {
                const a = k * 2.4;
                const rad = store ? 0 : Math.min(48, 10 + k * 3.2);
                const sx = p.x + Math.cos(a) * (store ? 30 : rad);
                const sy = p.y + (store ? (k - Math.min(n, 20) / 2) * 18 : Math.sin(a) * rad);
                p.stones.fillStyle([0x4fd1d9, 0xff8fc7, 0xffc93c, 0xb388eb][k % 4], 1).fillCircle(sx, sy, 12);
            }
        });
        this.setLeftPill(`🧑 ${this.board[MY_STORE]}`);
        this.setRightPill(`🤖 ${this.board[AI_STORE]}`);
    }

    private highlightMoves ()
    {
        this.pits.forEach((p, i) => p.ring.setVisible(this.myTurn && !this.busy && isMine(i) && this.board[i] > 0));
    }

    /** Replays the sowing stone by stone so it can be followed. */
    private async animate (from: number[], result: MoveResult, me: boolean, pit: number)
    {
        const shown = [...from];
        shown[pit] = 0;
        this.board = shown;
        this.render();
        for (const pos of result.path)
        {
            await wait(this, 150);
            if (!this.isPlaying) return;
            shown[pos]++;
            this.render();
            sfx.note(440 + (pos % 7) * 50, 0.08);
        }
        await wait(this, 200);
        this.board = result.board;
        this.render();
        if (result.captured)
        {
            const store = this.pits[storeOf(me)];
            burst(this, store.x, store.y, COLORS.accent, 14);
            floatText(this, store.x, store.y - 260, `+${result.captured}`, COLORS.accent, 70);
            sfx.coin();
            vibrate(30);
        }
        if (result.again) floatText(this, GAME_WIDTH / 2, 600, GT.mangalaAgain, COLORS.accent, 60);
    }

    private async playerMove (pit: number)
    {
        if (!this.isPlaying || this.busy || !this.myTurn || this.board[pit] === 0) return;
        this.busy = true;
        this.highlightMoves();
        sfx.tap();
        const result = play(this.board, pit, true);
        await this.animate(this.board, result, true, pit);
        if (!this.isPlaying) return;
        this.afterMove(result, true);
    }

    private afterMove (result: MoveResult, me: boolean)
    {
        if (result.over) { this.finish(); return; }
        this.myTurn = result.again ? me : !me;
        if (this.myTurn)
        {
            this.busy = false;
            this.info.setText(GT.c4YourTurn);
            this.highlightMoves();
            return;
        }
        this.info.setText(GT.c4Thinking);
        this.time.delayedCall(600, () => void this.aiMove());
    }

    private async aiMove ()
    {
        if (!this.isPlaying) return;
        const moves = [7, 8, 9, 10, 11, 12].filter(i => this.board[i] > 0);
        let best = -Infinity, choice = moves[0];
        for (const m of moves)
        {
            const r = play(this.board, m, false);
            const v = r.over
                ? (r.board[AI_STORE] - r.board[MY_STORE]) * 10
                : search(r.board, this.settings.aiDepth - 1, r.again, -Infinity, Infinity);
            if (v > best || (v === best && Math.random() < 0.5)) { best = v; choice = m; }
        }
        this.pits[choice].ring.setVisible(true).setStrokeStyle(8, toNum(COLORS.danger));
        await wait(this, 350);
        this.pits[choice].ring.setVisible(false).setStrokeStyle(8, toNum(COLORS.accent));
        const result = play(this.board, choice, false);
        await this.animate(this.board, result, false, choice);
        if (!this.isPlaying) return;
        this.afterMove(result, false);
    }

    private finish ()
    {
        const me = this.board[MY_STORE], ai = this.board[AI_STORE];
        this.resultNote = GT.pongFinal(me, ai);
        if (me > ai) this.time.delayedCall(600, () => this.win());
        else this.time.delayedCall(600, () => this.lose(me === ai ? GT.c4Draw : GT.mangalaLost));
    }
}
