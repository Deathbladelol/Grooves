cmake_minimum_required(VERSION 3.18)
project(Dustline LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release CACHE STRING "" FORCE)
endif()

option(DUSTLINE_SYSTEM_RAYLIB "Use an installed raylib instead of downloading it (desktop only)" OFF)

set(DUSTLINE_SOURCES
  src/main.cpp
  src/world.cpp
  src/world_tarmac.cpp
  src/world_city.cpp
  src/world_detail.cpp
  src/world_design.cpp
  src/world_landmarks.cpp
  src/maps.cpp
  src/freeroam.cpp
  src/car.cpp
  src/carmodel.cpp
  src/effects.cpp
  src/audio.cpp
  src/renderer.cpp
  src/hud.cpp
  src/updater.cpp)

include(FetchContent)

if(ANDROID)
  # ---------------------------------------------------------------------------
  # Android: raylib's own CMake forces OpenGL ES 2.0 on Android, so build its
  # sources directly with OpenGL ES 3.0 (needed for depth-texture shadows).
  # Produces libmain.so for a NativeActivity; android/build_apk.sh packages it.
  # ---------------------------------------------------------------------------
  FetchContent_Declare(raylib
    GIT_REPOSITORY https://github.com/raysan5/raylib.git
    GIT_TAG 5.5
    GIT_SHALLOW TRUE
    SOURCE_SUBDIR do-not-add-subdirectory)
  FetchContent_MakeAvailable(raylib)
  set(RL ${raylib_SOURCE_DIR}/src)

  # Request an ES 3 context from EGL (raylib 5.5 always asks for version 2).
  set(RCORE_ANDROID ${RL}/platforms/rcore_android.c)
  file(READ ${RCORE_ANDROID} RCORE_TEXT)
  string(REPLACE "EGL_CONTEXT_CLIENT_VERSION, 2," "EGL_CONTEXT_CLIENT_VERSION, 3," RCORE_TEXT_PATCHED "${RCORE_TEXT}")
  if(NOT RCORE_TEXT STREQUAL RCORE_TEXT_PATCHED)
    file(WRITE ${RCORE_ANDROID} "${RCORE_TEXT_PATCHED}")
  endif()

  set(GLUE ${ANDROID_NDK}/sources/android/native_app_glue)
  add_library(raylib_android STATIC
    ${RL}/rcore.c ${RL}/rshapes.c ${RL}/rtextures.c ${RL}/rtext.c ${RL}/rmodels.c ${RL}/raudio.c ${RL}/utils.c
    ${GLUE}/android_native_app_glue.c)
  target_compile_definitions(raylib_android PUBLIC PLATFORM_ANDROID GRAPHICS_API_OPENGL_ES3)
  target_compile_definitions(raylib_android PRIVATE SUPPORT_FILEFORMAT_JPG=1)  # photo textures
  # raylib 5.5 calls the ES2 extension name; GLES3 has it in core
  target_compile_definitions(raylib_android PRIVATE glDrawBuffersEXT=glDrawBuffers)
  target_include_directories(raylib_android PUBLIC ${RL} ${GLUE})
  set_target_properties(raylib_android PROPERTIES C_STANDARD 99 POSITION_INDEPENDENT_CODE ON)
  target_compile_options(raylib_android PRIVATE -w)

  add_library(main SHARED ${DUSTLINE_SOURCES})
  set(DUSTLINE_BUILD 0 CACHE STRING "Release build number baked into the app (0 = local build)")
  target_compile_definitions(main PRIVATE DUSTLINE_BUILD=${DUSTLINE_BUILD})
  target_link_libraries(main PRIVATE raylib_android android log EGL GLESv3 OpenSLES m dl atomic)
  target_link_options(main PRIVATE -u ANativeActivity_onCreate -Wl,-z,max-page-size=16384)
  target_compile_options(main PRIVATE -Wall -Wno-missing-field-initializers)
  return()
endif()

if(EMSCRIPTEN)
  # ---------------------------------------------------------------------------
  # Web (WebAssembly + WebGL 2): raylib built from source for PLATFORM_WEB with
  # the OpenGL ES 3 path, assets embedded in the .wasm (no separate data file).
  # Build with web/build_web.sh, which also copies the HTML shell.
  # ---------------------------------------------------------------------------
  FetchContent_Declare(raylib
    GIT_REPOSITORY https://github.com/raysan5/raylib.git
    GIT_TAG 5.5
    GIT_SHALLOW TRUE
    SOURCE_SUBDIR do-not-add-subdirectory)
  FetchContent_MakeAvailable(raylib)
  set(RL ${raylib_SOURCE_DIR}/src)
  add_library(raylib_web STATIC
    ${RL}/rcore.c ${RL}/rshapes.c ${RL}/rtextures.c ${RL}/rtext.c ${RL}/rmodels.c ${RL}/raudio.c ${RL}/utils.c)
  target_compile_definitions(raylib_web PUBLIC PLATFORM_WEB GRAPHICS_API_OPENGL_ES3)
  target_compile_definitions(raylib_web PRIVATE SUPPORT_FILEFORMAT_JPG=1)  # photo textures
  target_compile_definitions(raylib_web PRIVATE glDrawBuffersEXT=glDrawBuffers)
  target_include_directories(raylib_web PUBLIC ${RL})
  set_target_properties(raylib_web PROPERTIES C_STANDARD 99)
  target_compile_options(raylib_web PRIVATE -w -sUSE_GLFW=3)

  add_executable(dustline ${DUSTLINE_SOURCES})
  set_target_properties(dustline PROPERTIES SUFFIX ".js")
  target_link_libraries(dustline PRIVATE raylib_web)
  target_compile_options(dustline PRIVATE -Wall -Wno-missing-field-initializers)
  target_link_options(dustline PRIVATE
    -sUSE_GLFW=3 -sMIN_WEBGL_VERSION=2 -sMAX_WEBGL_VERSION=2
    -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=134217728 -sSTACK_SIZE=4194304
    -sINVOKE_RUN=0 -sEXPORTED_RUNTIME_METHODS=callMain,HEAPF32,HEAPU8,UTF8ToString -sENVIRONMENT=web
    --embed-file ${CMAKE_CURRENT_SOURCE_DIR}/assets@/assets)
  return()
endif()

# -----------------------------------------------------------------------------
# Desktop (Windows / macOS / Linux)
# -----------------------------------------------------------------------------
if(DUSTLINE_SYSTEM_RAYLIB)
  find_package(raylib 5.5 REQUIRED)
else()
  set(BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
  set(BUILD_GAMES OFF CACHE BOOL "" FORCE)
  FetchContent_Declare(raylib
    GIT_REPOSITORY https://github.com/raysan5/raylib.git
    GIT_TAG 5.5
    GIT_SHALLOW TRUE)
  FetchContent_MakeAvailable(raylib)
  target_compile_definitions(raylib PRIVATE SUPPORT_FILEFORMAT_JPG=1)  # photo textures
endif()

add_executable(dustline ${DUSTLINE_SOURCES})
target_link_libraries(dustline PRIVATE raylib)
if(MSVC)
  target_compile_options(dustline PRIVATE /W3)
else()
  target_compile_options(dustline PRIVATE -Wall -Wextra -Wno-missing-field-initializers)
endif()
if(APPLE)
  target_link_libraries(dustline PRIVATE "-framework IOKit" "-framework Cocoa" "-framework OpenGL")
endif()
# ship the bundled font next to the executable
add_custom_command(TARGET dustline POST_BUILD
  COMMAND ${CMAKE_COMMAND} -E copy_directory ${CMAKE_CURRENT_SOURCE_DIR}/assets $<TARGET_FILE_DIR:dustline>/assets)
