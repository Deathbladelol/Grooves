cmake_minimum_required(VERSION 3.16)
project(Dustline LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release CACHE STRING "" FORCE)
endif()

option(DUSTLINE_SYSTEM_RAYLIB "Use an installed raylib instead of downloading it" OFF)

if(DUSTLINE_SYSTEM_RAYLIB)
  find_package(raylib 5.5 REQUIRED)
else()
  include(FetchContent)
  set(BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
  set(BUILD_GAMES OFF CACHE BOOL "" FORCE)
  FetchContent_Declare(raylib
    GIT_REPOSITORY https://github.com/raysan5/raylib.git
    GIT_TAG 5.5
    GIT_SHALLOW TRUE)
  FetchContent_MakeAvailable(raylib)
endif()

add_executable(dustline
  src/main.cpp
  src/world.cpp
  src/car.cpp
  src/carmodel.cpp
  src/effects.cpp
  src/audio.cpp
  src/renderer.cpp
  src/hud.cpp)

target_link_libraries(dustline PRIVATE raylib)
if(MSVC)
  target_compile_options(dustline PRIVATE /W3)
else()
  target_compile_options(dustline PRIVATE -Wall -Wextra -Wno-missing-field-initializers)
endif()
if(APPLE)
  target_link_libraries(dustline PRIVATE "-framework IOKit" "-framework Cocoa" "-framework OpenGL")
endif()
