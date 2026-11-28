import React from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop} from './graphics/Backdrop';
import {Camera} from './graphics/Camera';
import {Captions} from './graphics/Captions';
import {Clips} from './graphics/Clips';
import {CueView, OVERLAY_TYPES, SCENE_FADE, Scene} from './graphics/Cues';
import {Graded} from './graphics/Grade';
import {Film, ProgressBar} from './graphics/Overlays';
import {Sfx} from './graphics/Sfx';
import {DEFAULT_ACCENT2, FONT, clamp} from './graphics/theme';
import type {Cue, Word} from './types';
import type {LoadedProps} from './Root';

const isVideo = (p: string) => /\.(mp4|webm|mov)$/i.test(p);

// Fade to black over the last `seconds`.
const EndFade: React.FC<{seconds: number}> = ({seconds}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const o = interpolate(frame, [durationInFrames - seconds * fps, durationInFrames - 1], [0, 1], clamp);
	return o > 0 ? <AbsoluteFill style={{background: '#000', opacity: o}} /> : null;
};

// Music level per frame: short fade in, fade out at the end, ducked to 45% while someone is talking.
const musicLevel = (words: Word[], base: number, fps: number, total: number, tail: number) => (f: number) => {
	const t = f / fps;
	const talking = words.some((w) => t >= w.s - 0.15 && t <= w.e + 0.35);
	const edges = interpolate(f, [0, 6, total - Math.max(tail, 0.5) * fps, total], [0, 1, 1, 0], clamp);
	return base * edges * (talking ? 0.45 : 1);
};

export const Explainer: React.FC<LoadedProps> = ({name, words = [], cues: file}) => {
	const {fps, durationInFrames} = useVideoConfig();
	const base = `videos/${name}`;
	const accent = file?.accent ?? '#7C5CFF';
	const accent2 = file?.accent2 ?? DEFAULT_ACCENT2;
	const cues = file?.cues ?? [];
	const footage = !!file?.footage;
	const voice = !!file?.voice;
	const media = !!file; // false on a fresh clone with no prepared video

	// Style presets only fill in defaults; anything set in cues.json wins.
	const cine = file?.style === 'cinematic';
	const punch = file?.punch ?? !cine;
	const calm = file?.calm ?? cine;
	const sfx = file?.sfx ?? !cine;
	const progress = file?.progress ?? !cine;
	const grade = file?.grade ?? (cine ? 'film' : 'none');
	const endFade = file?.endFade ?? (cine ? 0.8 : 0);
	const clips = footage && file?.clips?.length ? file.clips : null;

	const layer = (keep: (c: Cue) => boolean) =>
		cues.map((c, i) => {
			if (!keep(c) || c.type === 'scene') return null;
			const from = Math.round(c.from * fps);
			const dur = Math.max(1, Math.round((c.to - c.from) * fps));
			return (
				<Sequence key={i} from={from} durationInFrames={dur} layout="none">
					<CueView cue={c} accent={accent} accent2={accent2} dur={dur} dark={footage || voice} />
				</Sequence>
			);
		});

	return (
		<AbsoluteFill style={{backgroundColor: '#07060d', fontFamily: FONT, overflow: 'hidden'}}>
			{/* 1. Environment (footage gets the full camera rig, studio backdrops a gentle one), color graded */}
			<Graded grade={grade}>
				<Camera cues={cues} punch={punch} intensity={calm ? 0 : footage ? 1 : 0.35}>
					{clips ? (
						<Clips clips={clips} base={base} volume={file?.clipVolume ?? 1} push={cine} />
					) : footage ? (
						<OffthreadVideo src={staticFile(`${base}/talk.mp4`)} volume={file?.clipVolume ?? 1} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
					) : file?.background ? (
						isVideo(file.background) ? (
							<OffthreadVideo src={staticFile(file.background)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
						) : (
							<Img src={staticFile(file.background)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
						)
					) : (
						<Backdrop accent={accent} accent2={accent2} />
					)}
					{/* Voice mode: stock scenes, each held a little past its end so the next one crossfades over it */}
					{cues.map((c, i) => {
						if (c.type !== 'scene') return null;
						const dur = Math.max(1, Math.round((c.to - c.from) * fps));
						return (
							<Sequence key={i} from={Math.round(c.from * fps)} durationInFrames={dur + SCENE_FADE} layout="none">
								<Scene cue={c} dur={dur} index={i} />
							</Sequence>
						);
					})}
				</Camera>
			</Graded>
			{footage || voice ? (
				<AbsoluteFill
					style={{
						background: cine
							? 'linear-gradient(to bottom, rgba(0,0,0,0.35) 0%, transparent 25%, transparent 60%, rgba(0,0,0,0.45) 100%)'
							: 'linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, transparent 35%, transparent 75%, rgba(0,0,0,0.5) 100%)',
					}}
				/>
			) : null}

			{/* 2. Voice-synced cards (upper area, behind you) */}
			{layer((c) => !OVERLAY_TYPES.has(c.type))}

			{/* 3. You, cut out of your real background */}
			{footage || voice || !media ? null : (
				<Camera cues={cues} punch={punch} intensity={calm ? 0 : 1}>
					<AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center'}}>
						<OffthreadVideo
							src={staticFile(`${base}/person.webm`)}
							transparent
							muted
							style={{width: '100%', height: '62%', objectFit: 'cover', objectPosition: 'center top', filter: `drop-shadow(0 0 40px rgba(0,0,0,0.6)) drop-shadow(0 0 2px ${accent})`}}
						/>
					</AbsoluteFill>
				</Camera>
			)}

			{/* 4. Overlays drawn on top of everything: bursts, pointers, stickers, minimal type */}
			{layer((c) => OVERLAY_TYPES.has(c.type))}

			{/* 5. Film finish */}
			{file?.film === false ? null : <Film cues={cues} accent={accent} accent2={accent2} leaks={!cine} />}

			{/* 6. Captions + progress */}
			<Captions words={words} accent={accent} accent2={accent2} style={file?.captionStyle} emphasis={file?.emphasis} />
			{progress ? <ProgressBar accent={accent} accent2={accent2} /> : null}
			{endFade > 0 ? <EndFade seconds={endFade} /> : null}

			{/* 7. Audio (footage mode plays its own sound inside the video layer, voice mode the voice-over) */}
			{footage || !media ? null : <Audio src={staticFile(`${base}/${voice ? 'voice.m4a' : 'talk.mp4'}`)} />}
			{file?.music ? (
				<Audio
					src={staticFile(file.music)}
					trimBefore={Math.round((file.musicStart ?? 0) * fps)}
					volume={musicLevel(words, file.musicVolume ?? 0.08, fps, durationInFrames, endFade)}
					loop
				/>
			) : null}
			{sfx ? <Sfx cues={cues} volume={file?.sfxVolume ?? 0.35} /> : null}
		</AbsoluteFill>
	);
};
