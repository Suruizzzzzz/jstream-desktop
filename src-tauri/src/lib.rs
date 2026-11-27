use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

static OAUTH_CANCEL: AtomicBool = AtomicBool::new(false);

fn percent_decode(input: &str) -> String {
    let mut result = String::with_capacity(input.len());
    let mut bytes = input.bytes().peekable();
    while let Some(b) = bytes.next() {
        if b == b'%' {
            let h1 = bytes.next();
            let h2 = bytes.next();
            if let (Some(h1), Some(h2)) = (h1, h2) {
                if let Ok(hex) = std::str::from_utf8(&[h1, h2]) {
                    if let Ok(byte) = u8::from_str_radix(hex, 16) {
                        result.push(byte as char);
                        continue;
                    }
                }
            }
            result.push('%');
        } else if b == b'+' {
            result.push(' ');
        } else {
            result.push(b as char);
        }
    }
    result
}

fn extract_query_param(line: &str, param: &str) -> Option<String> {
    let path_and_query = line.split_whitespace().nth(1)?;
    let query = path_and_query
        .split_once('?')
        .map(|(_, q)| q)
        .or_else(|| path_and_query.split_once('#').map(|(_, q)| q))?;

    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == param {
                return Some(percent_decode(v));
            }
        }
    }
    None
}

#[tauri::command]
fn cancel_oauth_listener() {
    OAUTH_CANCEL.store(true, Ordering::SeqCst);
}

#[tauri::command]
async fn listen_for_oauth_callback(port: u16) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        OAUTH_CANCEL.store(false, Ordering::SeqCst);

        let addr = format!("127.0.0.1:{}", port);
        let listener = TcpListener::bind(&addr).map_err(|e| format!("Failed to bind to {}: {}", addr, e))?;
        listener.set_nonblocking(true).map_err(|e| e.to_string())?;

        let start = Instant::now();
        let timeout = Duration::from_secs(120);

        while start.elapsed() < timeout {
            if OAUTH_CANCEL.load(Ordering::SeqCst) {
                return Err("Sign-in cancelled.".to_string());
            }

            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_nonblocking(false);
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut buffer = [0u8; 4096];
                    let n = stream.read(&mut buffer).unwrap_or(0);
                    let req = String::from_utf8_lossy(&buffer[..n]);
                    let first_line = req.lines().next().unwrap_or("");

                    if first_line.contains("favicon.ico") {
                        let resp = "HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n";
                        let _ = stream.write_all(resp.as_bytes());
                        continue;
                    }

                    // Check for auth code
                    if let Some(code) = extract_query_param(first_line, "code") {
                        let html = r#"<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>JStream &bull; Signed In</title>
  <style>
    body { background: #141414; color: #F4F4F2; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
    .card { text-align: center; border: 1px solid #2E2E2E; padding: 40px; border-radius: 16px; background: #1E1E1E; box-shadow: 0 10px 30px rgba(0,0,0,0.5); max-width: 420px; }
    h1 { margin: 0 0 10px; font-size: 20px; font-weight: 700; color: #F4F4F2; }
    p { margin: 0; color: #8E8E93; font-size: 14px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Signed in to JStream</h1>
    <p>Authentication complete. You can close this tab and return to the JStream desktop app.</p>
  </div>
  <script>setTimeout(() => window.close(), 1500);</script>
</body>
</html>"#;
                        let resp = format!(
                            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                            html.len(),
                            html
                        );
                        let _ = stream.write_all(resp.as_bytes());
                        let _ = stream.flush();
                        return Ok(code);
                    }

                    // Check for error
                    if let Some(err) = extract_query_param(first_line, "error_description")
                        .or_else(|| extract_query_param(first_line, "error"))
                    {
                        let html = format!(r#"<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>JStream &bull; Sign In Error</title>
<style>
body {{ background: #141414; color: #F4F4F2; font-family: system-ui; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }}
.card {{ text-align: center; border: 1px solid #2E2E2E; padding: 40px; border-radius: 16px; background: #1E1E1E; }}
h1 {{ color: #E5484D; font-size: 18px; }}
p {{ color: #8E8E93; font-size: 14px; }}
</style>
</head>
<body><div class="card"><h1>Sign In Error</h1><p>{}</p></div></body>
</html>"#, err);
                        let resp = format!(
                            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                            html.len(),
                            html
                        );
                        let _ = stream.write_all(resp.as_bytes());
                        let _ = stream.flush();
                        return Err(err);
                    }

                    let resp = "HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n";
                    let _ = stream.write_all(resp.as_bytes());
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(150));
                }
                Err(e) => {
                    return Err(format!("Listener socket error: {}", e));
                }
            }
        }

        Err("Google Sign-In timed out. Please try again.".to_string())
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))?
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScannedAudioFile {
    pub file_path: String,
    pub file_name: String,
    pub title: String,
    pub artist: String,
    pub extension: String,
    pub size_bytes: u64,
}

#[tauri::command]
fn scan_folder_audio(folder_path: String) -> Result<Vec<ScannedAudioFile>, String> {
    let mut results = Vec::new();
    let root = Path::new(&folder_path);
    if !root.exists() || !root.is_dir() {
        return Err("Directory does not exist".to_string());
    }

    fn visit_dir(dir: &Path, results: &mut Vec<ScannedAudioFile>) {
        if let Ok(entries) = fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    visit_dir(&path, results);
                } else if path.is_file() {
                    if let Some(ext_os) = path.extension() {
                        let ext = ext_os.to_string_lossy().to_lowercase();
                        if matches!(ext.as_str(), "mp3" | "m4a" | "wav" | "flac" | "ogg" | "aac") {
                            let file_name = path
                                .file_name()
                                .map(|s| s.to_string_lossy().to_string())
                                .unwrap_or_default();

                            let stem = path
                                .file_stem()
                                .map(|s| s.to_string_lossy().to_string())
                                .unwrap_or_else(|| "Unknown Track".to_string());

                            let (artist, title) = if let Some((a, t)) = stem.split_once(" - ") {
                                (a.trim().to_string(), t.trim().to_string())
                            } else {
                                ("Unknown Artist".to_string(), stem.trim().to_string())
                            };

                            let size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);

                            results.push(ScannedAudioFile {
                                file_path: path.to_string_lossy().to_string(),
                                file_name,
                                title,
                                artist,
                                extension: ext,
                                size_bytes,
                            });
                        }
                    }
                }
            }
        }
    }

    visit_dir(root, &mut results);
    Ok(results)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            scan_folder_audio,
            listen_for_oauth_callback,
            cancel_oauth_listener
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
