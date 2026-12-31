fn main() {
    // Tauri does not watch the pictures, so a new icon would never reach the app.
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}
