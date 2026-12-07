//! Notices when the way to the internet changes under the app — a VPN comes
//! up or goes down, another Wi-Fi, a proxy set in the system's settings — and
//! starts SoundCloud over: new connections (which read the system's proxy
//! again), and a word to the window, which asks for its lists again. What
//! SoundCloud lets play depends on where a request comes from, so a track
//! closed in one country opens through a VPN to another without a restart.

use std::net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket};
use std::thread;
use std::time::Duration;

use hyper_util::client::proxy::matcher::Matcher;
use tauri::{AppHandle, Emitter, Manager};

use crate::state::AppState;

/// What the window hears when the way changed: ask SoundCloud again.
pub const EVENT: &str = "network-changed";

/// How often it looks: two quick questions to the system, nothing sent anywhere.
const EVERY: Duration = Duration::from_secs(4);

/// SoundCloud's API, for the system's proxy rules.
const API: &str = "https://api-v2.soundcloud.com/";

/// The way a request to SoundCloud would leave this computer now.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Way {
    /// The address traffic to the internet leaves from: the Wi-Fi's, or a
    /// VPN tunnel's while one carries everything.
    from: Option<IpAddr>,
    /// The proxy the system names for SoundCloud, if any.
    proxy: Option<String>,
}

impl Way {
    fn now() -> Self {
        Self {
            from: source_address(),
            proxy: system_proxy(),
        }
    }
}

/// The local address the system would send a packet to the internet from.
/// Connecting a UDP socket only looks the route up: nothing is sent.
fn source_address() -> Option<IpAddr> {
    let socket = UdpSocket::bind(SocketAddr::from((Ipv4Addr::UNSPECIFIED, 0))).ok()?;
    socket
        .connect(SocketAddr::from((Ipv4Addr::new(1, 1, 1, 1), 53)))
        .ok()?;
    socket.local_addr().ok().map(|address| address.ip())
}

/// The proxy the system's settings name for SoundCloud's API, read the way
/// reqwest reads it when it makes a client (the environment, then macOS's
/// or Windows' settings).
fn system_proxy() -> Option<String> {
    let api = http::Uri::from_static(API);
    Matcher::from_system()
        .intercept(&api)
        .map(|proxy| proxy.uri().to_string())
}

/// Whether to start over: the way changed and there is one. Losing the
/// network is the problem watcher's to tell; its return is a change.
fn changed(before: &Way, now: &Way) -> bool {
    before != now && now.from.is_some()
}

/// Looks every few seconds, on a thread of its own, for as long as the app runs.
pub fn start(app: &AppHandle) {
    let app = app.clone();
    let spawned = thread::Builder::new()
        .name("network-watch".into())
        .spawn(move || {
            let mut last = Way::now();
            loop {
                thread::sleep(EVERY);
                let now = Way::now();
                if changed(&last, &now) {
                    let client = app.state::<AppState>().client_unsigned();
                    if let Err(error) = client.reconnect() {
                        eprintln!("cloudify: could not open new connections: {error}");
                    }
                    let _ = app.emit(EVENT, ());
                }
                last = now;
            }
        });
    if let Err(error) = spawned {
        eprintln!("cloudify: the network is not watched: {error}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn way(from: Option<[u8; 4]>, proxy: Option<&str>) -> Way {
        Way {
            from: from.map(IpAddr::from),
            proxy: proxy.map(str::to_owned),
        }
    }

    #[test]
    fn a_vpn_or_a_proxy_switched_on_is_a_change() {
        let home = way(Some([192, 168, 1, 20]), None);
        assert!(!changed(&home, &home.clone()));
        // A VPN that carries everything: traffic leaves from its tunnel.
        assert!(changed(&home, &way(Some([172, 27, 232, 10]), None)));
        // A VPN that sets the system's proxy.
        let proxied = way(Some([192, 168, 1, 20]), Some("http://127.0.0.1:1087/"));
        assert!(changed(&home, &proxied));
        // And switched off again.
        assert!(changed(&proxied, &home));
    }

    #[test]
    fn losing_the_network_is_not_a_change_but_its_return_is() {
        let home = way(Some([192, 168, 1, 20]), None);
        let gone = way(None, None);
        assert!(!changed(&home, &gone));
        assert!(changed(&gone, &home));
    }

    #[test]
    fn looking_never_fails_whatever_the_network() {
        // No network, a VPN, a proxy: both questions answer, maybe with nothing.
        let _ = Way::now();
    }
}
