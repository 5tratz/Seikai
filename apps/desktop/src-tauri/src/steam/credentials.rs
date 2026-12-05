//! Storage for the user's own Steam Web API key.
//!
//! The key is never written to SQLite, logs, or the frontend. On Windows it goes
//! to the Credential Manager (DPAPI-backed, per user), where the user can revoke
//! it from the OS UI.

use keyring::Entry;

use crate::error::AppError;

const SERVICE: &str = "app.seikai.companion";
const ACCOUNT: &str = "steam-web-api-key";

fn entry() -> Result<Entry, AppError> {
    Entry::new(SERVICE, ACCOUNT).map_err(|error| {
        AppError::Credentials(format!("could not open the credential store: {error}"))
    })
}

pub fn store(api_key: &str) -> Result<(), AppError> {
    entry()?.set_password(api_key).map_err(|error| {
        AppError::Credentials(format!("could not save the Steam API key: {error}"))
    })
}

pub fn load() -> Result<Option<String>, AppError> {
    match entry()?.get_password() {
        Ok(secret) => Ok(Some(secret)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(AppError::Credentials(format!(
            "could not read the Steam API key: {error}"
        ))),
    }
}

pub fn delete() -> Result<(), AppError> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(AppError::Credentials(format!(
            "could not remove the Steam API key: {error}"
        ))),
    }
}
