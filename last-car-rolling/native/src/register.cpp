#include "softcars.h"
#include "spray.h"
#include "v8.h"
#include <gdextension_interface.h>
#include <godot_cpp/core/defs.hpp>
#include <godot_cpp/godot.hpp>
using namespace godot;
static void init(ModuleInitializationLevel l) { if (l == MODULE_INITIALIZATION_LEVEL_SCENE) { GDREGISTER_CLASS(SoftCars); GDREGISTER_CLASS(Spray); GDREGISTER_CLASS(V8Playback); GDREGISTER_CLASS(V8Stream); } }
static void deinit(ModuleInitializationLevel) {}
extern "C" GDExtensionBool GDE_EXPORT softcar_init(GDExtensionInterfaceGetProcAddress a, const GDExtensionClassLibraryPtr l, GDExtensionInitialization *i) {
	GDExtensionBinding::InitObject o(a, l, i); o.register_initializer(init); o.register_terminator(deinit); o.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE); return o.init();
}
