// Dustline Rally (Godot) - extension entry point.
#include "game_core.hpp"


using namespace godot;

static void Start(ModuleInitializationLevel level) {
    if (level != MODULE_INITIALIZATION_LEVEL_SCENE) return;
    GDREGISTER_CLASS(dlg::EnginePlayback);
    GDREGISTER_CLASS(dlg::EngineStream);
    GDREGISTER_CLASS(dlg::GameCore);
}
static void Stop(ModuleInitializationLevel) {}

extern "C" GDExtensionBool GDE_EXPORT dustline_init(GDExtensionInterfaceGetProcAddress get_proc, GDExtensionClassLibraryPtr lib, GDExtensionInitialization* init) {
    GDExtensionBinding::InitObject obj(get_proc, lib, init);
    obj.register_initializer(Start);
    obj.register_terminator(Stop);
    obj.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE);
    return obj.init();
}
