#pragma once
namespace light {
inline bool found() { return false; }  // no BH1750 in the browser
inline float lux() { return -1; }
}
