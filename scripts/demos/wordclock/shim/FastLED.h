// The colour maths (CRGB, CHSV, blend, sin8, random8, HeatColor, power estimate ...) is the real FastLED.
// Only the LED output driver is replaced: frames are read from memory by the web page.
#pragma once
#include <Arduino.h>
#define FASTLED_INTERNAL
#include "fl_real/FastLED.h"

struct DemoLeds {
  uint8_t bri = 0;
  template <template <uint8_t, EOrder> class CHIP, uint8_t PIN, EOrder ORDER>
  void addLeds(CRGB*, int) {}
  void setMaxPowerInVoltsAndMilliamps(uint8_t, uint32_t) {}
  void setBrightness(uint8_t b) { bri = b; }
  void clear(bool = false) {}
  void show() {}
};
extern DemoLeds demoLeds;
template <uint8_t PIN, EOrder ORDER> class DemoChip {};
#define WS2812B DemoChip
#define FastLED demoLeds
