import AVFoundation
import MediaPlayer
import Security
import Tauri
import UIKit
import WebKit

// Cloudify's iPhone side. The same commands as the Kotlin plugin
// (`android/.../MobilePlugin.kt`); what the iPhone does not have yet answers
// «not on iPhone yet», and the app's Rust says so to the person.

private struct NameArgs: Decodable { let name: String }
private struct SecretArgs: Decodable { let name: String; let value: String }
private struct LinkArgs: Decodable { let url: String }
private struct HandlerArgs: Decodable { let handler: Channel }

private struct Found: Encodable { let value: String? }
private struct SignedIn: Encodable { let token: String? }
private struct DeviceName: Encodable { let name: String }

/// Mirrors `MediaState` in `plugins/mobile/src/lib.rs`.
private struct MediaState: Decodable {
  let title: String
  let artist: String
  let artwork: String?
  let durationMs: UInt64
  let positionMs: UInt64
  let playing: Bool
  let hasPrevious: Bool
  let hasNext: Bool
}

/// Mirrors `MediaAction` in `plugins/mobile/src/lib.rs`.
private struct MediaAction: Encodable {
  let action: String
  var positionMs: UInt64? = nil
}

class MobilePlugin: Plugin {
  private var events: Channel?
  private var commandsReady = false
  private var artworkUrl: String?
  private var artwork: MPMediaItemArtwork?

  override func load(webview: WKWebView) {
    // Music keeps playing with the screen off and past the silent switch.
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
    try? AVAudioSession.sharedInstance().setActive(true)
    // The page is drawn under the status bar and the home indicator; CSS's
    // `env(safe-area-inset-*)` tells it how far.
    webview.scrollView.contentInsetAdjustmentBehavior = .never
    webview.scrollView.bounces = false
    webview.allowsLinkPreview = false
    // «Back», as on Android: a swipe in from the left edge of the screen.
    let edge = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(swipedFromEdge(_:)))
    edge.edges = .left
    webview.addGestureRecognizer(edge)
  }

  /// How far in a swipe from the edge must come to count as «back», in points.
  private static let backDistance: CGFloat = 70

  @objc private func swipedFromEdge(_ swipe: UIScreenEdgePanGestureRecognizer) {
    guard swipe.state == .ended, let view = swipe.view else { return }
    let moved = swipe.translation(in: view)
    let fast = swipe.velocity(in: view).x > 600
    if moved.x > Self.backDistance || (fast && moved.x > 20) {
      emit(MediaAction(action: "back"))
    }
  }

  // MARK: The token's safe: the Keychain, this device only.

  private static let service = "io.github.solarka892.cloudify"

  private func query(_ name: String) -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: Self.service,
      kSecAttrAccount as String: name,
    ]
  }

  @objc public func secretGet(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(NameArgs.self)
    var ask = query(args.name)
    ask[kSecReturnData as String] = true
    ask[kSecMatchLimit as String] = kSecMatchLimitOne
    var result: AnyObject?
    let status = SecItemCopyMatching(ask as CFDictionary, &result)
    switch status {
    case errSecSuccess:
      let value = (result as? Data).flatMap { String(data: $0, encoding: .utf8) }
      invoke.resolve(Found(value: value))
    case errSecItemNotFound:
      invoke.resolve(Found(value: nil))
    default:
      invoke.reject("the Keychain refused (\(status))")
    }
  }

  @objc public func secretSet(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(SecretArgs.self)
    let data = Data(args.value.utf8)
    let found = query(args.name)
    var status = SecItemUpdate(found as CFDictionary, [kSecValueData as String: data] as CFDictionary)
    if status == errSecItemNotFound {
      var add = found
      add[kSecValueData as String] = data
      add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
      status = SecItemAdd(add as CFDictionary, nil)
    }
    if status == errSecSuccess { invoke.resolve() } else { invoke.reject("the Keychain refused (\(status))") }
  }

  @objc public func secretDelete(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(NameArgs.self)
    let status = SecItemDelete(query(args.name) as CFDictionary)
    if status == errSecSuccess || status == errSecItemNotFound {
      invoke.resolve()
    } else {
      invoke.reject("the Keychain refused (\(status))")
    }
  }

  // MARK: Sign-in on SoundCloud's own page.

  @objc public func signIn(_ invoke: Invoke) {
    DispatchQueue.main.async {
      guard let parent = self.manager.viewController else {
        invoke.reject("no window to show sign-in over")
        return
      }
      let page = SignInController { token in invoke.resolve(SignedIn(token: token)) }
      let frame = UINavigationController(rootViewController: page)
      frame.modalPresentationStyle = .fullScreen
      parent.present(frame, animated: true)
    }
  }

  // MARK: The lock screen and the headset's buttons.

  @objc public func setEventHandler(_ invoke: Invoke) throws {
    events = try invoke.parseArgs(HandlerArgs.self).handler
    DispatchQueue.main.async { self.listenToCommands() }
    invoke.resolve()
  }

  private func emit(_ action: MediaAction) {
    try? events?.send(action)
  }

  private func listenToCommands() {
    if commandsReady { return }
    commandsReady = true
    let center = MPRemoteCommandCenter.shared()
    let simple: [(MPRemoteCommand, String)] = [
      (center.playCommand, "play"),
      (center.pauseCommand, "pause"),
      (center.nextTrackCommand, "next"),
      (center.previousTrackCommand, "previous"),
      (center.stopCommand, "stop"),
    ]
    for (command, name) in simple {
      command.addTarget { [weak self] _ in
        self?.emit(MediaAction(action: name))
        return .success
      }
    }
    center.togglePlayPauseCommand.addTarget { [weak self] _ in
      let playing = MPNowPlayingInfoCenter.default().playbackState == .playing
      self?.emit(MediaAction(action: playing ? "pause" : "play"))
      return .success
    }
    center.changePlaybackPositionCommand.addTarget { [weak self] event in
      guard let seek = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
      self?.emit(MediaAction(action: "seek", positionMs: UInt64(max(0, seek.positionTime) * 1000)))
      return .success
    }
    // A call or another app takes the sound away: the player pauses.
    NotificationCenter.default.addObserver(
      forName: AVAudioSession.interruptionNotification, object: nil, queue: .main
    ) { [weak self] note in
      let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
      if raw == AVAudioSession.InterruptionType.began.rawValue {
        self?.emit(MediaAction(action: "pause"))
      }
    }
    // Headphones pulled out: the music stops rather than going to the speaker.
    NotificationCenter.default.addObserver(
      forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main
    ) { [weak self] note in
      let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt
      if raw == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue {
        self?.emit(MediaAction(action: "pause"))
      }
    }
  }

  @objc public func mediaUpdate(_ invoke: Invoke) throws {
    let state = try invoke.parseArgs(MediaState.self)
    DispatchQueue.main.async {
      self.listenToCommands()
      let center = MPRemoteCommandCenter.shared()
      center.nextTrackCommand.isEnabled = state.hasNext
      center.previousTrackCommand.isEnabled = state.hasPrevious
      var info: [String: Any] = [
        MPMediaItemPropertyTitle: state.title,
        MPMediaItemPropertyArtist: state.artist,
        MPMediaItemPropertyPlaybackDuration: Double(state.durationMs) / 1000,
        MPNowPlayingInfoPropertyElapsedPlaybackTime: Double(state.positionMs) / 1000,
        MPNowPlayingInfoPropertyPlaybackRate: state.playing ? 1.0 : 0.0,
      ]
      if state.artwork == self.artworkUrl, let artwork = self.artwork {
        info[MPMediaItemPropertyArtwork] = artwork
      } else {
        self.artworkUrl = state.artwork
        self.artwork = nil
        self.loadArtwork(state.artwork)
      }
      let now = MPNowPlayingInfoCenter.default()
      now.nowPlayingInfo = info
      now.playbackState = state.playing ? .playing : .paused
    }
    invoke.resolve()
  }

  private func loadArtwork(_ address: String?) {
    guard let address, let url = URL(string: address) else { return }
    URLSession.shared.dataTask(with: url) { data, _, _ in
      guard let data, let image = UIImage(data: data) else { return }
      DispatchQueue.main.async {
        guard self.artworkUrl == address else { return }
        let artwork = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
        self.artwork = artwork
        var info = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
        info[MPMediaItemPropertyArtwork] = artwork
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
      }
    }.resume()
  }

  @objc public func mediaStop(_ invoke: Invoke) {
    DispatchQueue.main.async {
      MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
      MPNowPlayingInfoCenter.default().playbackState = .stopped
    }
    invoke.resolve()
  }

  // MARK: Links, sharing, the phone's name.

  @objc public func openUrl(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(LinkArgs.self)
    guard let url = URL(string: args.url) else {
      invoke.reject("not a link")
      return
    }
    // SoundCloud's own app takes its links when installed (universal links).
    DispatchQueue.main.async { UIApplication.shared.open(url) }
    invoke.resolve()
  }

  @objc public func share(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(LinkArgs.self)
    DispatchQueue.main.async {
      guard let parent = self.manager.viewController else {
        invoke.reject("no window to share from")
        return
      }
      let item: Any = URL(string: args.url) ?? args.url
      let sheet = UIActivityViewController(activityItems: [item], applicationActivities: nil)
      // An iPad shows the sheet as a bubble, which needs a place to point at.
      sheet.popoverPresentationController?.sourceView = parent.view
      sheet.popoverPresentationController?.sourceRect = CGRect(
        x: parent.view.bounds.midX, y: parent.view.bounds.maxY - 80, width: 1, height: 1)
      parent.present(sheet, animated: true)
      invoke.resolve()
    }
  }

  /// An iPhone has no «back» to step aside with: nothing to do.
  @objc public func leave(_ invoke: Invoke) {
    invoke.resolve()
  }

  @objc public func deviceName(_ invoke: Invoke) {
    DispatchQueue.main.async { invoke.resolve(DeviceName(name: UIDevice.current.name)) }
  }

  // MARK: Not on iPhone yet.

  private func notYet(_ invoke: Invoke) {
    invoke.reject("not on iPhone yet")
  }

  @objc public func relaySend(_ invoke: Invoke) { notYet(invoke) }
  @objc public func pickFiles(_ invoke: Invoke) { notYet(invoke) }
  @objc public func saveToDownloads(_ invoke: Invoke) { notYet(invoke) }
  @objc public func driveToken(_ invoke: Invoke) { notYet(invoke) }
  @objc public func driveForget(_ invoke: Invoke) { notYet(invoke) }
}

/// SoundCloud's sign-in page in a web view of its own, with a store of its
/// own that is thrown away after: nothing of the session stays behind, and
/// switching accounts works. Once the site sets its `oauth_token` cookie
/// (HttpOnly, so only the cookie store sees it) the value goes back and the
/// page closes. The page has no way into the app.
private final class SignInController: UIViewController, WKNavigationDelegate {
  private static let page = URL(string: "https://soundcloud.com/signin")!
  private static let cookie = "oauth_token"

  private let done: (String?) -> Void
  private var finished = false
  private var timer: Timer?
  private var web: WKWebView!

  init(done: @escaping (String?) -> Void) {
    self.done = done
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) { nil }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .systemBackground
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    // Sign-in pages (Google's above all) turn away a web view that does not say it is Safari.
    config.applicationNameForUserAgent = "Version/18.0 Mobile/15E148 Safari/604.1"
    web = WKWebView(frame: view.bounds, configuration: config)
    web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    web.navigationDelegate = self
    view.addSubview(web)
    navigationItem.leftBarButtonItem = UIBarButtonItem(
      barButtonSystemItem: .cancel, target: self, action: #selector(cancel))
    navigationItem.title = "SoundCloud"
    web.load(URLRequest(url: Self.page))
    timer = Timer.scheduledTimer(withTimeInterval: 0.6, repeats: true) { [weak self] _ in self?.look() }
  }

  private func look() {
    web.configuration.websiteDataStore.httpCookieStore.getAllCookies { [weak self] cookies in
      let token = cookies.first {
        $0.name == Self.cookie && $0.domain.hasSuffix("soundcloud.com") && !$0.value.isEmpty
      }
      if let token { self?.finish(token.value) }
    }
  }

  @objc private func cancel() {
    finish(nil)
  }

  private func finish(_ token: String?) {
    if finished { return }
    finished = true
    timer?.invalidate()
    done(token)
    dismiss(animated: true)
  }

  // A swipe down or any other way out still answers.
  override func viewDidDisappear(_ animated: Bool) {
    super.viewDidDisappear(animated)
    if !finished {
      finished = true
      timer?.invalidate()
      done(nil)
    }
  }
}

@_cdecl("init_plugin_cloudify_mobile")
func initPlugin() -> Plugin {
  return MobilePlugin()
}
