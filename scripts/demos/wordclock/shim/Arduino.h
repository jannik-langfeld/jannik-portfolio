// Minimal stand-in for the Arduino core: only what the wordclock display and game sources use.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <strings.h>

using std::max;
using std::min;
typedef uint8_t byte;
#define constrain(v, lo, hi) ((v) < (lo) ? (lo) : ((v) > (hi) ? (hi) : (v)))
#define F(s) (s)

#define FROM_PAGE(name) extern "C" __attribute__((import_module("env"), import_name(#name)))
FROM_PAGE(millis) uint32_t millis();
FROM_PAGE(esp_random) uint32_t esp_random();
inline void delay(uint32_t) {}

class String {
  std::string s;
  static std::string num(double v, int digits) {
    char b[40];
    snprintf(b, sizeof(b), "%.*f", digits, v);
    return b;
  }

 public:
  String() {}
  String(const char* c) : s(c ? c : "") {}
  String(const char* c, size_t n) : s(c, n) {}
  explicit String(char c) : s(1, c) {}
  explicit String(int v) : s(std::to_string(v)) {}
  explicit String(unsigned v) : s(std::to_string(v)) {}
  explicit String(long v) : s(std::to_string(v)) {}
  explicit String(unsigned long v) : s(std::to_string(v)) {}
  explicit String(float v, int digits = 2) : s(num(v, digits)) {}
  explicit String(double v, int digits = 2) : s(num(v, digits)) {}
  const char* c_str() const { return s.c_str(); }
  size_t length() const { return s.size(); }
  char operator[](size_t i) const { return i < s.size() ? s[i] : 0; }
  bool reserve(size_t n) { s.reserve(n); return true; }
  bool concat(const char* c) { s += c; return true; }
  bool concat(const char* c, size_t n) { s.append(c, n); return true; }
  bool concat(char c) { s += c; return true; }
  void trim() {
    const char* ws = " \t\r\n";
    const size_t a = s.find_first_not_of(ws);
    s = a == std::string::npos ? "" : s.substr(a, s.find_last_not_of(ws) - a + 1);
  }
  String substring(size_t a) const { return a < s.size() ? String(s.c_str() + a) : String(); }
  String substring(size_t a, size_t b) const {
    b = min(b, s.size());
    return a < b ? String(s.c_str() + a, b - a) : String();
  }
  bool equalsIgnoreCase(const String& o) const { return strcasecmp(c_str(), o.c_str()) == 0; }
  bool operator==(const String& o) const { return s == o.s; }
  bool operator!=(const String& o) const { return s != o.s; }
  bool operator==(const char* o) const { return s == o; }
  bool operator!=(const char* o) const { return s != o; }
  String& operator+=(const String& o) { s += o.s; return *this; }
  String& operator+=(const char* o) { s += o; return *this; }
  String& operator+=(int v) { s += std::to_string(v); return *this; }
  friend String operator+(String a, const String& b) { a.s += b.s; return a; }
  friend String operator+(String a, const char* b) { a.s += b; return a; }
  friend String operator+(String a, int v) { a.s += std::to_string(v); return a; }
};
