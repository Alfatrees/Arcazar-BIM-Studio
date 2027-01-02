//! Every program we start belongs to one job of Windows, which ends them all when the shell ends,
//! however it ends (R20).

#[cfg(not(windows))]
use std::process::Child;

#[cfg(windows)]
mod windows {
    use std::os::windows::io::AsRawHandle;
    use std::process::Child;
    use windows_sys::Win32::Foundation::HANDLE;
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
        JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JobObjectExtendedLimitInformation,
        SetInformationJobObject, TerminateJobObject,
    };

    pub struct Job(HANDLE);
    // A handle of Windows may be used from any thread.
    unsafe impl Send for Job {}
    unsafe impl Sync for Job {}

    impl Job {
        pub fn new() -> Result<Self, String> {
            unsafe {
                let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
                let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
                limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
                let set = SetInformationJobObject(
                    job,
                    JobObjectExtendedLimitInformation,
                    (&raw const limits).cast(),
                    size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
                );
                if job.is_null() || set == 0 {
                    return Err(std::io::Error::last_os_error().to_string());
                }
                Ok(Self(job))
            }
        }

        pub fn hold(&self, child: &Child) -> Result<(), String> {
            match unsafe { AssignProcessToJobObject(self.0, child.as_raw_handle()) } {
                0 => Err(std::io::Error::last_os_error().to_string()),
                _ => Ok(()),
            }
        }

        pub fn end(&self) {
            unsafe { TerminateJobObject(self.0, 1) };
        }
    }
}

#[cfg(windows)]
pub use windows::Job;

/// Elsewhere there is no such thing; the shell is offered on Windows alone.
#[cfg(not(windows))]
pub struct Job;

#[cfg(not(windows))]
impl Job {
    pub fn new() -> Result<Self, String> {
        Ok(Self)
    }
    pub fn hold(&self, _: &Child) -> Result<(), String> {
        Ok(())
    }
    pub fn end(&self) {}
}
