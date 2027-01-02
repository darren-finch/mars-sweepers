// The same page as in src/data/reports.js. The game can't ask for any other.
const REPORTS: &str = "https://github.com/darren-finch/mars-sweepers/issues/new/choose";

// Opens it in the player's own browser, because a window of the app has no sign-in.
#[tauri::command]
fn open_reports() -> Result<(), String> {
    std::process::Command::new("explorer")
        .arg(REPORTS)
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![open_reports])
        .run(tauri::generate_context!())
        .expect("error while running the Mars Sweepers window");
}
