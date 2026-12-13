import AVFoundation
import MediaPlayer
import Security
import Tauri
import CryptoKit
import UIKit
import UniformTypeIdentifiers
import WebKit

// Cloudify's iPhone side. The same commands as the Kotlin plugin
// (`android/.../MobilePlugin.kt`); what the iPhone does not have yet answers
// «not on iPhone yet», and the app's Rust says so to the person.

private struct NameArgs: Decodable { let name: String }
private struct SecretArgs: Decodable { let name: String; let value: String }
private struct LinkArgs: Decodable { let url: String }
private struct HandlerArgs: Decodable { let handler: Channel }
private struct HapticArgs: Decodable { let kind: String }
private struct PickArgs: Decodable {
  let kind: String
  let multiple: Bool
}
private struct Picked: Encodable { let paths: [String] }

/// Answers the files picker once, whichever way it closes.
private final class FileChooser: NSObject, UIDocumentPickerDelegate {
  private var done: (([URL]) -> Void)?

  init(done: @escaping ([URL]) -> Void) {
    self.done = done
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    done?(urls)
    done = nil
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    done?([])
    done = nil
  }

  /// Moves the picker's copies into `Caches/picked`, under their own names.
  static func keep(_ urls: [URL]) -> [String] {
    let files = FileManager.default
    guard let caches = files.urls(for: .cachesDirectory, in: .userDomainMask).first else { return [] }
    let folder = caches.appendingPathComponent("picked", isDirectory: true)
    try? files.removeItem(at: folder)
    try? files.createDirectory(at: folder, withIntermediateDirectories: true)
    var paths: [String] = []
    for url in urls {
      let name = url.lastPathComponent.isEmpty ? "file-\(UUID().uuidString)" : url.lastPathComponent
      var target = folder.appendingPathComponent(name)
      var n = 2
      while files.fileExists(atPath: target.path) {
        target = folder.appendingPathComponent("\(n)-\(name)")
        n += 1
      }
      do {
        try files.moveItem(at: url, to: target)
        paths.append(target.path)
      } catch {
        // A file that will not move is left out; the rest come in.
      }
    }
    return paths
  }
}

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
    Self.dropAccessoryBar(of: webview)
  }

  /// The keyboard's «⌃ ⌄ ✓» bar is WebKit's own, for web forms; an app has
  /// none. Its content view is given a subclass whose accessory view is nil.
  private static func dropAccessoryBar(of webview: WKWebView) {
    guard
      let content = webview.scrollView.subviews.first(where: {
        String(describing: type(of: $0)).hasPrefix("WKContent")
      }),
      let base = object_getClass(content)
    else { return }
    let name = "\(NSStringFromClass(base))_NoAccessory"
    var bare: AnyClass? = NSClassFromString(name)
    if bare == nil, let made = objc_allocateClassPair(base, name, 0) {
      let none: @convention(block) (AnyObject) -> AnyObject? = { _ in nil }
      let getter = #selector(getter: UIResponder.inputAccessoryView)
      if let method = class_getInstanceMethod(UIResponder.self, getter) {
        class_addMethod(
          made, getter, imp_implementationWithBlock(none), method_getTypeEncoding(method))
      }
      objc_registerClassPair(made)
      bare = made
    }
    if let bare { object_setClass(content, bare) }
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

  /// The key fell out: soundcloud.com, out of sight, may renew it by itself.
  @objc public func signInSilently(_ invoke: Invoke) {
    DispatchQueue.main.async {
      SilentSignIn.start { token in invoke.resolve(SignedIn(token: token)) }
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
    // Into the background: the webview interrupts the waiting <audio> and says «paused»;
    // put ours back once it has.
    NotificationCenter.default.addObserver(
      forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main
    ) { [weak self] _ in
      for delay in [0.3, 1.0, 2.5] {
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) { self?.tellLockScreen() }
      }
    }
    // A call or another app takes the sound away: the player pauses.
    NotificationCenter.default.addObserver(
      forName: AVAudioSession.interruptionNotification, object: nil, queue: .main
    ) { [weak self] note in
      let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
      // «Was suspended» is the system telling of a past suspension, not a call now: no pause.
      let wasSuspended = note.userInfo?[AVAudioSessionInterruptionWasSuspendedKey] as? Bool ?? false
      if raw == AVAudioSession.InterruptionType.began.rawValue && !wasSuspended {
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

  // The webview publishes its own «now playing» for its <audio> elements: ±10 s rounds and,
  // when the app goes to the background and the waiting (preloaded) element is interrupted,
  // «paused» while the music plays on. What the app said last is put back over it: when it
  // changes, when the app steps into the background, and every few seconds while it plays.
  private var lastState: MediaState?
  private var lastStateAt = Date()
  private var keeper: Timer?

  @objc public func mediaUpdate(_ invoke: Invoke) throws {
    let state = try invoke.parseArgs(MediaState.self)
    DispatchQueue.main.async {
      self.listenToCommands()
      self.lastState = state
      self.lastStateAt = Date()
      if state.artwork != self.artworkUrl {
        self.artworkUrl = state.artwork
        self.artwork = nil
        self.loadArtwork(state.artwork)
      }
      self.tellLockScreen()
      self.keeper?.invalidate()
      self.keeper = state.playing
        ? Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { [weak self] _ in
          self?.tellLockScreen()
        }
        : nil
    }
    invoke.resolve()
  }

  /** Our track, our state, our buttons: next and previous, not the webview's ±10 s. */
  private func tellLockScreen() {
    guard let state = lastState else { return }
    let center = MPRemoteCommandCenter.shared()
    // The webview's own ±10 s: its targets go (nil takes every one), then the commands.
    for command in [
      center.skipForwardCommand, center.skipBackwardCommand,
      center.seekForwardCommand, center.seekBackwardCommand,
    ] {
      command.removeTarget(nil)
      command.isEnabled = false
    }
    center.nextTrackCommand.isEnabled = state.hasNext
    center.previousTrackCommand.isEnabled = state.hasPrevious
    center.changePlaybackPositionCommand.isEnabled = true
    let duration = Double(state.durationMs) / 1000
    var elapsed = Double(state.positionMs) / 1000
    if state.playing { elapsed += Date().timeIntervalSince(lastStateAt) }
    if duration > 0 { elapsed = min(elapsed, duration) }
    var info: [String: Any] = [
      MPMediaItemPropertyTitle: state.title,
      MPMediaItemPropertyArtist: state.artist,
      MPMediaItemPropertyPlaybackDuration: duration,
      MPNowPlayingInfoPropertyElapsedPlaybackTime: elapsed,
      MPNowPlayingInfoPropertyPlaybackRate: state.playing ? 1.0 : 0.0,
      MPNowPlayingInfoPropertyDefaultPlaybackRate: 1.0,
    ]
    if let artwork { info[MPMediaItemPropertyArtwork] = artwork }
    let now = MPNowPlayingInfoCenter.default()
    now.nowPlayingInfo = info
    now.playbackState = state.playing ? .playing : .paused
  }

  private func loadArtwork(_ address: String?) {
    guard let address, let url = URL(string: address) else { return }
    URLSession.shared.dataTask(with: url) { data, _, _ in
      guard let data, let image = UIImage(data: data) else { return }
      DispatchQueue.main.async {
        guard self.artworkUrl == address else { return }
        let artwork = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
        self.artwork = artwork
        self.tellLockScreen()
      }
    }.resume()
  }

  @objc public func mediaStop(_ invoke: Invoke) {
    DispatchQueue.main.async {
      self.lastState = nil
      self.keeper?.invalidate()
      self.keeper = nil
      MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
      MPNowPlayingInfoCenter.default().playbackState = .stopped
    }
    invoke.resolve()
  }

  // MARK: A light tap under the finger.

  private let light = UIImpactFeedbackGenerator(style: .light)
  private let soft = UISelectionFeedbackGenerator()
  private let firm = UIImpactFeedbackGenerator(style: .medium)

  @objc public func haptic(_ invoke: Invoke) throws {
    let kind = try invoke.parseArgs(HapticArgs.self).kind
    DispatchQueue.main.async {
      switch kind {
      case "tick": self.soft.selectionChanged()
      case "thud": self.firm.impactOccurred()
      default: self.light.impactOccurred()
      }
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
  /// The system's «Files» (`audio` or `picture`): the chosen files come back as paths of
  /// copies in the app's caches (`picked/`, emptied each time), as on Android.
  @objc public func pickFiles(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(PickArgs.self)
    DispatchQueue.main.async {
      guard let parent = self.manager.viewController else {
        invoke.reject("no window to show the files over")
        return
      }
      let types: [UTType] = args.kind == "picture" ? [.jpeg, .png] : [.audio]
      let picker = UIDocumentPickerViewController(forOpeningContentTypes: types, asCopy: true)
      picker.allowsMultipleSelection = args.multiple
      let chooser = FileChooser { urls in
        DispatchQueue.global(qos: .userInitiated).async {
          invoke.resolve(Picked(paths: FileChooser.keep(urls)))
        }
      }
      self.chooser = chooser
      picker.delegate = chooser
      parent.present(picker, animated: true)
    }
  }

  private var chooser: FileChooser?
  @objc public func saveToDownloads(_ invoke: Invoke) { notYet(invoke) }
  @objc public func driveToken(_ invoke: Invoke) { notYet(invoke) }
  @objc public func driveForget(_ invoke: Invoke) { notYet(invoke) }
}

/// SoundCloud's sign-in page in a web view of its own, with a store of its
/// own that is thrown away after: nothing of the session stays behind, and
/// switching accounts works. Once the site sets its `oauth_token` cookie
/// (HttpOnly, so only the cookie store sees it) the value goes back and the
/// page closes. The page has no way into the app.
/// The session SoundCloud's page keeps in the app's own (persistent) web storage: the
/// account is remembered between sign-ins, as in Safari. Which `oauth_token` the app was
/// last handed is kept only as a hash, so a dead one is never handed back.
private enum WebSession {
  static let cookie = "oauth_token"
  private static let handedKey = "cloudify.signin.handed"

  static var store: WKWebsiteDataStore { .default() }

  static func hash(_ value: String) -> String {
    SHA256.hash(data: Data(value.utf8)).map { String(format: "%02x", $0) }.joined()
  }

  static func handed(_ value: String) {
    UserDefaults.standard.set(hash(value), forKey: handedKey)
  }

  /// The SoundCloud session cookie, if there is one the app was not handed before.
  static func fresh(_ done: @escaping (String?) -> Void) {
    store.httpCookieStore.getAllCookies { cookies in
      let last = UserDefaults.standard.string(forKey: handedKey)
      let found = cookies.first {
        $0.name == cookie && $0.domain.hasSuffix("soundcloud.com") && !$0.value.isEmpty
      }
      guard let found, hash(found.value) != last else { return done(nil) }
      done(found.value)
    }
  }

  /// Whether the cookie there now is the one the app was handed (and so, here, a dead one).
  static func stale(_ done: @escaping (HTTPCookie?) -> Void) {
    store.httpCookieStore.getAllCookies { cookies in
      let last = UserDefaults.standard.string(forKey: handedKey)
      done(cookies.first {
        $0.name == cookie && $0.domain.hasSuffix("soundcloud.com") && hash($0.value) == last
      })
    }
  }

  static func configuration() -> WKWebViewConfiguration {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = store
    config.preferences.javaScriptCanOpenWindowsAutomatically = true
    // Sign-in pages (Google's above all) turn away a web view that does not say it is Safari.
    config.applicationNameForUserAgent = "Version/18.0 Mobile/15E148 Safari/604.1"
    return config
  }
}

/// No window: soundcloud.com opened out of sight, in case its own page renews a session
/// the app's key fell out of. A fresh `oauth_token` within a few seconds, or nothing.
private final class SilentSignIn: NSObject, WKNavigationDelegate {
  private static var running: SilentSignIn?
  private let done: (String?) -> Void
  private var web: WKWebView?
  private var timer: Timer?
  private var started = Date()

  private init(done: @escaping (String?) -> Void) {
    self.done = done
  }

  static func start(_ done: @escaping (String?) -> Void) {
    let job = SilentSignIn(done: done)
    running = job
    let web = WKWebView(frame: CGRect(x: 0, y: 0, width: 390, height: 844), configuration: WebSession.configuration())
    job.web = web
    web.load(URLRequest(url: URL(string: "https://soundcloud.com/discover")!))
    job.timer = Timer.scheduledTimer(withTimeInterval: 0.7, repeats: true) { [weak job] _ in job?.look() }
  }

  private func look() {
    if Date().timeIntervalSince(started) > 12 { return finish(nil) }
    WebSession.fresh { [weak self] token in
      if let token { self?.finish(token) }
    }
  }

  private func finish(_ token: String?) {
    guard timer != nil else { return }
    timer?.invalidate()
    timer = nil
    web?.stopLoading()
    web = nil
    if let token { WebSession.handed(token) }
    done(token)
    Self.running = nil
  }
}

private final class SignInController: UIViewController, WKNavigationDelegate, WKUIDelegate {
  private static let page = URL(string: "https://soundcloud.com/signin")!

  private let done: (String?) -> Void
  private var finished = false
  private var timer: Timer?
  private var web: WKWebView!
  /// A window a page opened (Google's sign-in), shown over the page until it closes.
  private var popup: WKWebView?
  private var checkedStale = false

  init(done: @escaping (String?) -> Void) {
    self.done = done
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) { nil }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .systemBackground
    web = WKWebView(frame: view.bounds, configuration: WebSession.configuration())
    web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    web.navigationDelegate = self
    web.uiDelegate = self
    view.addSubview(web)
    navigationItem.leftBarButtonItem = UIBarButtonItem(
      barButtonSystemItem: .cancel, target: self, action: #selector(cancel))
    navigationItem.title = "SoundCloud"
    web.load(URLRequest(url: Self.page))
    timer = Timer.scheduledTimer(withTimeInterval: 0.6, repeats: true) { [weak self] _ in self?.look() }
  }

  private func look() {
    WebSession.fresh { [weak self] token in
      if let token { self?.finish(token) }
    }
  }

  // The page is up and still holds the key the app already found dead: SoundCloud did not
  // renew it, so it goes, and the page asks for the account (remembered by Google, the
  // keychain's passwords, SoundCloud itself).
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard webView === web, !checkedStale else { return }
    checkedStale = true
    DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [weak self] in
      WebSession.stale { cookie in
        guard let cookie, let self, !self.finished else { return }
        WebSession.store.httpCookieStore.delete(cookie) {
          self.web.load(URLRequest(url: Self.page))
        }
      }
    }
  }

  // «Войти через Google» opens a window of its own: it is shown over the page, sharing its
  // storage, and goes when it closes itself (it then hands the sign-in back to the page).
  func webView(
    _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
    for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    popup?.removeFromSuperview()
    let child = WKWebView(frame: view.bounds, configuration: configuration)
    child.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    child.uiDelegate = self
    child.navigationDelegate = self
    view.addSubview(child)
    popup = child
    navigationItem.leftBarButtonItem = UIBarButtonItem(
      barButtonSystemItem: .close, target: self, action: #selector(closePopup))
    return child
  }

  func webViewDidClose(_ webView: WKWebView) {
    if webView === popup { closePopup() }
  }

  @objc private func closePopup() {
    popup?.removeFromSuperview()
    popup = nil
    navigationItem.leftBarButtonItem = UIBarButtonItem(
      barButtonSystemItem: .cancel, target: self, action: #selector(cancel))
  }

  @objc private func cancel() {
    finish(nil)
  }

  private func finish(_ token: String?) {
    if finished { return }
    finished = true
    timer?.invalidate()
    if let token { WebSession.handed(token) }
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
public func initPlugin() -> Plugin {
  return MobilePlugin()
}
