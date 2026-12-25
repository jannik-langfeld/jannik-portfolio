// Thin bridge between the original wordclock firmware sources and the web page.
#include <ArduinoJson.h>
#include "clockface.h"
#include "display.h"
#include "games.h"
#include "hardware.h"
#include "settings.h"
#include "web.h"

#define EXPORT(name) extern "C" __attribute__((export_name(#name)))
extern "C" __attribute__((import_module("env"), import_name("onState"))) void onState(const char* json, int len);

DemoLeds demoLeds;
Settings settings;
namespace {
char inbox[512];
char words[96];
}  // namespace

namespace web {
bool clientConnected(uint8_t c) { return c == 0; }
bool sendTo(uint8_t, const String& m) { onState(m.c_str(), (int)m.length()); return true; }
}  // namespace web

EXPORT(init) void init(uint32_t seed) {
  random16_set_seed(seed);
  display::begin();
  display::setState(SysState::Online);
  games::begin();
}
EXPORT(step) void step() {  // same order as loop() in the firmware's main.cpp
  games::loop();
  display::loop();
}
EXPORT(frame) const uint8_t* frame() { return (const uint8_t*)display::frame(); }
EXPORT(ledCount) int ledCount() { return LED_COUNT; }
EXPORT(brightness) int brightness() { return display::brightness(); }
EXPORT(letterLed) int letterLed(int r, int c, int h) { return clockface::letterLed(r, c, h); }
EXPORT(dotLed) int dotLed(int k) { return clockface::dotLed(k); }
EXPORT(gridRow) const char* gridRow(int r) { return clockface::LETTERS[r]; }
EXPORT(inboxPtr) char* inboxPtr() { return inbox; }
EXPORT(inboxSize) int inboxSize() { return sizeof(inbox); }

// Lit words as "row,col,len;..." in reading order
EXPORT(wordsAt) const char* wordsAt(int hour, int minute) {
  const auto f = clockface::compute(hour, minute, settings);
  int n = 0;
  words[0] = 0;
  for (int i = 0; i < f.wordCount; i++)
    n += snprintf(words + n, sizeof(words) - n, "%d,%d,%d;", f.words[i].row, f.words[i].col, f.words[i].len);
  return words;
}

enum { S_MODE, S_COLOR, S_COLOR2, S_COLORMODE, S_SPEED, S_EFFECT, S_TRANSITION, S_TRANSMS, S_QUARTER, S_THREEQUARTER,
       S_TWENTY, S_PREFIX, S_SCROLL, S_BRIGHTNESS };
EXPORT(set) void set(int key, uint32_t v) {
  switch (key) {
    case S_MODE: settings.mode = v; break;
    case S_COLOR: settings.color = v; break;
    case S_COLOR2: settings.color2 = v; break;
    case S_COLORMODE: settings.colorMode = v; break;
    case S_SPEED: settings.speed = constrain(v, 1u, 100u); break;
    case S_EFFECT: settings.effect = v; break;
    case S_TRANSITION: settings.transition = v; break;
    case S_TRANSMS: settings.transMs = v; break;
    case S_QUARTER: settings.quarter = v; break;
    case S_THREEQUARTER: settings.threeQuarter = v; break;
    case S_TWENTY: settings.twenty = v; break;
    case S_PREFIX: settings.prefix = v; break;
    case S_SCROLL: settings.customScroll = v; break;
    case S_BRIGHTNESS: settings.brightness = constrain(v, 1u, 255u); break;
  }
  display::settingsChanged();
}
EXPORT(setScrollText) void setScrollText() {
  settings.scrollText = String(inbox);
  display::settingsChanged();
}
EXPORT(replay) void replay() { display::replayTransition(); }
EXPORT(test) void test(int mode, uint32_t color, int index, int speed) {
  display::setTest((display::TestMode)mode, CRGB(color), index, 90, speed);
}
EXPORT(gameMessage) void gameMessage() {
  JsonDocument d;
  if (!deserializeJson(d, (const char*)inbox)) games::onText(0, d.as<JsonObjectConst>());
}
EXPORT(gameKey) void gameKey(int key, int down) { games::onKey(0, key, down); }
EXPORT(gameActive) int gameActive() { return games::active(); }
// FastLED's own estimate for the current frame, before the 7 A limit
EXPORT(milliamps) uint32_t milliamps() {
  const uint32_t mw = calculate_unscaled_power_mW(display::frame(), LED_COUNT);
  return mw * display::brightness() / 255 / LED_VOLTAGE_V;
}
EXPORT(maxMilliamps) int maxMilliamps() { return LED_MAX_MILLIAMPS; }
