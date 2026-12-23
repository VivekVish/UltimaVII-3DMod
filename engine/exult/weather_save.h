/*
 * Versioned, optional weather trailer for gamewin.dat. The legacy prefix is
 * unchanged. This codec has no world, queue, rendering or random side effects.
 * GNU GPL version 2 or later.
 */
#ifndef EXULT_WEATHER_SAVE_H
#define EXULT_WEATHER_SAVE_H

#include <cstddef>
#include <cstdint>
#include <utility>
#include <vector>

namespace Weather_save {
enum class Kind : unsigned char {
	storm = 1, snowstorm, sparkle, fog, clouds, rain, snow, particles, lightning
};
constexpr std::size_t max_effects = 1024;
constexpr std::size_t max_particles = 200;
constexpr std::size_t max_clouds = 7;
constexpr std::size_t max_bytes = 4 * 1024 * 1024;

struct Particle {
	std::int32_t x = -1, y = -1, frame = -1;
	bool forward = true;
};
struct Cloud {
	std::int32_t x = 0, y = 0, frame = 0, dx = 0, dy = 0;
	std::int32_t count = -1, max_count = 1, start_delta = 0;
};
struct Effect {
	Kind kind = Kind::storm;
	std::int32_t number = -1, x = -1, y = -1, z = -1;
	std::int32_t stop_delta = 0;
	std::uint32_t next_delay = 0;
	std::uint32_t queue_order = 0;
	bool start = false, overcast = false, gradual = false;
	bool flashing = false, from_usecode = false;
	std::uint32_t num_drops = 0;
	std::vector<Particle> particles;
	std::vector<Cloud> clouds;
};
struct Snapshot {
	std::int32_t overcast = 0, fog = 0;
	unsigned char cloud_phase = 0;
	bool lightning_active = false;
	std::vector<Effect> effects; // Newest first, as in Effects_manager.
};
enum class Read_result { absent, present, invalid };

inline std::int32_t relative_time(std::uint32_t time, std::uint32_t now) {
	const std::uint32_t diff = time - now;
	return diff <= 0x7fffffffU ? static_cast<std::int32_t>(diff)
		: -1 - static_cast<std::int32_t>(0xffffffffU - diff);
}
inline std::uint32_t rebase(std::uint32_t now, std::int32_t delta) {
	// SDL's epoch can restart in a fresh process. An already-due deadline
	// must not wrap to ~49 days in the future when the new epoch is small.
	if (delta < 0 && static_cast<std::uint32_t>(-(static_cast<std::int64_t>(delta))) > now) return 0;
	return now + static_cast<std::uint32_t>(delta);
}
inline std::uint32_t queue_delay(std::int64_t delay) {
	// Time_queue::find_delay returns -1 for absent entries. On LP64, its
	// unsigned subtraction instead exposes overdue entries as values >INT_MAX.
	return delay < 0 ? 0xffffffffU : delay > 0x7fffffffLL ? 0U : static_cast<std::uint32_t>(delay);
}
inline bool particle_kind(Kind k) {
	return k == Kind::rain || k == Kind::snow || k == Kind::particles;
}
inline bool valid(const Snapshot& s) {
	if (s.effects.size() > max_effects || s.cloud_phase > 3
		|| s.overcast < -1048576 || s.overcast > 1048576
		|| s.fog < -1048576 || s.fog > 1048576) return false;
	std::vector<bool> orders(s.effects.size(), false);
	for (const auto& e : s.effects) {
		const int kind = static_cast<int>(e.kind);
		if (kind < 1 || kind > 9 || e.number < -1 || e.number > 6
			|| e.next_delay > 0x7fffffffU) return false;
		if (e.queue_order >= orders.size() || orders[e.queue_order]) return false;
		orders[e.queue_order] = true;
		const bool no_egg = e.x == -1 && e.y == -1 && e.z == -1;
		if (!no_egg && (e.x < 0 || e.x >= 3072 || e.y < 0 || e.y >= 3072
			|| e.z < 0 || e.z > 255)) return false;
		if ((e.kind == Kind::storm && e.number != 2)
			|| (e.kind == Kind::snowstorm && e.number != 1)
			|| (e.kind == Kind::sparkle && e.number != 3)
			|| (e.kind == Kind::fog && e.number != 4)
			|| (e.kind == Kind::lightning && e.number != -1)) return false;
		if (e.kind == Kind::clouds) {
			if ((e.number != -1 && e.number != 5 && e.number != 6)
				|| e.overcast != (e.number != 6) || e.clouds.size() < 2
				|| e.clouds.size() > max_clouds) return false;
			for (const auto& c : e.clouds) {
				if (c.frame < 0 || c.frame > 255 || c.dx < -3 || c.dx > 3
					|| c.dy < -3 || c.dy > 3 || (!c.dx && !c.dy)
					|| c.max_count <= 0 || c.max_count > 16777216 || c.count < -1 || c.count > c.max_count
					|| c.x < -67108864 || c.x > 67108864 || c.y < -67108864 || c.y > 67108864)
					return false;
			}
		} else if (!e.clouds.empty()) return false;
		if (particle_kind(e.kind)) {
			if ((e.number != -1 && e.number != 3) || e.num_drops > max_particles
				|| e.particles.size() != max_particles) return false;
			const int first = e.kind == Kind::rain ? 3 : e.kind == Kind::snow ? 13 : 21;
			const int last = e.kind == Kind::rain ? 7 : e.kind == Kind::snow ? 20 : 27;
			for (const auto& p : e.particles)
				if ((p.frame != -1 && (p.frame < first || p.frame > last))
					|| p.x < -67108864 || p.x > 67108864 || p.y < -67108864 || p.y > 67108864) return false;
		} else if (!e.particles.empty() || e.num_drops != 0) return false;
	}
	return true;
}

class Writer {
public:
	std::vector<unsigned char> bytes;
	void u8(unsigned int v) { bytes.push_back(static_cast<unsigned char>(v)); }
	void u16(unsigned int v) { u8(v); u8(v >> 8); }
	void u32(std::uint32_t v) { for (int i = 0; i < 4; ++i) u8(v >> (8 * i)); }
	void i32(std::int32_t v) { u32(static_cast<std::uint32_t>(v)); }
};
class Reader {
	const unsigned char* data;
	std::size_t size, pos = 0;
public:
	bool good = true;
	Reader(const unsigned char* p, std::size_t n) : data(p), size(n) {}
	unsigned int u8() { if (pos == size) { good = false; return 0; } return data[pos++]; }
	unsigned int u16() { const auto lo = u8(); return lo | (u8() << 8); }
	std::uint32_t u32() { std::uint32_t v = 0; for (int i = 0; i < 4; ++i) v |= static_cast<std::uint32_t>(u8()) << (8 * i); return v; }
	std::int32_t i32() { return relative_time(u32(), 0); }
	bool boolean() { const auto v = u8(); if (v > 1) good = false; return v != 0; }
	bool ended() const { return good && pos == size; }
};

// Both failed writes and failed/absent reads leave the output unchanged.
inline bool encode(const Snapshot& s, std::vector<unsigned char>& output) {
	if (!valid(s)) return false;
	Writer w;
	for (const auto ch : {'W', 'T', 'H', 'R'}) w.u8(ch);
	w.u16(1); w.u16(s.effects.size());
	w.i32(s.overcast); w.i32(s.fog); w.u8(s.cloud_phase); w.u8(s.lightning_active); w.u16(0);
	for (const auto& e : s.effects) {
		w.u8(static_cast<unsigned int>(e.kind)); w.i32(e.number);
		w.i32(e.x); w.i32(e.y); w.i32(e.z); w.i32(e.stop_delta); w.u32(e.next_delay); w.u32(e.queue_order);
		switch (e.kind) {
		case Kind::storm: case Kind::snowstorm: case Kind::sparkle: case Kind::fog:
			w.u8(e.start); break;
		case Kind::lightning: w.u8(e.flashing); w.u8(e.from_usecode); break;
		case Kind::clouds:
			w.u8(e.overcast); w.u8(e.clouds.size());
			for (const auto& c : e.clouds) {
				w.i32(c.x); w.i32(c.y); w.i32(c.frame); w.i32(c.dx); w.i32(c.dy);
				w.i32(c.count); w.i32(c.max_count); w.i32(c.start_delta);
			} break;
		default:
			w.u16(e.num_drops); w.u8(e.gradual);
			for (const auto& p : e.particles) { w.i32(p.x); w.i32(p.y); w.i32(p.frame); w.u8(p.forward); }
			break;
		}
	}
	if (w.bytes.size() > max_bytes) return false;
	output = std::move(w.bytes); return true;
}
inline Read_result decode(const unsigned char* data, std::size_t size, Snapshot& output) {
	constexpr char tag[] = "WTHR";
	if (!size) return Read_result::absent;
	for (std::size_t i = 0; i < 4; ++i) {
		if (i == size) return Read_result::invalid;
		if (data[i] != tag[i]) return Read_result::absent;
	}
	if (size > max_bytes) return Read_result::invalid;
	Reader r(data + 4, size - 4);
	if (r.u16() != 1) return Read_result::invalid;
	const auto count = r.u16();
	if (count > max_effects) return Read_result::invalid;
	Snapshot s;
	s.overcast = r.i32(); s.fog = r.i32(); s.cloud_phase = r.u8();
	s.lightning_active = r.boolean();
	if (r.u16() != 0) return Read_result::invalid;
	for (unsigned int i = 0; i < count && r.good; ++i) {
		Effect e; e.kind = static_cast<Kind>(r.u8()); e.number = r.i32();
		e.x = r.i32(); e.y = r.i32(); e.z = r.i32(); e.stop_delta = r.i32(); e.next_delay = r.u32(); e.queue_order = r.u32();
		switch (e.kind) {
		case Kind::storm: case Kind::snowstorm: case Kind::sparkle: case Kind::fog:
			e.start = r.boolean(); break;
		case Kind::lightning: e.flashing = r.boolean(); e.from_usecode = r.boolean(); break;
		case Kind::clouds: {
			e.overcast = r.boolean(); const auto n = r.u8();
			if (n > max_clouds) return Read_result::invalid;
			for (unsigned int j = 0; j < n && r.good; ++j) {
				Cloud c; c.x = r.i32(); c.y = r.i32(); c.frame = r.i32(); c.dx = r.i32(); c.dy = r.i32();
				c.count = r.i32(); c.max_count = r.i32(); c.start_delta = r.i32(); e.clouds.push_back(c);
			} break;
		}
		case Kind::rain: case Kind::snow: case Kind::particles:
			e.num_drops = r.u16(); e.gradual = r.boolean();
			for (std::size_t j = 0; j < max_particles && r.good; ++j) {
				Particle p; p.x = r.i32(); p.y = r.i32(); p.frame = r.i32(); p.forward = r.boolean(); e.particles.push_back(p);
			} break;
		default: return Read_result::invalid;
		}
		s.effects.push_back(std::move(e));
	}
	if (!r.ended() || !valid(s)) return Read_result::invalid;
	output = std::move(s); return Read_result::present;
}
} // namespace Weather_save
#endif
