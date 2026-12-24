import CryptoKit
import Darwin
import Foundation

// A snapshot is scoped to one explicit folder choice. No reference paths,
// executable code, folder paths or project instructions come from imported text.
struct ProjectLink {
  private struct Entry: Decodable {
    let id: String
    let asset: String?
    let share: Bool
  }
  private struct Library: Decodable {
    let version: Int
    let items: [Entry]
  }
  private struct Asset: Decodable { let name, base64: String }
  private struct Export: Decodable {
    let id, manifest: String
    let assets: [Asset]
  }
  private struct Marker: Codable, Equatable {
    let version: Int
    let project: String
    let entries: [String: String]
  }
  private static let files = ["SKILL.md", "scripts/match.cjs", "scripts/lookup.cjs"]
  private static let manifest = "references/library.json"
  private static let ignore = ".gitignore"
  private static let stamp = ".tastecue-project-v1.json"
  private static let fs = FileManager.default
  private static let cap = 50 * 1024 * 1024
  private static let collision = TasteError(
    "A file or skill here is unmanaged, linked or changed. Preserve it and choose another project.")
  private static let invalid = TasteError(
    "This kit is incomplete. Try exporting the project again.")
  private static func digest(_ bytes: Data) -> String {
    SHA256.hash(data: bytes).map { String(format: "%02x", $0) }.joined()
  }
  private static func valid(_ id: String) -> Bool {
    !id.isEmpty && id.utf8.count <= 64
      && id.utf8.allSatisfy { $0 == 45 || (48...57).contains($0) || (97...122).contains($0) }
  }
  private static func info(_ file: URL) throws -> stat? {
    var s = stat()
    if lstat(file.path, &s) == 0 { return s }
    if errno == ENOENT { return nil }
    throw TasteError("Cannot read this folder. Check its permissions.")
  }
  private static func directory(_ dir: URL, optional: Bool = false) throws {
    guard let s = try info(dir) else {
      if optional { return }
      throw collision
    }
    guard s.st_mode & S_IFMT == S_IFDIR else { throw collision }
  }
  private static func read(_ u: URL, limit: Int = cap) throws -> Data {
    guard let s = try info(u), s.st_mode & S_IFMT == S_IFREG, s.st_nlink == 1, s.st_size <= limit
    else { throw collision }
    return try Data(contentsOf: u)
  }
  private static func expected(_ bytes: Data) throws -> (Set<String>, Int) {
    let library = try JSONDecoder().decode(Library.self, from: bytes)
    var ids = Set<String>()
    var assets = Set<String>()
    guard library.version == 1, !library.items.isEmpty else { throw invalid }
    for entry in library.items {
      guard entry.share, valid(entry.id), ids.insert(entry.id).inserted else { throw invalid }
      if let asset = entry.asset {
        guard ["jpg", "webp", "png"].contains(where: { asset == entry.id + "." + $0 }) else {
          throw invalid
        }
        assets.insert(asset)
      }
    }
    return (assets, library.items.count)
  }
  private static func inspect(_ dir: URL, project: String) throws -> Marker? {
    guard try info(dir) != nil else { return nil }
    try directory(dir)
    let m = try JSONDecoder().decode(
      Marker.self, from: read(dir.appendingPathComponent(stamp), limit: 4 * 1024 * 1024))
    guard m.version == 1, m.project == project else {
      throw TasteError("This folder already has a different project gallery. Nothing was replaced.")
    }
    for folder in ["scripts", "references"] { try directory(dir.appendingPathComponent(folder)) }
    let (assets, _) = try expected(read(dir.appendingPathComponent(manifest)))
    // Snapshots made before the first public release have no nested Git rule.
    let extras = m.entries[ignore] == nil ? [String]() : [ignore]
    let allowed = Set(files + [manifest] + extras + assets.map { "references/" + $0 })
    guard Set(m.entries.keys) == allowed else { throw collision }
    for (key, children) in [
      ("", Set([stamp, "SKILL.md", "scripts", "references"] + extras)),
      ("scripts", Set(["match.cjs", "lookup.cjs"])), ("references", assets.union(["library.json"])),
    ] {
      let folder = key.isEmpty ? dir : dir.appendingPathComponent(key)
      guard Set(try fs.contentsOfDirectory(atPath: folder.path)) == children else {
        throw collision
      }
    }
    var budget = cap
    for (file, sum) in m.entries {
      let bytes = try read(dir.appendingPathComponent(file), limit: budget)
      budget -= bytes.count
      guard digest(bytes) == sum else { throw collision }
    }
    return m
  }

  let target: URL
  let rule: String
  let count: Int
  let removing: Bool
  private let project: String
  private let previous: Marker?
  private let next: Marker?
  private let filesToWrite: [String: Data]
  private let prior: Data?
  private let updated: Data?
  private let device: dev_t
  private let inode: ino_t
  private var dest: URL { target.appendingPathComponent(".agents/skills/tastecue") }
  private var instructions: URL { target.appendingPathComponent("AGENTS.md") }
  var changesSkill: Bool { previous != next }
  var changesInstructions: Bool { updated != prior }
  var action: String { removing ? "Remove" : previous == nil ? "Connect" : "Update" }
  var explanation: String {
    let text =
      changesInstructions
      ? (removing
        ? "Remove the marked Tastecue block from AGENTS.md."
        : "Append this rule to AGENTS.md.\n\n" + rule) : "Keep AGENTS.md as it is."
    return target.path + "\n\n"
      + (removing
        ? "Remove only this project’s verified .agents/skills/tastecue folder."
        : "\(action) \(count) checked \(count == 1 ? "reference" : "references") in .agents/skills/tastecue. A local .gitignore excludes new snapshot files from ordinary Git adds. Review tracked files and AGENTS.md before sharing.")
      + "\n\n" + text
  }

  init(target: URL, home: URL, skill: URL, rule: String, json: String, removing: Bool) throws {
    try Self.directory(target)
    let root = target.resolvingSymlinksInPath().standardizedFileURL
    guard root.path != "/", root.path != home.resolvingSymlinksInPath().standardizedFileURL.path,
      let s = try Self.info(root)
    else { throw TasteError("Choose a project folder separate from your home directory.") }
    self.device = s.st_dev
    self.inode = s.st_ino
    self.target = root
    self.rule = rule.trimmingCharacters(in: .whitespacesAndNewlines)
    self.removing = removing
    guard self.rule.hasPrefix("# Design and writing\n\nBefore designing"),
      self.rule.hasSuffix("Skip this for unrelated tasks."), self.rule.utf8.count < 600,
      json.utf8.count < 64 * 1024 * 1024
    else { throw Self.invalid }
    try Self.checkPaths(root)
    let kit = try JSONDecoder().decode(Export.self, from: Data(json.utf8))
    guard Self.valid(kit.id) else { throw Self.invalid }
    project = kit.id
    let current = try Self.inspect(
      root.appendingPathComponent(".agents/skills/tastecue"), project: kit.id)
    previous = current
    var data = [String: Data]()
    if removing {
      guard current != nil else {
        throw TasteError("This project has no Tastecue snapshot to remove.")
      }
      next = nil
      count = 0
    } else {
      let bytes = Data(kit.manifest.utf8)
      let (names, total) = try Self.expected(bytes)
      count = total
      guard names == Set(kit.assets.map { $0.name }), names.count == kit.assets.count else {
        throw Self.invalid
      }
      data[Self.ignore] = Data("*\n".utf8)
      data[Self.manifest] = bytes
      for file in Self.files {
        data[file] = try Data(contentsOf: skill.appendingPathComponent(file))
      }
      for asset in kit.assets {
        guard let pixels = Data(base64Encoded: asset.base64), !pixels.isEmpty else {
          throw Self.invalid
        }
        data["references/" + asset.name] = pixels
      }
      guard data.values.reduce(0, { $0 + $1.count }) <= Self.cap else { throw Self.invalid }
      let marker = Marker(version: 1, project: kit.id, entries: data.mapValues(Self.digest))
      next = marker
      let encoder = JSONEncoder()
      encoder.outputFormatting = [.sortedKeys, .prettyPrinted, .withoutEscapingSlashes]
      data[Self.stamp] = try encoder.encode(marker)
    }
    filesToWrite = data
    let path = root.appendingPathComponent("AGENTS.md")
    let existing = try Self.info(path) == nil ? nil : try Self.read(path, limit: 1024 * 1024)
    prior = existing
    guard let old = String(data: existing ?? Data(), encoding: .utf8), !old.contains("\0"),
      Data(old.utf8) == (existing ?? Data())
    else { throw TasteError("Expected UTF-8 project instructions.") }
    let block =
      "<!-- Tastecue project rule -->\n" + self.rule + "\n<!-- End Tastecue project rule -->\n"
    let phrase = String(self.rule.split(separator: "\n").last ?? "")
    if removing {
      // Never edit a user's own rule or a block that has changed.
      if let range = old.range(of: block), old.components(separatedBy: block).count == 2 {
        let before = old[..<range.lowerBound]
        let after = old[range.upperBound...]
        let keep = before.hasSuffix("\n\n") ? before.dropLast(2) : before
        updated = Data((String(keep) + String(after)).utf8)
      } else {
        updated = existing
      }
    } else if old.contains(phrase) {
      updated = existing
    } else {
      guard !old.localizedCaseInsensitiveContains("tastecue") else {
        throw TasteError("A different Tastecue rule already exists. Review AGENTS.md first.")
      }
      updated = Data((old + (old.isEmpty ? "" : "\n\n") + block).utf8)
    }
  }

  private static func checkPaths(_ root: URL) throws {
    for name in [".agents", ".agents/skills"] {
      try directory(root.appendingPathComponent(name), optional: true)
    }
    guard try info(root.appendingPathComponent("AGENTS.override.md")) == nil else {
      throw TasteError(
        "AGENTS.override.md exists. Review this project’s instructions before connecting.")
    }
  }
  private func recheck() throws {
    let changed = TasteError("This project changed since the preview. Choose the folder again.")
    guard let s = try Self.info(target), s.st_dev == device, s.st_ino == inode else {
      throw changed
    }
    try Self.checkPaths(target)
    guard try Self.inspect(dest, project: project) == previous else { throw changed }
    let now =
      try Self.info(instructions) == nil ? nil : try Self.read(instructions, limit: 1024 * 1024)
    guard now == prior else { throw changed }
  }

  // Preserve the permissions, ACL and identity of the project's existing instructions.
  private func applyRule() throws {
    guard changesInstructions, let updated else { return }
    let fd = open(
      instructions.path, O_RDWR | O_CLOEXEC | O_NOFOLLOW | (prior == nil ? O_CREAT | O_EXCL : 0),
      0o600)
    guard fd >= 0 else { throw Self.collision }
    let handle = FileHandle(fileDescriptor: fd, closeOnDealloc: true)
    defer { try? handle.close() }
    var s = stat()
    guard flock(fd, LOCK_EX | LOCK_NB) == 0, fstat(fd, &s) == 0, s.st_mode & S_IFMT == S_IFREG,
      s.st_nlink == 1, s.st_size == (prior?.count ?? 0),
      (try handle.readToEnd() ?? Data()) == (prior ?? Data())
    else { throw Self.collision }
    do {
      if removing {
        try handle.seek(toOffset: 0)
        try handle.write(contentsOf: updated)
        try handle.truncate(atOffset: UInt64(updated.count))
      } else {
        try handle.write(contentsOf: updated.dropFirst(prior?.count ?? 0))
      }
      try handle.synchronize()
      guard try Self.read(instructions, limit: 1024 * 1024 + 700) == updated else {
        throw Self.collision
      }
    } catch {
      // Recover only a partial write on this same descriptor. Never truncate another writer's additions.
      try handle.seek(toOffset: 0)
      let after = try handle.readToEnd() ?? Data()
      if updated.starts(with: after)
        || (removing && after == updated + (prior ?? Data()).dropFirst(updated.count))
      {
        try handle.seek(toOffset: 0)
        try handle.write(contentsOf: prior ?? Data())
        try handle.truncate(atOffset: UInt64(prior?.count ?? 0))
      }
      throw error
    }
  }
  func apply() throws {
    try recheck()
    guard changesSkill else {
      try applyRule()
      return
    }
    let fm = Self.fs
    let permissions: [FileAttributeKey: Any] = [.posixPermissions: 0o700]
    func create(_ dir: URL) throws {
      try fm.createDirectory(at: dir, withIntermediateDirectories: false, attributes: permissions)
    }
    for name in [".agents", ".agents/skills"] {
      let dir = target.appendingPathComponent(name)
      if try Self.info(dir) == nil { try create(dir) }
      try Self.directory(dir)
    }
    let stage = dest.deletingLastPathComponent().appendingPathComponent(
      ".tastecue-" + UUID().uuidString)
    let swap = previous != nil && next != nil
    func move(_ a: URL, _ b: URL) throws {
      guard renamex_np(a.path, b.path, UInt32(swap ? RENAME_SWAP : RENAME_EXCL)) == 0 else {
        throw TasteError("Could not switch the gallery in this folder. Check folder permissions.")
      }
    }
    var clearStage = false
    defer { if clearStage { try? fm.removeItem(at: stage) } }
    if !removing {
      try create(stage)
      clearStage = true
      for dir in ["scripts", "references"] { try create(stage.appendingPathComponent(dir)) }
      for (file, bytes) in filesToWrite {
        let path = stage.appendingPathComponent(file)
        try bytes.write(to: path, options: .withoutOverwriting)
        try fm.setAttributes([.posixPermissions: 0o600], ofItemAtPath: path.path)
      }
      guard try Self.inspect(stage, project: project) == next else { throw Self.invalid }
    }
    try recheck()
    if removing { try move(dest, stage) } else { try move(stage, dest) }
    clearStage = false
    do {
      guard try Self.inspect(dest, project: project) == next,
        try Self.inspect(stage, project: project) == previous
      else { throw Self.collision }
      try applyRule()
    } catch {
      guard try Self.inspect(dest, project: project) == next,
        try Self.inspect(stage, project: project) == previous
      else {
        throw TasteError(
          "Changes during installation. Review " + stage.path + " and AGENTS.md before continuing.")
      }
      if removing { try move(stage, dest) } else { try move(dest, stage) }
      clearStage = !removing
      throw error
    }
    if previous != nil {
      guard try Self.inspect(stage, project: project) == previous else { throw Self.collision }
      do { try fm.removeItem(at: stage) } catch {
        throw TasteError("The new selection is in place. Check the old snapshot at " + stage.path)
      }
    }
  }
}
