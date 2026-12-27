# Dustline Rally (Godot) - the shared C++ game code from ../../rally/src as a Godot extension.
#   cmake -S native -B native/build -DGODOT_CPP_DIR=... (optional: a local copy of godot-cpp) && cmake --build native/build -j
cmake_minimum_required(VERSION 3.20)
project(dustline_godot LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()

include(FetchContent)
set(GODOTCPP_API_VERSION "4.8" CACHE STRING "")
set(GODOT_CPP_DIR "" CACHE PATH "Local copy of godot-cpp (10.0.1); downloaded when empty")
set(RAYLIB_DIR "" CACHE PATH "Local copy of the raylib 5.5 source; downloaded when empty")
if(GODOT_CPP_DIR)
  add_subdirectory(${GODOT_CPP_DIR} godot-cpp EXCLUDE_FROM_ALL)
else()
  FetchContent_Declare(godotcpp GIT_REPOSITORY https://github.com/godotengine/godot-cpp.git GIT_TAG 10.0.1-stable GIT_SHALLOW TRUE)
  FetchContent_MakeAvailable(godotcpp)
endif()
if(NOT RAYLIB_DIR)
  # source only: raylib itself is never built or linked, just its image and font code and its headers
  FetchContent_Declare(raylibsrc GIT_REPOSITORY https://github.com/raysan5/raylib.git GIT_TAG 5.5 GIT_SHALLOW TRUE SOURCE_SUBDIR none)
  FetchContent_MakeAvailable(raylibsrc)
  set(RAYLIB_DIR ${raylibsrc_SOURCE_DIR})
endif()

set(GAME ${CMAKE_CURRENT_SOURCE_DIR}/../../rally/src)
add_library(dustline SHARED
  register.cpp bridge.cpp renderer_bridge.cpp game_core.cpp
  ${GAME}/world.cpp ${GAME}/world_city.cpp ${GAME}/world_design.cpp ${GAME}/world_detail.cpp ${GAME}/world_landmarks.cpp
  ${GAME}/world_tarmac.cpp ${GAME}/maps.cpp ${GAME}/car.cpp ${GAME}/carmodel.cpp ${GAME}/freeroam.cpp ${GAME}/audio.cpp
  ${RAYLIB_DIR}/src/rtextures.c ${RAYLIB_DIR}/src/rtext.c ${RAYLIB_DIR}/src/utils.c rl_stubs.c)
target_include_directories(dustline PRIVATE ${GAME} ${RAYLIB_DIR}/src)
target_compile_definitions(dustline PRIVATE PLATFORM_DESKTOP GRAPHICS_API_OPENGL_33 SUPPORT_FILEFORMAT_JPG=1)
target_link_libraries(dustline PRIVATE godot-cpp)
if(NOT MSVC)
  # raylib's names stay inside the library
  target_compile_options(dustline PRIVATE -fvisibility=hidden $<$<COMPILE_LANGUAGE:C>:-w>)
endif()
if(ANDROID)
  set(OUT android.${ANDROID_ABI})
elseif(WIN32)
  set(OUT windows.x86_64)
elseif(APPLE)
  set(OUT macos.universal)
else()
  set(OUT linux.x86_64)
  target_link_options(dustline PRIVATE -Wl,--no-undefined)
endif()
set_target_properties(dustline PROPERTIES OUTPUT_NAME dustline.${OUT}
  LIBRARY_OUTPUT_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR}/../bin RUNTIME_OUTPUT_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR}/../bin)
