/*
 * Copyright (C) 2026 The Exult Team
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
#ifndef FMOPLPITCH_H_INCLUDED
#define FMOPLPITCH_H_INCLUDED

#include <algorithm>

namespace FMOpl_Pentagram {

struct OplPitch {
	int frequency;
	int block;
};

// Convert the transposed MIDI note to the OPL's ten-bit F-number and
// three-bit octave block. The game uses notes below the synth's -13 offset.
inline OplPitch calculateMidiPitch(
		int note, int pitchbend, const int (&fnums)[12],
		const double (&bend_fine)[256], const double (&bend_coarse)[128]) {
	int semitone = note % 12;
	int block    = note / 12;
	if (semitone < 0) {
		semitone += 12;
		--block;    // C++ division truncates; musical octaves require floor.
	}
	int frequency = fnums[semitone];
	pitchbend = (std::clamp(pitchbend, 0, 0x3fff) - 0x2000) * 2;
	if (pitchbend != 0) {
		float factor;
		if (pitchbend > 0) {
			factor = static_cast<float>(
					bend_fine[(pitchbend >> 5) & 0xff]
					* bend_coarse[(pitchbend >> 13) & 0x7f]);
		} else {
			pitchbend = -pitchbend;
			factor = static_cast<float>(
					1.0 / (bend_fine[(pitchbend >> 5) & 0xff]
						   * bend_coarse[(pitchbend >> 13) & 0x7f]));
		}
		frequency = static_cast<int>(static_cast<float>(frequency) * factor);
		// A legal pitch wheel bends by at most two semitones. One octave
		// adjustment suffices; no progress-dependent loop is needed.
		if (frequency >= fnums[0] * 2) {
			frequency /= 2;
			++block;
		}
		if (frequency < fnums[0]) {
			frequency *= 2;
			--block;
		}
	}

	// Lower F-numbers retain sub-octave-zero pitches. At the other end,
	// use the full ten-bit range before saturating to the highest OPL pitch.
	if (block < 0) {
		frequency = block <= -31 ? 0 : frequency >> -block;
		block = 0;
	} else if (block > 7) {
		const int shift = block - 7;
		frequency = shift >= 10 || frequency > (1023 >> shift)
				? 1023 : frequency << shift;
		block = 7;
	}
	return {frequency, block};
}

}    // namespace FMOpl_Pentagram

#endif
