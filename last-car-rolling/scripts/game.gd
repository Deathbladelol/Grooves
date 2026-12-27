class_name Game
## Choices that survive a scene reload.
static var in_menu := true
static var arena := 0
static var high := true          ## graphics quality
static var pbr := true           ## scanned textures; off = simpler and faster
static var livery := 0
static var laps := 5
static var field_size := 12
static var strength_i := 1

const ARENAS := ["SUNSET SPEEDWAY", "THE JUNKYARD"]
const LIVERIES := ["hero", "red", "blue", "black", "teal", "white", "purple", "orange"]
const LIVERY_NAMES := ["#7 HORNET", "#43 REDNECK ROYALTY", "#88 VOLTZ", "#13 HELLFIRE", "#24 MAMA D'S", "#51 GREEN MILE", "#66 GRAPE CRUSH", "#9 NIGHT SHIFT"]
const LIVERY_NUM := [7, 43, 88, 13, 24, 51, 66, 9]
const LIVERY_COLOR := [Color("f2b705"), Color("d32027"), Color("2f7bff"), Color("ff6a1a"), Color("12b8b0"), Color("e9e6dd"), Color("a070ff"), Color("ff7a2a")]
## Phones ship a smaller copy of each sky.
static func sky(file: String) -> Texture2D:
	var big := "res://assets/textures/" + file
	return load(big if ResourceLoader.exists(big) else big.replace(".hdr", "_2k.exr"))


## name, frame strength, outer skin next to the frame, how much crush counts as 100%
const STRENGTHS := [["TIN CAN", 0.21, 0.3, 1.8], ["STOCK", 0.30, 0.35, 1.8], ["TANK", 0.62, 0.45, 1.5]]
