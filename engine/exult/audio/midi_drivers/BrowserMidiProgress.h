#ifndef BROWSER_MIDI_PROGRESS_H_INCLUDED
#define BROWSER_MIDI_PROGRESS_H_INCLUDED

#include <cstdint>

// The browser cannot receive an audio callback while synchronously waiting
// for its MIDI queue. Batch only the already-required post-stop delay. End
// on the same one-stereo/two-mono-frame boundary as the original drain.
inline unsigned int browserMidiProgressFrames(
		std::uint32_t deadline_ticks, std::uint32_t total_seconds,
		std::uint32_t samples_this_second, std::uint32_t sample_rate,
		bool stereo) {
	const unsigned int quantum = stereo ? 1 : 2;
	if (!sample_rate) {
		return quantum;
	}
	const std::uint64_t target =
			(std::uint64_t(deadline_ticks) * sample_rate + 5999) / 6000;
	const std::uint64_t current =
			std::uint64_t(total_seconds) * sample_rate + samples_this_second;
	if (target <= current) {
		return quantum;
	}
	const std::uint64_t remaining =
			((target - current + quantum - 1) / quantum) * quantum;
	// playSequences runs before synthesis of each block. Reserve the original
	// quantum for the deadline crossing so FINISH/PLAY cannot affect samples
	// that preceded that boundary in the one-step drain.
	if (remaining <= quantum) {
		return quantum;
	}
	const auto before_boundary = remaining - quantum;
	const unsigned int capacity = stereo ? 256 : 512;
	return before_boundary < capacity ? static_cast<unsigned int>(before_boundary) : capacity;
}

#endif
