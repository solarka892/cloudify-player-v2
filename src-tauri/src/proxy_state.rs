//! The person's own proxy, for a track SoundCloud refuses in their region.
//! The address (it may carry a user name and password) lives in the keychain
//! and never goes back to the window, which only learns where it points
//! (`scheme://host:port`). Nothing goes through it unless the window asks for
//! a stream by it, and the window asks only after the normal way was refused.

use serde::Serialize;
use soundcloud::Client;
use tokio::sync::Mutex;
use url::Url;

use crate::error::{CommandError, CommandResult};
use crate::keychain;

/// What the window may know about the proxy.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProxyStatus {
    pub configured: bool,
    /// `scheme://host:port`, without any user name or password.
    pub shown: Option<String>,
}

#[derive(Default)]
pub struct ProxyState {
    /// `None` until read from the keychain; then the address, if there is one.
    url: Mutex<Option<Option<String>>>,
    /// The proxied client, with the address and the sign-in it was made for.
    client: Mutex<Option<(String, Option<String>, Client)>>,
}

/// Where an address points, without its credentials.
pub fn shown(address: &str) -> Option<String> {
    let url = Url::parse(address).ok()?;
    let host = url.host_str()?;
    Some(match url.port() {
        Some(port) => format!("{}://{host}:{port}", url.scheme()),
        None => format!("{}://{host}", url.scheme()),
    })
}

impl ProxyState {
    async fn address(&self) -> CommandResult<Option<String>> {
        let mut slot = self.url.lock().await;
        if slot.is_none() {
            *slot = Some(keychain::load_proxy().await?);
        }
        Ok(slot.clone().flatten())
    }

    pub async fn status(&self) -> CommandResult<ProxyStatus> {
        let address = self.address().await?;
        Ok(ProxyStatus {
            configured: address.is_some(),
            shown: address.as_deref().and_then(shown),
        })
    }

    /// Keeps the address after checking it reads as a proxy; an empty one forgets it.
    pub async fn save(&self, address: &str) -> CommandResult<ProxyStatus> {
        let address = address.trim();
        if address.is_empty() {
            return self.forget().await;
        }
        soundcloud::Client::builder().proxy(address)?;
        keychain::save_proxy(address.to_string()).await?;
        *self.url.lock().await = Some(Some(address.to_string()));
        *self.client.lock().await = None;
        self.status().await
    }

    pub async fn forget(&self) -> CommandResult<ProxyStatus> {
        keychain::forget_proxy().await?;
        *self.url.lock().await = Some(None);
        *self.client.lock().await = None;
        self.status().await
    }

    /// A client that acts as the same person, through the proxy.
    pub async fn client(&self, main: &Client) -> CommandResult<Client> {
        let address = self
            .address()
            .await?
            .ok_or_else(|| CommandError::App("no proxy is set".into()))?;
        let token = main.current_token().map(|token| token.expose().to_owned());
        let mut slot = self.client.lock().await;
        if let Some((kept_address, kept_token, client)) = slot.as_ref()
            && *kept_address == address
            && *kept_token == token
        {
            return Ok(client.clone());
        }
        let mut builder = Client::builder().proxy(&address)?;
        if let Some(token) = main.current_token() {
            builder = builder.token(token);
        }
        let client = builder.build()?;
        *slot = Some((address, token, client.clone()));
        Ok(client)
    }

    /// Whether SoundCloud can be reached through the proxy at all.
    pub async fn test(&self, main: &Client) -> CommandResult<()> {
        self.client(main).await?.warm_up().await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::shown;

    #[test]
    fn shows_where_it_points_and_never_the_password() {
        assert_eq!(
            shown("socks5://user:secret@10.0.0.2:1080").as_deref(),
            Some("socks5://10.0.0.2:1080")
        );
        assert_eq!(
            shown("http://proxy.example").as_deref(),
            Some("http://proxy.example")
        );
        assert_eq!(shown("not an address"), None);
    }
}
