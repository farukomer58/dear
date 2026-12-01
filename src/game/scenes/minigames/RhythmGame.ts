import { GameObjects, Input } from 'phaser';
import { GT } from '../../config/gameText';
import { COLORS, GAME_WIDTH, PALETTE, chalkStyle, toNum } from '../../config/theme';
import { sfx, vibrate } from '../../systems/sfx';
import { burst, floatText, makeTexture, randInt, roundRectPath } from '../../ui/widgets';
import { BaseMinigame } from './BaseMinigame';

export interface RhythmSong
{
    bpm: number;
    notes: number;
    /** Fall speed in px/s. */
    speed: number;
    /** Chance (0–1) that a note is a two-lane chord. */
    chordChance: number;
    /** Chance that a note comes on the half beat (faster patterns). */
    halfBeatChance: number;
}

export interface RhythmSettings
{
    songs: RhythmSong[];
    /** Health lost per missed note and won per hit (health is 0–100). */
    missDamage: number;
    hitHeal: number;
}

interface Note { sprite: GameObjects.Image; lane: number; time: number; done: boolean }

const LANES = 4;
const LANE_W = 230;
const LEFT = (GAME_WIDTH - LANES * LANE_W) / 2;
const HIT_Y = 1560;
const SPAWN_Y = 330;
const PERFECT_MS = 70;
const GOOD_MS = 150;
/** Pentatonic notes per lane, so tapping along makes a tune. */
const LANE_FREQ = [392, 440, 523, 587];

/** Notes fall in four lanes; tap the lane when a note reaches the line. Three songs, each faster. */
export class RhythmGame extends BaseMinigame<RhythmSettings>
{
    private notes: Note[];
    private songIndex: number;
    private songTime: number;
    private playing: boolean;
    private health: number;
    private combo: number;
    private hits: number;
    private healthBar: GameObjects.Rectangle;
    private pads: GameObjects.Rectangle[];
    private comboText: GameObjects.Text;
    private lastNoteTime: number;

    constructor ()
    {
        super('RhythmGame');
    }

    protected setupGame ()
    {
        this.notes = [];
        this.songIndex = 0;
        this.playing = false;
        this.health = 100;
        this.combo = 0;
        this.hits = 0;

        makeTexture(this, 'arc-note', 200, 70, ctx =>
        {
            ctx.fillStyle = '#ffffff';
            roundRectPath(ctx, 4, 4, 192, 62, 30); ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.15)';
            ctx.fillRect(34, 46, 132, 14);
        });

        this.add.rectangle(GAME_WIDTH / 2, (SPAWN_Y + 1720) / 2, LANES * LANE_W + 20, 1720 - SPAWN_Y + 40, 0x0d1220, 0.75);
        for (let i = 1; i < LANES; i++) this.add.rectangle(LEFT + i * LANE_W, (SPAWN_Y + 1720) / 2, 3, 1720 - SPAWN_Y, 0xffffff, 0.12);
        this.add.rectangle(GAME_WIDTH / 2, HIT_Y, LANES * LANE_W, 10, 0xffffff, 0.9).setDepth(3);
        this.pads = Array.from({ length: LANES }, (_, i) =>
            this.add.rectangle(LEFT + i * LANE_W + LANE_W / 2, 1660, LANE_W - 16, 120, toNum(PALETTE[i]), 0.35).setStrokeStyle(4, toNum(PALETTE[i])).setDepth(3));

        this.add.rectangle(GAME_WIDTH / 2, 1790, 800, 30, 0x000000, 0.4);
        this.healthBar = this.add.rectangle(GAME_WIDTH / 2 - 400, 1790, 800, 30, toNum(COLORS.success)).setOrigin(0, 0.5);
        this.comboText = this.add.text(GAME_WIDTH / 2, 900, '', chalkStyle(90, { color: COLORS.accent })).setOrigin(0.5).setAlpha(0.8).setDepth(2);

        this.input.on('pointerdown', (p: Input.Pointer) =>
        {
            if (p.y < SPAWN_Y) return;
            const lane = Math.floor((p.x - LEFT) / LANE_W);
            if (lane >= 0 && lane < LANES) this.tapLane(lane);
        });
        this.setLeftPill(GT.stageShort(1, this.settings.songs.length));
        this.setRightPill(GT.rhythmCombo(0));
    }

    protected startGame ()
    {
        void this.beginSong();
    }

    private get song () { return this.settings.songs[this.songIndex]; }
    /** Time (ms) a note needs to fall from the spawn point to the line. */
    private get travelMs () { return (HIT_Y - SPAWN_Y) / this.song.speed * 1000; }

    private async beginSong ()
    {
        this.setLeftPill(GT.stageShort(this.songIndex + 1, this.settings.songs.length));
        await this.banner(GT.rhythmSong(this.songIndex + 1, this.settings.songs.length));
        if (!this.isPlaying) return;
        this.buildChart();
        this.songTime = -this.travelMs;
        this.playing = true;
    }

    private buildChart ()
    {
        const beat = 60000 / this.song.bpm;
        let t = 600;
        let prev = -1;
        for (let i = 0; i < this.song.notes; i++)
        {
            let lane = randInt(0, LANES - 1);
            if (lane === prev && Math.random() < 0.6) lane = (lane + randInt(1, LANES - 1)) % LANES;
            prev = lane;
            this.addNote(lane, t);
            if (Math.random() < this.song.chordChance) this.addNote((lane + randInt(1, LANES - 1)) % LANES, t);
            t += Math.random() < this.song.halfBeatChance ? beat / 2 : beat;
        }
        this.lastNoteTime = t;
    }

    private addNote (lane: number, time: number)
    {
        if (this.notes.some(n => n.lane === lane && n.time === time)) return;
        const sprite = this.add.image(LEFT + lane * LANE_W + LANE_W / 2, SPAWN_Y - 100, 'arc-note').setTint(toNum(PALETTE[lane])).setDepth(4).setVisible(false);
        this.notes.push({ sprite, lane, time, done: false });
    }

    update (_time: number, delta: number)
    {
        if (!this.isPlaying || !this.playing) return;
        this.songTime += delta;
        const travel = this.travelMs;
        for (const n of this.notes)
        {
            if (n.done) continue;
            const untilHit = n.time - this.songTime;
            if (untilHit > travel + 100) continue;
            n.sprite.setVisible(true);
            n.sprite.y = HIT_Y - untilHit / 1000 * this.song.speed;
            if (untilHit < -GOOD_MS) this.miss(n);
        }
        if (this.songTime > this.lastNoteTime + 400 && this.notes.every(n => n.done)) this.onSongDone();
    }

    private tapLane (lane: number)
    {
        if (!this.isPlaying || !this.playing) return;
        const pad = this.pads[lane];
        pad.setFillStyle(toNum(PALETTE[lane]), 0.8);
        this.time.delayedCall(90, () => pad.setFillStyle(toNum(PALETTE[lane]), 0.35));

        const candidates = this.notes.filter(n => !n.done && n.lane === lane && Math.abs(n.time - this.songTime) <= GOOD_MS);
        if (!candidates.length) return;
        const note = candidates.reduce((a, b) => Math.abs(a.time - this.songTime) < Math.abs(b.time - this.songTime) ? a : b);
        const perfect = Math.abs(note.time - this.songTime) <= PERFECT_MS;
        note.done = true;
        note.sprite.destroy();
        sfx.note(LANE_FREQ[lane], 0.25);
        vibrate(8);
        this.combo++;
        this.hits++;
        this.health = Math.min(100, this.health + this.settings.hitHeal);
        this.updateHud();
        burst(this, note.sprite.x, HIT_Y, PALETTE[lane], perfect ? 10 : 5);
        floatText(this, note.sprite.x, HIT_Y - 90, perfect ? GT.perfect : GT.rhythmGood, perfect ? COLORS.accent : COLORS.chalk, 44);
    }

    private miss (n: Note)
    {
        n.done = true;
        this.tweens.add({ targets: n.sprite, alpha: 0, duration: 200, onComplete: () => n.sprite.destroy() });
        this.combo = 0;
        this.health -= this.settings.missDamage;
        sfx.bad();
        floatText(this, n.sprite.x, HIT_Y - 90, GT.rhythmMiss, COLORS.danger, 44);
        this.updateHud();
        if (this.health <= 0) this.lose(GT.rhythmLost);
    }

    private updateHud ()
    {
        this.healthBar.width = 8 * Math.max(0, this.health);
        this.healthBar.setFillStyle(toNum(this.health > 40 ? COLORS.success : this.health > 20 ? COLORS.accent : COLORS.danger));
        this.setRightPill(GT.rhythmCombo(this.combo));
        this.comboText.setText(this.combo >= 5 ? `${this.combo}` : '');
    }

    private onSongDone ()
    {
        this.playing = false;
        for (const n of this.notes) n.sprite.destroy();
        this.notes = [];
        this.songIndex++;
        if (this.songIndex >= this.settings.songs.length)
        {
            this.resultNote = GT.rhythmHits(this.hits);
            this.win();
            return;
        }
        sfx.coin();
        void this.beginSong();
    }
}
