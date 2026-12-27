// raylib functions the shared code links against but that have nothing to do here: textures and drawing belong to Godot.
#include "raylib.h"

bool isGpuReady = false;
void rlTextureParameters(unsigned int id, int param, int value) { (void)id; (void)param; (void)value; }
void rlGenTextureMipmaps(unsigned int id, int w, int h, int format, int *mips) { (void)id; (void)w; (void)h; (void)format; *mips = 1; }
