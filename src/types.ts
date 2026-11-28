export type Word = {w: string; s: number; e: number};

type Pos = 'top' | 'center' | 'bottom';
type Scored = {label: string; value: number};

// A graphic shown behind/above you between `from` and `to` (seconds).
// `pos` moves a card cue, `sfx: false` silences it, `shake: true` adds a camera hit.
export type Cue = {from: number; to: number; pos?: Pos; sfx?: boolean; shake?: boolean} & (
	| {type: 'title'; text: string; sub?: string}
	| {type: 'bullets'; title?: string; items: string[]; at?: number[]}
	| {type: 'stat'; value: number; prefix?: string; suffix?: string; label: string}
	| {type: 'icon'; emoji: string; label: string}
	| {type: 'image'; src: string; caption?: string}
	| {type: 'compare'; left: {title: string; items: string[]}; right: {title: string; items: string[]}}
	| {type: 'steps'; items: string[]; at?: number[]}
	// Giant slammed-in hook text; words in `highlight` get the accent slab.
	| {type: 'hook'; text: string; highlight?: string[]}
	// Full-screen emoji particles.
	| {type: 'burst'; emoji: string | string[]; count?: number; mode?: 'explode' | 'rain'}
	// Hand-drawn circle/arrow at x,y (% of frame) pointing at something in the shot.
	| {type: 'pointer'; x: number; y: number; shape?: 'circle' | 'arrow'; label?: string; size?: number}
	// Tilted badge slapped onto the frame.
	| {type: 'sticker'; text: string; emoji?: string; x?: number; y?: number; rotate?: number}
	| {type: 'rating'; title?: string; items: Scored[]; at?: number[]}
	| {type: 'bars'; title?: string; items: Scored[]; suffix?: string}
	| {type: 'cta'; text: string; handle?: string}
	| {type: 'location'; place: string; sub?: string}
	// Full-screen stock photo/clip behind the cards, with a slow Ken Burns move. Crossfades from the previous scene.
	| {type: 'scene'; src: string; move?: 'in' | 'out' | 'left' | 'right' | 'up' | 'down'; dim?: number; start?: number}
	// Invisible: camera push into x,y (% of frame).
	| {type: 'zoom'; scale?: number; x?: number; y?: number}
	// Minimal cinematic type: letters blur in. `serif` = elegant title, `caps` = small spaced label (timestamps, chapters).
	| {type: 'text'; text: string; sub?: string; look?: 'serif' | 'caps'; align?: 'left' | 'center'}
);

export type Transition = 'cut' | 'fade' | 'dip' | 'whip' | 'zoom';

// One shot of the cut list (footage mode). Shots play back to back; every cue time is on this edited timeline.
export type Clip = {
	src?: string; // video under public/ (default: videos/<name>/talk.mp4)
	start: number; // seconds into the source
	length: number; // seconds this shot lasts on the timeline
	speed?: number; // playback rate (0.5 = slow motion, 1.5 = faster); its own audio is muted when != 1
	transition?: Transition; // how this shot comes in (default: hard cut)
	move?: 'in' | 'out' | 'none'; // slow push in/out over the shot (default: 'in' for cinematic, else 'none')
	volume?: number; // this shot's own sound (multiplies clipVolume)
};

export type Grade = 'none' | 'film' | 'warm' | 'cool' | 'mono';

export type CueFile = {
	// 'hype' (default) = punchy cards, stickers, sfx. 'cinematic' = calm camera, no progress bar / sfx / light leaks,
	// slow push on every shot, fade to black at the end. Any field set explicitly below wins over the style.
	style?: 'hype' | 'cinematic';
	clips?: Clip[]; // footage mode cut list (default: talk.mp4 plays straight through)
	clipVolume?: number; // level of the footage's own sound (default 1, use ~0.2 under music)
	grade?: Grade; // color look on the footage/background (default: 'none'; cinematic: 'film')
	musicStart?: number; // seconds into the music file where the video starts (line a drop up with a cut)
	endFade?: number; // seconds of fade to black at the end (cinematic default 0.8)
	accent: string;
	accent2?: string; // secondary color for emphasis words & gradients (default: warm yellow)
	background: string | null; // image or video under public/, e.g. "assets/backgrounds/city.mp4"
	music: string | null; // e.g. "assets/music/lofi.mp3"
	musicVolume?: number;
	footage?: boolean; // true = full-screen b-roll (talk.mp4 incl. its audio), no cutout/captions
	voice?: boolean; // true = voice-over only (voice.m4a), no person; visuals come from `scene` cues + cards
	sfx?: boolean; // auto sound effects on cues (default true)
	sfxVolume?: number; // default 0.35
	punch?: boolean; // snap-zoom the camera on every cue (default true)
	film?: boolean; // grain, vignette, light leaks (default true)
	progress?: boolean; // retention progress bar on top (default true)
	calm?: boolean; // steady camera: no handheld drift or camera moves on footage (default false)
	captionStyle?: 'pop' | 'box'; // pop = words appear as spoken (default), box = full line w/ highlight
	emphasis?: string[]; // caption words to color & enlarge (numbers are emphasized automatically)
	cues: Cue[];
};

export type ExplainerProps = {name: string};
