// Records live in memory only; nothing is stored in the visitor's browser.
#pragma once
#include <Arduino.h>
class Preferences {
 public:
  void begin(const char*, bool) {}
  void end() {}
  String getString(const char*, const char* d) { return d; }
  void putString(const char*, const String&) {}
};
