import { GameObjects, Time } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, createButton, createTile, shuffled, type Tile } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface MinesStage
{
    cols: number;
    rows: number;
    mines: number;
}

export interface MinesSettings
{
    stages: MinesStage[];
    /** Mines you may step on (they are marked and you continue). 1 = classic. */
    lives: number;
}

interface Cell { tile: Tile; mine: boolean; open: boolean; flag: boolean; count: number; r: number; c: number }

const TOP = 470;
const MAX_W = 1000;
const MAX_H = 1250;
const LONG_PRESS_MS = 380;
const NUMBER_COLORS = ['', '#3d8bfd', '#2fa866', '#e5484d', '#6c3fb5', '#b3363a', '#1f9ea6', '#2b2a33', '#5c5a66'];

/** Minesweeper. The first tap is always safe. Long-press or the flag mode marks a mine. */
export class MinesGame extends BaseMinigame<MinesSettings>
{
    private cells: Cell[];
    private stageIndex: number;
    private placed: boolean;
    private flagMode: boolean;
    private lives: number;
    private modeButton: GameObjects.Container;
    private pressTimer?: Time.TimerEvent;
    private longPressed: boolean;

    constructor ()
    {
        super('MinesGame');
    }

    protected setupGame ()
    {
        this.cells = [];
        this.stageIndex = 0;
        this.flagMode = false;
        this.lives = this.settings.lives;
        this.modeButton = createButton(this, GAME_WIDTH / 2, 360, '', () => this.toggleMode(), {
            width: 460, height: 100, fontSize: 44, color: COLORS.paper, shade: '#d8ccb4', textColor: COLORS.ink
        });
        this.updateMode();
        this.buildStage();
    }

    protected startGame ()
    {
        void this.banner(GT.stage(1, this.settings.stages.length));
    }

    private get stage () { return this.settings.stages[this.stageIndex]; }

    private toggleMode ()
    {
        this.flagMode = !this.flagMode;
        this.updateMode();
    }

    private updateMode ()
    {
        (this.modeButton.list[1] as GameObjects.Text).setText(this.flagMode ? GT.minesFlagMode : GT.minesDigMode);
    }

    private buildStage ()
    {
        for (const c of this.cells) c.tile.box.destroy();
        const { cols, rows } = this.stage;
        const size = Math.floor(Math.min(MAX_W / cols, MAX_H / rows));
        const left = (GAME_WIDTH - cols * size) / 2;
        this.placed = false;
        this.cells = [];
        for (let r = 0; r < rows; r++)
        {
            for (let c = 0; c < cols; c++)
            {
                const tile = createTile(this, left + c * size + size / 2, TOP + r * size + size / 2, size - 6, size - 6, '', {
                    color: '#8fcf72', radius: 12, fontSize: Math.round(size * 0.55)
                });
                const cell: Cell = { tile, mine: false, open: false, flag: false, count: 0, r, c };
                tile.box.setInteractive();
                tile.box.on('pointerdown', () => this.onDown(cell));
                tile.box.on('pointerup', () => this.onUp(cell));
                tile.box.on('pointerout', () => this.pressTimer?.remove());
                this.cells.push(cell);
            }
        }
        this.setLeftPill(GT.stageShort(this.stageIndex + 1, this.settings.stages.length));
        this.updateHud();
    }

    private at (r: number, c: number) { return this.cells.find(x => x.r === r && x.c === c); }

    private neighbours (cell: Cell)
    {
        const out: Cell[] = [];
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++)
        {
            if (!dr && !dc) continue;
            const n = this.at(cell.r + dr, cell.c + dc);
            if (n) out.push(n);
        }
        return out;
    }

    /** Mines are placed after the first tap, away from it, so the start is always safe. */
    private placeMines (first: Cell)
    {
        const safe = new Set([first, ...this.neighbours(first)]);
        for (const cell of shuffled(this.cells.filter(c => !safe.has(c))).slice(0, this.stage.mines)) cell.mine = true;
        for (const cell of this.cells) cell.count = this.neighbours(cell).filter(n => n.mine).length;
        this.placed = true;
    }

    private onDown (cell: Cell)
    {
        if (!this.isPlaying) return;
        this.longPressed = false;
        this.pressTimer?.remove();
        this.pressTimer = this.time.delayedCall(LONG_PRESS_MS, () =>
        {
            this.longPressed = true;
            this.flag(cell);
            vibrate(30);
        });
    }

    private onUp (cell: Cell)
    {
        this.pressTimer?.remove();
        if (!this.isPlaying || this.longPressed) return;
        if (this.flagMode) this.flag(cell);
        else this.dig(cell);
    }

    private flag (cell: Cell)
    {
        if (cell.open) return;
        cell.flag = !cell.flag;
        cell.tile.text.setText(cell.flag ? '🚩' : '');
        sfx.flip();
        this.updateHud();
    }

    private dig (cell: Cell)
    {
        if (cell.open || cell.flag) return;
        if (!this.placed) this.placeMines(cell);
        if (cell.mine)
        {
            this.hitMine(cell);
            return;
        }
        sfx.tap();
        // Flood-open empty areas
        const queue = [cell];
        while (queue.length)
        {
            const cur = queue.pop()!;
            if (cur.open || cur.flag || cur.mine) continue;
            this.open(cur);
            if (cur.count === 0) queue.push(...this.neighbours(cur));
        }
        this.updateHud();
        if (this.cells.every(c => c.mine || c.open)) this.onStageDone();
    }

    private open (cell: Cell)
    {
        cell.open = true;
        cell.tile.paint((cell.r + cell.c) % 2 ? '#f2e6cf' : '#ebdcc0', undefined, '');
        cell.tile.text.setText(cell.count ? `${cell.count}` : '').setColor(NUMBER_COLORS[cell.count] ?? COLORS.ink);
    }

    private hitMine (cell: Cell)
    {
        cell.open = true;
        cell.tile.paint(COLORS.danger, undefined, '');
        cell.tile.text.setText('💣');
        sfx.boom();
        vibrate(250);
        this.cameras.main.shake(250, 0.012);
        burst(this, cell.tile.box.x, cell.tile.box.y, COLORS.danger, 14);
        this.lives--;
        this.updateHud();
        if (this.lives > 0)
        {
            if (this.cells.every(c => c.mine || c.open)) this.onStageDone();
            return;
        }
        for (const c of this.cells) if (c.mine && !c.open) c.tile.text.setText('💣');
        this.time.delayedCall(700, () => this.lose(GT.minesLost));
    }

    private updateHud ()
    {
        const flags = this.cells.filter(c => c.flag).length;
        const opened = this.cells.filter(c => c.mine && c.open).length;
        this.setRightPill(`💣 ${this.stage.mines - flags - opened}  ${GT.lives(this.lives, this.settings.lives)}`);
    }

    private onStageDone ()
    {
        sfx.coin();
        for (const c of this.cells) if (c.mine && !c.open) c.tile.text.setText('🚩');
        this.stageIndex++;
        if (this.stageIndex >= this.settings.stages.length) { this.time.delayedCall(600, () => this.win()); return; }
        this.time.delayedCall(900, () =>
        {
            if (!this.isPlaying) return;
            this.buildStage();
            void this.banner(GT.stage(this.stageIndex + 1, this.settings.stages.length));
        });
    }
}
