extends Node
## Autoload "Updater". When the game opens it looks for a newer build on GitHub,
## downloads it in the background, checks it, and hands it to Android to install.
## Android itself always asks the player to tap "Update"; apps cannot skip that.

signal changed

enum { IDLE, CHECKING, CURRENT, DOWNLOADING, READY, INSTALLING, FAILED }

const REPO := "Deathbladelol/Grooves"
const TAG := "lastcar-"                       ## the repo hosts other games too
const APK := "last-car-rolling.apk"
const DIR := "user://update"

var state := IDLE
var latest := 0
var note := ""
var _api := "https://api.github.com/repos/%s/releases?per_page=60" % REPO
var _url := ""
var _size := 0
var _sha := ""
var _http: HTTPRequest
var _asked := false


static func build() -> int:
	return int(ProjectSettings.get_setting("application/config/build_number", 0))


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var test := false
	for a in OS.get_cmdline_user_args(): # test hook: point it at a local server
		if a.begins_with("--update-api="):
			_api = a.get_slice("=", 1)
			test = true
	if (OS.has_feature("android") and build() > 0) or test:
		check()


func check() -> void:
	if state in [CHECKING, DOWNLOADING, INSTALLING]:
		return
	_go(CHECKING)
	var h := _request()
	h.timeout = 15.0
	h.request_completed.connect(_on_list.bind(h))
	if h.request(_api, ["User-Agent: LastCarRolling", "Accept: application/vnd.github+json"]) != OK:
		_fail("COULD NOT CHECK FOR UPDATES")


func _on_list(result: int, code: int, _h: PackedStringArray, body: PackedByteArray, http: HTTPRequest) -> void:
	http.queue_free()
	if result != HTTPRequest.RESULT_SUCCESS or code != 200:
		_fail("COULD NOT CHECK FOR UPDATES")
		return
	var list: Variant = JSON.parse_string(body.get_string_from_utf8())
	latest = 0
	if list is Array:
		for r: Variant in list:
			if not r is Dictionary or r.get("draft", false) or not str(r.get("tag_name", "")).begins_with(TAG):
				continue
			var n := int(str(r.tag_name).trim_prefix(TAG))
			if n <= latest:
				continue
			for a: Dictionary in r.get("assets", []):
				if a.get("name", "") == APK:
					latest = n
					_url = a.get("browser_download_url", "")
					_size = int(a.get("size", 0))
					_sha = str(a.get("digest", "")).trim_prefix("sha256:") if a.get("digest") != null else ""
	if latest <= build():
		_clear()
		_go(CURRENT)
	elif _good(_file()):
		_go(READY) # already downloaded last time
	elif App.auto_update:
		download()
	else:
		note = "BUILD %d IS OUT" % latest
		_go(IDLE)


func download() -> void:
	if latest <= build() or state == DOWNLOADING:
		return
	_clear()
	DirAccess.make_dir_recursive_absolute(DIR)
	_http = _request()
	_http.use_threads = true
	_http.download_chunk_size = 262144
	_http.download_file = DIR + "/part"
	_http.request_completed.connect(_on_file)
	_go(DOWNLOADING)
	if _http.request(_url, ["User-Agent: LastCarRolling"]) != OK:
		_fail("DOWNLOAD FAILED")


func progress() -> float:
	return clampf(float(_http.get_downloaded_bytes()) / maxf(1.0, _size), 0.0, 1.0) if state == DOWNLOADING and is_instance_valid(_http) else 0.0


func _on_file(result: int, code: int, _h: PackedStringArray, _b: PackedByteArray) -> void:
	_http.queue_free()
	if result != HTTPRequest.RESULT_SUCCESS or code != 200 or not _good(DIR + "/part"):
		_clear()
		_fail("DOWNLOAD FAILED")
		return
	DirAccess.rename_absolute(DIR + "/part", _file())
	_go(READY)


## Offer it once by itself, but only from the menu, never in the middle of a race.
func offer() -> void:
	if state == READY and not _asked and App.auto_update:
		_asked = true
		install()


func install() -> void:
	if state != READY:
		return
	if not OS.has_feature("android"):
		print("UPDATE READY ", ProjectSettings.globalize_path(_file()))
		return
	if OS.shell_open(ProjectSettings.globalize_path(_file())) != OK:
		OS.shell_open(_url) # fall back to the browser


func _file() -> String:
	return "%s/build-%d.apk" % [DIR, latest]


func _good(path: String) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null or f.get_length() != _size or _size == 0:
		return false
	return _sha == "" or FileAccess.get_sha256(path) == _sha


func _clear() -> void:
	var d := DirAccess.open(DIR)
	if d:
		for f in d.get_files():
			d.remove(f)


func _request() -> HTTPRequest:
	var h := HTTPRequest.new()
	add_child(h)
	return h


func _fail(t: String) -> void:
	note = t
	_go(FAILED)


func _go(s: int) -> void:
	state = s
	changed.emit()
