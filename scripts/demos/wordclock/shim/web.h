// Replaces the clock's web server: messages for "phone" 0 go straight to the page.
#pragma once
#include <Arduino.h>
namespace web {
bool sendTo(uint8_t client, const String& text);
bool clientConnected(uint8_t client);
}
