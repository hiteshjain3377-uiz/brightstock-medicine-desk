//! MEDIco Local desktop entry point. The app itself lives in lib.rs so Android can share it.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    medico_desktop_lib::run()
}
