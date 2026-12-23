/*
 * Optional dead-companion trailer for usecode.dat (USEDAT).
 * The legacy living-party/timer/saved-position prefix is unchanged.
 *
 * DPTY | version:u16le (1) | count:u16le (0..16) | npc:u16le[count]
 * Version 1 is a terminal record. NPC zero (the Avatar), duplicate IDs,
 * unsupported versions, truncation and extra bytes in a known record are errors.
 * An absent or unrecognized trailer leaves old saves readable.
 *
 * This program is free software under GNU GPL version 2 or later.
 */
#ifndef EXULT_DEADPARTY_SAVE_H
#define EXULT_DEADPARTY_SAVE_H

#include <array>
#include <cstddef>
#include <istream>

namespace Dead_party_save {

constexpr std::size_t max_members = 16;
constexpr std::size_t header_size = 8;
constexpr std::size_t max_encoded_size = header_size + 2 * max_members;

struct Record {
	std::array<int, max_members> members{};
	std::size_t count = 0;
};

enum class Read_result { absent, present, invalid };

inline bool valid_record(const Record& record) {
	if (record.count > max_members) {
		return false;
	}
	for (std::size_t i = 0; i < record.count; ++i) {
		if (record.members[i] <= 0 || record.members[i] > 0xffff) {
			return false;
		}
		for (std::size_t j = 0; j < i; ++j) {
			if (record.members[i] == record.members[j]) {
				return false;
			}
		}
	}
	return true;
}

// Invalid input leaves the output buffer untouched. Returns zero on error.
inline std::size_t encode(
		const Record& record,
		std::array<unsigned char, max_encoded_size>& bytes) {
	if (!valid_record(record)) {
		return 0;
	}
	std::array<unsigned char, max_encoded_size> encoded{};
	encoded[0] = 'D'; encoded[1] = 'P'; encoded[2] = 'T'; encoded[3] = 'Y';
	encoded[4] = 1;
	encoded[6] = static_cast<unsigned char>(record.count);
	for (std::size_t i = 0; i < record.count; ++i) {
		encoded[header_size + 2 * i] = record.members[i] & 0xff;
		encoded[header_size + 2 * i + 1] = record.members[i] >> 8;
	}
	bytes = encoded;
	return header_size + 2 * record.count;
}

inline bool read_word(std::istream& in, int& value) {
	const int lo = in.get();
	const int hi = in.get();
	if (lo == std::char_traits<char>::eof() || hi == std::char_traits<char>::eof()) {
		return false;
	}
	value = lo | (hi << 8);
	return true;
}

// Decode into a temporary: neither absent nor malformed input changes output.
inline Read_result read(std::istream& in, Record& output) {
	constexpr char tag[] = "DPTY";
	const int first = in.get();
	if (first == std::char_traits<char>::eof()) {
		return in.bad() ? Read_result::invalid : Read_result::absent;
	}
	if (first != tag[0]) {
		return Read_result::absent;
	}
	for (std::size_t i = 1; i < 4; ++i) {
		const int byte = in.get();
		if (byte == std::char_traits<char>::eof()) {
			return Read_result::invalid;
		}
		if (byte != tag[i]) {
			return Read_result::absent;
		}
	}
	int version = 0, count = 0;
	if (!read_word(in, version) || version != 1 || !read_word(in, count)
			|| count > static_cast<int>(max_members)) {
		return Read_result::invalid;
	}
	Record decoded;
	decoded.count = static_cast<std::size_t>(count);
	for (std::size_t i = 0; i < decoded.count; ++i) {
		if (!read_word(in, decoded.members[i])) {
			return Read_result::invalid;
		}
	}
	if (!valid_record(decoded) || in.peek() != std::char_traits<char>::eof()
			|| in.bad()) {
		return Read_result::invalid;
	}
	output = decoded;
	return Read_result::present;
}

// Complete structural/world validation before the caller changes party state.
// is_eligible must be read-only; it checks actor existence, death and membership.
template <class Is_eligible>
bool validate_members(
		const Record& record, int npc_count, std::size_t existing_dead_count,
		Is_eligible is_eligible) {
	if (!valid_record(record) || npc_count <= 0
			|| existing_dead_count > max_members
			|| record.count > max_members - existing_dead_count) {
		return false;
	}
	for (std::size_t i = 0; i < record.count; ++i) {
		if (record.members[i] >= npc_count || !is_eligible(record.members[i])) {
			return false;
		}
	}
	return true;
}

} // namespace Dead_party_save
#endif
