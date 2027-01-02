//! Our server, which starts its database itself, as a program of ours (R20, R22). It is told to
//! stop by closing its standard input, and says on its standard output what it is doing.

use crate::{code::Secret, job::Job};
use serde::Deserialize;
use std::io::{BufRead, BufReader, Write};
use std::path::Path;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::time::{Duration, Instant};

/// One line of what the server says.
#[derive(Deserialize, Debug, PartialEq)]
#[serde(tag = "state", rename_all = "lowercase")]
pub enum Said {
    Making,
    Database,
    Tables,
    Server,
    Ready { address: String },
    Failed { code: String, message: String },
}

pub struct Server {
    child: Child,
    input: Option<ChildStdin>,
}

fn python(program: &Path) -> Command {
    let mut python = Command::new(program.join("python").join("python.exe"));
    python
        // Nothing of another Python on this computer is read, and nothing is written in our folder.
        .args(["-I", "-B", "-X", "utf8", "-m", "api.desktop"])
        .env("ARCAZAR_RESOURCES", program.join("resources"))
        .env("ARCAZAR_PG_BIN", program.join("postgresql").join("bin"));
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        python.creation_flags(CREATE_NO_WINDOW);
    }
    python
}

impl Server {
    /// Starts the server on `data` and gives each of its lines to `told`, on a thread of its own,
    /// until it ends.
    pub fn start(
        program: &Path,
        data: &Path,
        secret: &Secret,
        job: &Job,
        told: impl Fn(Said) + Send + 'static,
    ) -> Result<Self, String> {
        let mut child = python(program)
            .arg("--data")
            .arg(data)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| e.to_string())?;
        // Before it can start anything of its own, which then belongs to the job too: it waits
        // for its secret.
        job.hold(&child)?;
        let mut input = child.stdin.take().ok_or("no input")?;
        input
            .write_all(secret.line().as_bytes())
            .and_then(|()| input.flush())
            .map_err(|e| e.to_string())?;
        let output = child.stdout.take().ok_or("no output")?;
        std::thread::spawn(move || {
            for line in BufReader::new(output).lines().map_while(Result::ok) {
                if let Ok(said) = serde_json::from_str(&line) {
                    told(said);
                }
            }
        });
        Ok(Self {
            child,
            input: Some(input),
        })
    }

    pub fn ended(&mut self) -> bool {
        !matches!(self.child.try_wait(), Ok(None))
    }

    /// Asks it to stop and waits. True when it ended by itself in time.
    pub fn stop(&mut self, patience: Duration) -> bool {
        self.input = None;
        let until = Instant::now() + patience;
        while !self.ended() {
            if Instant::now() > until {
                return false;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        true
    }
}

/// What is wrong with a folder for a person's projects, in words; empty when it is good.
pub fn place_faults(program: &Path, folder: &Path, job: &Job) -> Result<Vec<String>, String> {
    #[derive(Deserialize)]
    struct Answer {
        faults: Vec<String>,
    }
    let child = python(program)
        .arg("--place")
        .arg(folder)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| e.to_string())?;
    job.hold(&child)?;
    let done = child.wait_with_output().map_err(|e| e.to_string())?;
    serde_json::from_slice::<Answer>(&done.stdout)
        .map(|a| a.faults)
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_lines_of_the_server_are_read() {
        let read = |line| serde_json::from_str::<Said>(line).ok();
        assert_eq!(read(r#"{"state": "making"}"#), Some(Said::Making));
        assert_eq!(
            read(r#"{"state": "ready", "address": "http://127.0.0.1:5"}"#),
            Some(Said::Ready {
                address: "http://127.0.0.1:5".into()
            })
        );
        assert_eq!(read("Traceback"), None);
    }
}
