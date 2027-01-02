//! The one-time codes by which a window signs in (R10). The server checks them in
//! `services/api/src/api/auth/this_computer.py`.

use hmac::{Hmac, KeyInit, Mac};
use sha2::Sha256;
use std::time::{SystemTime, UNIX_EPOCH};

/// Shared with the server alone, through its standard input.
pub struct Secret([u8; 32]);

pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

impl Secret {
    pub fn new() -> Self {
        let mut bytes = [0; 32];
        getrandom::fill(&mut bytes).expect("Windows gives random numbers");
        Self(bytes)
    }

    /// As the server reads it.
    pub fn line(&self) -> String {
        hex(&self.0) + "\n"
    }

    /// `<random>.<seconds since 1970>.<seal of both>`
    pub fn code(&self) -> String {
        let mut random = [0; 16];
        getrandom::fill(&mut random).expect("Windows gives random numbers");
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_secs());
        self.seal(&format!("{}.{now}", hex(&random)))
    }

    fn seal(&self, said: &str) -> String {
        let mut seal = Hmac::<Sha256>::new_from_slice(&self.0).expect("any key length is good");
        seal.update(said.as_bytes());
        format!("{said}.{}", hex(&seal.finalize().into_bytes()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_code_is_sealed_as_the_server_checks_it() {
        // Made by Python: hmac.new(bytes(range(32)), b"ab.1", "sha256").hexdigest()
        let secret = Secret(std::array::from_fn(|i| i as u8));
        assert_eq!(
            secret.seal("ab.1"),
            "ab.1.89c60ad065a04911503627346b4fff8c8c2d1d4562cc46f8efe89b4b04e87ac7"
        );
        assert_eq!(secret.line().len(), 65);
        let code = secret.code();
        assert_eq!(code.split('.').count(), 3);
        assert_ne!(code, secret.code());
    }
}
