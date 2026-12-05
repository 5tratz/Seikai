fn main() {
    // Branding lives in icons/. Without these, the resource compiler can be
    // skipped on a rebuild and the executable keeps a stale icon.
    println!("cargo:rerun-if-changed=icons");
    println!("cargo:rerun-if-changed=tauri.conf.json");

    tauri_build::build();
}
