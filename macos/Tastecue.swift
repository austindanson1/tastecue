import AppKit
import UniformTypeIdentifiers
import WebKit

@main
@MainActor
final class Tastecue: NSObject, NSApplicationDelegate, NSWindowDelegate, WKUIDelegate,
  WKNavigationDelegate, WKScriptMessageHandlerWithReply
{
  private var window: NSWindow!
  private var web: WKWebView!
  private var store: TasteStore!
  private let resources = Bundle.main.resourceURL!
  private var capture: URL?
  private var loadStarted = false
  private var unsaved = false
  private var integration = false
  private var allowedToEdit: Bool { capture == nil || integration }
  private let files = FileManager.default

  static func main() {
    let app = NSApplication.shared
    let delegate = Tastecue()
    app.delegate = delegate
    withExtendedLifetime(delegate) { app.run() }
  }

  func applicationDidFinishLaunching(_ note: Notification) {
    let args = CommandLine.arguments
    if args.count == 3, args[1] == "--capture", args[2].hasPrefix("/"), args[2].hasSuffix(".png") {
      capture = URL(fileURLWithPath: args[2])
    }
    #if TASTECUE_INTEGRATION
      guard capture != nil else { exit(2) }
      integration = true
    #endif
    NSApp.setActivationPolicy(integration ? .accessory : (capture == nil ? .regular : .prohibited))
    let home =
      capture == nil
      ? files.homeDirectoryForCurrentUser
      : capture!.deletingLastPathComponent().appendingPathComponent(
        "tastecue-" + UUID().uuidString, isDirectory: true)
    store = TasteStore(
      home: home, skill: resources.appendingPathComponent("tastecue", isDirectory: true))
    let size = NSSize(width: 1240, height: 820)
    window = NSWindow(
      contentRect: NSRect(origin: .zero, size: size),
      styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false
    )
    window.title = "Tastecue"
    window.titlebarAppearsTransparent = true
    window.backgroundColor = NSColor(srgbRed: 0.88, green: 0.95, blue: 1, alpha: 1)
    window.appearance = NSAppearance(named: .aqua)
    window.minSize = NSSize(width: 355, height: 506)
    window.isReleasedWhenClosed = false
    window.center()
    window.delegate = self
    if capture == nil {
      window.setFrameAutosaveName("Tastecue library")
      if let frame = window.screen?.visibleFrame, !frame.contains(window.frame) {
        window.setContentSize(
          NSSize(
            width: min(size.width, frame.width - 38), height: min(size.height, frame.height - 62)))
        window.center()
      }
      menus()
    }
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    #if TASTECUE_INTEGRATION
      config.preferences.inactiveSchedulingPolicy = .none
      guard
        let probe = try? String(
          contentsOf: resources.appendingPathComponent("Frames.js"), encoding: .utf8)
      else { exit(2) }
      config.userContentController.addUserScript(
        WKUserScript(source: probe, injectionTime: .atDocumentStart, forMainFrameOnly: false))
    #endif
    config.preferences.javaScriptCanOpenWindowsAutomatically = false
    config.userContentController.addScriptMessageHandler(
      self, contentWorld: .page, name: "tastecue")
    web = WKWebView(frame: window.contentView!.bounds, configuration: config)
    web.autoresizingMask = [.width, .height]
    web.uiDelegate = self
    web.navigationDelegate = self
    web.allowsBackForwardNavigationGestures = false
    window.contentView = web
    #if TASTECUE_INTEGRATION
      // Off-screen captures suspend requestAnimationFrame. Keep this test window
      // non-interactive and faint while testing the visible-page lifecycle.
      window.ignoresMouseEvents = true
      window.alphaValue = 0.055
      window.isExcludedFromWindowsMenu = true
      window.orderFrontRegardless()
    #endif
    web.loadFileURL(html, allowingReadAccessTo: html)
    if capture == nil {
      window.makeKeyAndOrderFront(nil)
      NSApp.activate(ignoringOtherApps: true)
    } else {
      DispatchQueue.main.asyncAfter(deadline: .now() + 15) {
        fputs("Capture timed out.\n", stderr)
        exit(2)
      }
    }
  }
  private var html: URL { resources.appendingPathComponent("Tastecue.html") }
  private func menus() {
    let top = NSMenu()
    func menu(_ name: String) -> NSMenu {
      let m = NSMenu(title: name)
      let item = NSMenuItem()
      item.submenu = m
      top.addItem(item)
      return m
    }
    let app = menu("Tastecue")
    app.addItem(
      withTitle: "About Tastecue",
      action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
    app.addItem(withTitle: "Settings…", action: #selector(settings), keyEquivalent: ",").target =
      self
    app.addItem(.separator())
    app.addItem(
      withTitle: "Hide Tastecue", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    app.addItem(
      withTitle: "Quit Tastecue", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"
    )
    let file = menu("File")
    file.addItem(withTitle: "Add Reference…", action: #selector(add), keyEquivalent: "n").target =
      self
    file.addItem(withTitle: "Try a Task", action: #selector(preview), keyEquivalent: "j").target =
      self
    file.addItem(withTitle: "Search References", action: #selector(search), keyEquivalent: "k")
      .target = self
    file.addItem(.separator())
    file.addItem(
      withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    let edit = menu("Edit")
    for (label, sel, key) in [
      ("Undo", "undo:", "z"), ("Redo", "redo:", "Z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"),
      ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a"),
    ] {
      edit.addItem(withTitle: label, action: NSSelectorFromString(sel), keyEquivalent: key)
    }
    let win = menu("Window")
    win.addItem(
      withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
    win.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
    NSApp.windowsMenu = win
    NSApp.mainMenu = top
  }
  private func action(_ name: String) {
    web.evaluateJavaScript("window.tastecueAction?.('\(name)')", completionHandler: nil)
  }
  @objc func add() { action("new") }
  @objc func search() { action("search") }
  @objc func preview() { action("try") }
  @objc func settings() { action("settings") }

  private func confirmQuit() -> Bool {
    guard unsaved, capture == nil else { return true }
    let alert = NSAlert()
    alert.messageText = "Discard this unsaved reference?"
    alert.informativeText = "Keep editing to save your changes before closing Tastecue."
    alert.addButton(withTitle: "Keep editing")
    alert.addButton(withTitle: "Discard and close")
    let discard = alert.runModal() == .alertSecondButtonReturn
    if discard { unsaved = false }
    return discard
  }
  func windowShouldClose(_ sender: NSWindow) -> Bool { confirmQuit() }
  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    confirmQuit() ? .terminateNow : .terminateCancel
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
  func windowWillClose(_ notification: Notification) {
    web.configuration.userContentController.removeScriptMessageHandler(
      forName: "tastecue", contentWorld: .page)
  }
  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    if action.targetFrame?.isMainFrame == false,
      action.sourceFrame.isMainFrame, action.request.url?.absoluteString == "about:srcdoc"
    {
      decisionHandler(.allow)
      return
    }
    guard action.targetFrame?.isMainFrame == true,
      action.request.url?.standardizedFileURL == html.standardizedFileURL,
      !loadStarted
    else {
      decisionHandler(.cancel)
      return
    }
    loadStarted = true
    decisionHandler(.allow)
  }
  func webView(
    _ webView: WKWebView, runOpenPanelWith params: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void
  ) {
    guard frame.isMainFrame, frame.request.url?.standardizedFileURL == html.standardizedFileURL,
      capture == nil
    else {
      completionHandler(nil)
      return
    }
    let chooser = NSOpenPanel()
    chooser.canChooseDirectories = false
    chooser.allowsMultipleSelection = params.allowsMultipleSelection
    chooser.canChooseFiles = true
    chooser.beginSheetModal(for: window) { result in
      completionHandler(result == .OK ? chooser.urls : nil)
    }
  }
  // A script can request the picker. Only a native user choice supplies its destination.
  private func chooseProject(
    _ raw: String, removing: Bool, reply: @escaping (Any?, String?) -> Void
  ) {
    func review(_ selected: URL) {
      do {
        let plan = try ProjectLink(
          target: selected, home: files.homeDirectoryForCurrentUser,
          skill: resources.appendingPathComponent("tastecue"),
          rule: String(
            contentsOf: resources.appendingPathComponent("ProjectRule.md"), encoding: .utf8),
          json: raw, removing: removing)
        guard plan.changesSkill || plan.changesInstructions else {
          reply("Already up to date. Open a fresh Codex chat in this folder.", nil)
          return
        }
        func commit() {
          do {
            try plan.apply()
            reply(
              removing
                ? "Removed this snapshot from the selected folder. Your library is unchanged."
                : "Ready. Open a new Codex chat in the selected folder.", nil)
          } catch {
            reply(nil, error.localizedDescription)
          }
        }
        #if TASTECUE_INTEGRATION
          commit()
        #else
          let prompt = NSAlert()
          prompt.messageText = plan.action + " this project snapshot?"
          prompt.informativeText = plan.explanation
          prompt.addButton(withTitle: plan.action)
          prompt.addButton(withTitle: "Cancel")
          prompt.beginSheetModal(for: window) { answer in
            if answer == .alertFirstButtonReturn { commit() } else { reply("", nil) }
          }
        #endif
      } catch let e as TasteError { reply(nil, e.message) } catch {
        reply(nil, "Could not verify the folder and snapshot. Check its files and permissions.")
      }
    }
    #if TASTECUE_INTEGRATION
      guard let capture else {
        reply(nil, "Test project unavailable.")
        return
      }
      let folder = capture.deletingLastPathComponent().appendingPathComponent("Example Project")
      do {
        try files.createDirectory(at: folder, withIntermediateDirectories: true)
        review(folder)
      } catch { reply(nil, "No test folder.") }
    #else
      let picker = NSOpenPanel()
      picker.title = removing ? "Remove a local Tastecue snapshot" : "Choose a local Codex project"
      picker.prompt = "Review"
      picker.canChooseDirectories = true
      picker.canChooseFiles = false
      picker.allowsMultipleSelection = false
      picker.canCreateDirectories = !removing
      picker.beginSheetModal(for: window) { response in
        guard response == .OK, let selected = picker.url else {
          reply("", nil)
          return
        }
        review(selected)
      }
    #endif
  }
  func userContentController(
    _ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
    replyHandler reply: @escaping (Any?, String?) -> Void
  ) {
    guard message.frameInfo.isMainFrame,
      message.frameInfo.request.url?.standardizedFileURL == html.standardizedFileURL,
      let payload = message.body as? [String: String], let op = payload["action"]
    else {
      reply(nil, "Unknown request.")
      return
    }
    do {
      switch op {
      case "draft":
        unsaved = payload["active"] == "yes"
        reply(true, nil)
      case "load": reply(try store.load(), nil)
      case "loadVotes": reply(try store.loadVotes(edition: .init(rawValue: payload["edition"] ?? "original") ?? .original), nil)
      case "saveVotes":
        guard allowedToEdit, let raw = payload["json"] else {
          throw TasteError("Cannot save here.")
        }
        try store.saveVotes(raw, edition: .init(rawValue: payload["edition"] ?? "original") ?? .original)
        reply(true, nil)
      case "status": reply(store.status, nil)
      case "save":
        guard allowedToEdit, let data = payload["json"] else {
          throw TasteError("Cannot save here.")
        }
        try store.save(data)
        reply(true, nil)
      case "connect", "disconnect":
        guard allowedToEdit, let agent = Agent(rawValue: payload["agent"] ?? "") else {
          throw TasteError("Invalid agent.")
        }
        if op == "connect" { try store.connect(agent) } else { try store.disconnect(agent) }
        reply(true, nil)
      case "connectProject", "removeProject":
        guard allowedToEdit, let raw = payload["json"] else {
          throw TasteError("Cannot connect here.")
        }
        chooseProject(raw, removing: op == "removeProject", reply: reply)
      case "copy":
        guard capture == nil, let text = payload["text"], text.utf8.count < 200000 else {
          throw TasteError("Cannot copy this selection.")
        }
        let pb = NSPasteboard.general
        pb.clearContents()
        guard pb.setString(text, forType: .string) else {
          throw TasteError("Cannot access the clipboard.")
        }
        reply(true, nil)
      case "download":
        guard capture == nil, let name = payload["name"],
          [
            "Library.tastecue.json", "Tastecue-skill.zip", "Tastecue-project.zip",
            "Tastecue-comparison.zip", "Tastecue-scores.json", "Tastecue-sonnets-scores.json",
            "Tastecue-sublime-scores.json",
          ].contains(name),
          let encoded = payload["base64"], encoded.utf8.count < 74 * 1024 * 1024,
          let data = Data(base64Encoded: encoded)
        else { throw TasteError("Invalid export.") }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = name
        panel.allowedContentTypes = name.hasSuffix(".zip") ? [.zip] : [.json]
        panel.beginSheetModal(for: window) { result in
          guard result == .OK, let url = panel.url else {
            reply(false, nil)
            return
          }
          do {
            try data.write(to: url, options: .atomic)
            reply(true, nil)
          } catch { reply(nil, "The file could not be saved to this location.") }
        }
      default: throw TasteError("Unknown request.")
      }
    } catch let e as TasteError { reply(nil, e.message) } catch {
      reply(nil, "The library could not be read or saved. Check folder permissions and disk space.")
    }
  }
  func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) {
    if capture != nil { ready() }
  }
  private func ready() {
    web.evaluateJavaScript(
      "document.querySelectorAll('.row').length===8 && Array.from(document.images).every(i=>i.complete && i.naturalWidth>0) && document.fonts.status==='loaded'"
    ) { value, _ in
      if value as? Bool == true {
        #if TASTECUE_INTEGRATION
          guard
            let script = try? String(
              contentsOf: self.resources.appendingPathComponent("NativeProbe.js"), encoding: .utf8)
          else { exit(2) }
          Task {
            do {
              let ok = try await self.web.callAsyncJavaScript(
                script, arguments: [:], in: nil, contentWorld: .page)
              guard ok as? Bool == true else { exit(2) }
              print(
                "✓ WKWebView bridge, save, connect Codex, project galleries, revoke, disconnect, paste, native menu, scores and water frames"
              )
              self.snapshot()
            } catch {
              print("QA failed: ", (error as NSError).userInfo)
              exit(2)
            }
          }
        #else
          DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { self.snapshot() }
        #endif
      } else {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { self.ready() }
      }
    }
  }
  private func snapshot() {
    let config = WKSnapshotConfiguration()
    config.snapshotWidth = NSNumber(
      value: Double(web.bounds.width) / Double(window.backingScaleFactor))
    web.takeSnapshot(with: config) { image, _ in
      guard let path = self.capture, let image, let raw = image.tiffRepresentation,
        let rep = NSBitmapImageRep(data: raw),
        let png = rep.representation(using: .png, properties: [:])
      else {
        fputs("Could not capture.\n", stderr)
        exit(2)
      }
      do {
        try png.write(to: path, options: .atomic)
        print("Rendered macOS preview")
        exit(0)
      } catch {
        fputs("Could not save the capture.\n", stderr)
        exit(2)
      }
    }
  }
}
