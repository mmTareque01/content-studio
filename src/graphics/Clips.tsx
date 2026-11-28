import React from 'react';
import {AbsoluteFill, Easing, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Clip, Transition} from '../types';
import {clamp} from './theme';

// Frames a transition takes. It is centred on the cut, so the new shot is fully in half-way through.
const OVERLAP: Record<Transition, number> = {cut: 0, fade: 16, dip: 0, whip: 10, zoom: 12};
const DIP = 9; // frames of fade to/from black on each side of a 'dip'

export const clipsDuration = (clips: Clip[]) => clips.reduce((t, c) => t + c.length, 0);

type Placed = Clip & {from: number; dur: number; inF: number; outF: number};

// Frame positions on the edited timeline, plus the overlap each shot needs for its transitions.
const place = (clips: Clip[], fps: number): Placed[] => {
	let t = 0;
	return clips.map((c, i) => {
		const from = Math.round(t * fps);
		t += c.length;
		const half = (x?: Transition) => Math.floor(OVERLAP[x ?? 'cut'] / 2);
		return {...c, from, dur: Math.round(t * fps) - from, inF: i === 0 ? 0 : half(c.transition), outF: half(clips[i + 1]?.transition)};
	});
};

const ease = Easing.inOut(Easing.cubic);

const Shot: React.FC<{clip: Placed; next?: Transition; base: string; volume: number; push: boolean}> = ({clip, next, base, volume, push}) => {
	const f = useCurrentFrame(); // 0 = when this shot starts drawing (inF frames before its cut)
	const {fps} = useVideoConfig();
	const total = clip.inF + clip.dur + clip.outF;
	const speed = clip.speed ?? 1;
	const tIn = clip.transition ?? 'cut';
	const inLen = clip.inF * 2;
	const p = inLen ? interpolate(f, [0, inLen], [0, 1], {...clamp, easing: ease}) : 1; // 0..1 incoming
	const outStart = total - (clip.outF * 2 || 1);
	const q = clip.outF ? interpolate(f, [outStart, total], [0, 1], {...clamp, easing: ease}) : 0; // 0..1 outgoing

	// Slow push across the shot's own length.
	const move = clip.move ?? (push ? 'in' : 'none');
	const k = interpolate(f, [0, total], [0, 1], clamp);
	let scale = move === 'in' ? 1 + 0.07 * k : move === 'out' ? 1.07 - 0.07 * k : 1;
	let x = 0;
	let blur = 0;
	let opacity = 1;

	if (tIn === 'fade') opacity = p;
	if (tIn === 'whip') {
		x += (1 - p) * 100;
		blur += Math.sin(p * Math.PI) * 28;
	}
	if (tIn === 'zoom') {
		scale *= 1 + (1 - p) * 0.35;
		blur += (1 - p) * 24;
		opacity = Math.min(1, p * 2);
	}
	if (next === 'whip') {
		x -= q * 100;
		blur += Math.sin(q * Math.PI) * 28;
	}
	if (next === 'zoom') {
		scale *= 1 + q * 0.4;
		blur += q * 20;
	}

	// Dip to black: fade out at the end of this shot / in at the start of the next.
	const dipIn = tIn === 'dip' ? interpolate(f, [0, DIP], [1, 0], clamp) : 0;
	const dipOut = next === 'dip' ? interpolate(f, [total - DIP, total], [0, 1], clamp) : 0;
	const black = Math.max(dipIn, dipOut);

	const src = clip.src ?? `${base}/talk.mp4`;
	const level = volume * (clip.volume ?? 1);
	return (
		<AbsoluteFill style={{opacity, overflow: 'hidden'}}>
			<OffthreadVideo
				src={staticFile(src)}
				trimBefore={Math.max(0, Math.round(clip.start * fps - clip.inF * speed))}
				playbackRate={speed}
				muted={speed !== 1 || level === 0}
				// Short ramps so cuts in the ambient sound never click.
				volume={(v) => level * interpolate(v, [0, 4, total - 4, total], [0, 1, 1, 0], clamp)}
				style={{
					width: '100%',
					height: '100%',
					objectFit: 'cover',
					transform: `translateX(${x}%) scale(${scale})`,
					filter: blur > 0.3 ? `blur(${blur}px)` : undefined,
				}}
			/>
			{black > 0 ? <AbsoluteFill style={{background: '#000', opacity: black}} /> : null}
		</AbsoluteFill>
	);
};

// Footage mode cut list: each shot plays from `start` for `length` seconds, back to back.
export const Clips: React.FC<{clips: Clip[]; base: string; volume: number; push: boolean}> = ({clips, base, volume, push}) => {
	const {fps} = useVideoConfig();
	const placed = place(clips, fps);
	return (
		<>
			{placed.map((c, i) => (
				<Sequence key={i} from={c.from - c.inF} durationInFrames={c.inF + c.dur + c.outF} layout="none">
					<Shot clip={c} next={clips[i + 1]?.transition} base={base} volume={volume} push={push} />
				</Sequence>
			))}
		</>
	);
};
