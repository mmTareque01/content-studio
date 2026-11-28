import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {Grade as G} from '../types';

// Color looks for the picture (not the graphics). `filter` goes on the footage layer, the tints sit right above it.
const LOOKS: Record<Exclude<G, 'none'>, {filter: string; tints: React.CSSProperties[]}> = {
	// Teal shadows, warm highlights, lifted blacks: the classic night-vlog film look.
	film: {
		filter: 'contrast(1.12) saturate(1.08) brightness(0.96)',
		tints: [
			{background: 'rgb(10, 26, 32)', mixBlendMode: 'lighten'},
			{background: 'linear-gradient(180deg, rgba(0,70,90,0.22), rgba(0,40,60,0.10))', mixBlendMode: 'soft-light'},
			{background: 'rgba(255,150,70,0.16)', mixBlendMode: 'soft-light'},
		],
	},
	warm: {
		filter: 'contrast(1.06) saturate(1.12) sepia(0.12)',
		tints: [{background: 'rgba(255,140,60,0.18)', mixBlendMode: 'soft-light'}],
	},
	cool: {
		filter: 'contrast(1.08) saturate(0.92)',
		tints: [
			{background: 'rgb(8, 16, 28)', mixBlendMode: 'lighten'},
			{background: 'rgba(60,140,255,0.18)', mixBlendMode: 'soft-light'},
		],
	},
	mono: {filter: 'grayscale(1) contrast(1.18) brightness(0.98)', tints: [{background: 'rgb(14,14,14)', mixBlendMode: 'lighten'}]},
};

export const Graded: React.FC<{grade?: G; children: React.ReactNode}> = ({grade, children}) => {
	if (!grade || grade === 'none') return <>{children}</>;
	const look = LOOKS[grade];
	return (
		<AbsoluteFill style={{isolation: 'isolate'}}>
			<AbsoluteFill style={{filter: look.filter}}>{children}</AbsoluteFill>
			{look.tints.map((t, i) => (
				<AbsoluteFill key={i} style={{...t, pointerEvents: 'none'}} />
			))}
		</AbsoluteFill>
	);
};
