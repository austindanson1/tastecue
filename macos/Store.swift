import CryptoKit
import Darwin
import Foundation

struct TasteError: LocalizedError {
  var message: String
  init(_ message: String) { self.message = message }
  var errorDescription: String? { message }
}

private struct Library: Decodable {
  let version: Int
  let revision: Int
  let items: [Reference]
}
private struct Reference: Decodable {
  let id, title, scopes, skip, note, url, content, image: String
  let share, favorite: Bool
}

enum Agent: String, CaseIterable {
  case codex, claude
  var directory: String { self == .codex ? ".agents" : ".claude" }
}

final class TasteStore {
  private let fs = FileManager.default
  private let home: URL
  private let base: URL
  private let skill: URL
  private let limit = 48 * 1024 * 1024
  private let perms: [FileAttributeKey: Any] = [.posixPermissions: 0o700]
  private var current: URL { base.appendingPathComponent("Current", isDirectory: true) }
  private var state: URL { current.appendingPathComponent("library.json") }
  private let marker = ".tastecue-live-v1"
  private let markerData = Data("Tastecue 1\n".utf8)
  private let files = ["SKILL.md", "scripts/match.cjs", "scripts/lookup.cjs"]
  init(home: URL, skill: URL) {
    self.home = home.standardizedFileURL
    self.base = home.appendingPathComponent(
      "Library/Application Support/Tastecue", isDirectory: true)
    self.skill = skill
  }
  private func exists(_ url: URL) -> Bool {
    var info = stat()
    return lstat(url.path, &info) == 0
  }
  private func actual(_ u: URL, _ type: FileAttributeType) -> Bool {
    (try? fs.attributesOfItem(atPath: u.path)[.type] as? FileAttributeType) == type
  }
  private func makeDirectory(_ u: URL) throws {
    if !exists(u) {
      try fs.createDirectory(at: u, withIntermediateDirectories: true, attributes: perms)
    }
    guard actual(u, .typeDirectory) else {
      throw TasteError("A path is occupied or links outside this library. Nothing was replaced.")
    }
  }
  private func writeFile(_ data: Data, to u: URL) throws {
    try data.write(to: u, options: .withoutOverwriting)
    try fs.setAttributes([.posixPermissions: 0o600], ofItemAtPath: u.path)
  }
  private func locked<T>(_ body: () throws -> T) throws -> T {
    try makeDirectory(base)
    let file = base.appendingPathComponent(".lock")
    let fd = open(file.path, O_RDWR | O_CREAT | O_CLOEXEC | O_NOFOLLOW, 0o600)
    guard fd >= 0 else { throw TasteError("Cannot open the library lock.") }
    defer { close(fd) }
    guard flock(fd, LOCK_EX | LOCK_NB) == 0 else {
      throw TasteError("The library is busy in another window. Try again.")
    }
    defer { flock(fd, LOCK_UN) }
    return try body()
  }
  private func path(_ a: Agent) -> URL {
    home.appendingPathComponent(a.directory + "/skills/tastecue", isDirectory: true)
  }
  // Only an exact 0.4 installation can be disconnected and reinstalled after upgrading.
  // Never infer ownership from the marker alone or accept files from mixed revisions.
  private let previousSkill = [
    "SKILL.md": "8e25116b3239eac8e795b82eaad7eb4ab6b976e0743d1740865eef5f7b8e7e35",
    "scripts/match.cjs": "edad303263a60e2c2850b6edd8b343bb1da5d669575a265567a1b63eb3f62398",
    "scripts/lookup.cjs": "10da8a5999a1161fd4a43c07e09a28ac9afb44164b553b95e1dc362d8406d234",
  ]
  private func owned(_ dir: URL, previous: Bool = false) -> Bool {
    guard actual(dir, .typeDirectory),
      actual(dir.appendingPathComponent("scripts"), .typeDirectory),
      actual(dir.appendingPathComponent(marker), .typeRegular),
      (try? Data(contentsOf: dir.appendingPathComponent(marker))) == markerData,
      let top = try? fs.contentsOfDirectory(atPath: dir.path),
      Set(top) == Set(["SKILL.md", "scripts", marker]),
      let scripts = try? fs.contentsOfDirectory(atPath: dir.appendingPathComponent("scripts").path),
      Set(scripts) == Set(["match.cjs", "lookup.cjs"])
    else { return false }
    for file in files {
      let installed = dir.appendingPathComponent(file)
      guard actual(installed, .typeRegular),
        let contents = try? Data(contentsOf: installed)
      else { return false }
      if previous {
        let digest = SHA256.hash(data: contents).map { String(format: "%02x", $0) }.joined()
        guard digest == previousSkill[file] else { return false }
      } else {
        guard let source = try? Data(contentsOf: skill.appendingPathComponent(file)),
          contents == source
        else { return false }
      }
    }
    return true
  }
  func status(_ a: Agent) -> String {
    let u = path(a)
    for p in [
      u.deletingLastPathComponent().deletingLastPathComponent(), u.deletingLastPathComponent(),
    ] {
      if exists(p) && !actual(p, .typeDirectory) { return "foreign" }
    }
    if !exists(u) { return "off" }
    if owned(u) { return "on" }
    return owned(u, previous: true) ? "previous" : "foreign"
  }
  var status: [String: String] {
    Dictionary(uniqueKeysWithValues: Agent.allCases.map { ($0.rawValue, status($0)) })
  }
  private var connected: Bool {
    Agent.allCases.contains { ["on", "previous"].contains(status($0)) }
  }
  func load() throws -> String {
    if !exists(base) { return "" }
    guard actual(base, .typeDirectory) else {
      throw TasteError("The Tastecue support folder is unavailable.")
    }
    if !exists(current) { return "" }
    guard actual(current, .typeDirectory), actual(state, .typeRegular),
      let str = String(data: try Data(contentsOf: state), encoding: .utf8)
    else {
      throw TasteError("Could not read the current library. Original files left in place.")
    }
    return str
  }
  private func decode(_ raw: String) throws -> (Data, Library) {
    let data = Data(raw.utf8)
    guard data.count <= limit else {
      throw TasteError("This library exceeds the 48 MB preview limit.")
    }
    let lib = try JSONDecoder().decode(Library.self, from: data)
    guard lib.version == 1, lib.revision >= 0, Set(lib.items.map { $0.id }).count == lib.items.count
    else { throw TasteError("Invalid library.") }
    for x in lib.items {
      guard !x.id.isEmpty, x.id.utf8.count <= 64,
        x.id.utf8.allSatisfy({ $0 == 45 || (48...57).contains($0) || (97...122).contains($0) })
      else {
        throw TasteError("Invalid reference ID.")
      }
    }
    return (data, lib)
  }
  private func project(_ lib: Library, into folder: URL) throws {
    try makeDirectory(folder)
    var shared = [[String: Any]]()
    for x in lib.items
    where x.share && !x.scopes.isEmpty
      && (!x.note.isEmpty || !x.image.isEmpty || !x.content.isEmpty)
    {
      var entry: [String: Any] = [
        "id": x.id, "title": x.title, "scopes": x.scopes, "skip": x.skip, "note": x.note,
        "url": x.url, "content": x.content, "share": true, "favorite": x.favorite,
      ]
      if !x.image.isEmpty {
        let header = x.image.prefix(while: { $0 != "," })
        let extensions = [
          "data:image/jpeg;base64": "jpg", "data:image/png;base64": "png",
          "data:image/webp;base64": "webp",
        ]
        guard let ext = extensions[String(header)],
          let pixels = Data(base64Encoded: String(x.image.dropFirst(header.count + 1))),
          !pixels.isEmpty
        else { throw TasteError("Invalid image.") }
        let name = x.id + "." + ext
        try writeFile(pixels, to: folder.appendingPathComponent(name))
        entry["asset"] = name
      }
      shared.append(entry)
    }
    let manifest = try JSONSerialization.data(
      withJSONObject: ["version": 1, "items": shared], options: [.sortedKeys])
    try writeFile(manifest, to: folder.appendingPathComponent("library.json"))
  }
  // Swap both the personal file and its strictly smaller agent projection in
  // one filesystem transaction. A stale window can never overwrite a revision.
  private func store(_ raw: String, checking: Bool) throws {
    let (data, lib) = try decode(raw)
    let old = try load()
    if checking {
      let before = old.isEmpty ? 0 : try decode(old).1.revision
      guard lib.revision > 0, lib.revision - 1 == before else {
        throw TasteError("Another window changed this library. Reopen before saving.")
      }
    }
    if exists(current) {
      let names = try fs.contentsOfDirectory(atPath: current.path)
      let agent = current.appendingPathComponent("Agent")
      if exists(agent) {
        guard actual(agent, .typeDirectory) else {
          throw TasteError("The shared material moved. The library is unchanged.")
        }
        let allowed = Set(
          try decode(old).1.items.filter { $0.share && !$0.image.isEmpty }.map { $0.id })
        for entry in try fs.contentsOfDirectory(at: agent, includingPropertiesForKeys: nil) {
          let knownImage =
            ["jpg", "png", "webp"].contains(entry.pathExtension)
            && allowed.contains(entry.deletingPathExtension().lastPathComponent)
          guard actual(entry, .typeRegular), entry.lastPathComponent == "library.json" || knownImage
          else {
            throw TasteError(
              "The shared folder contains an extra file. Move it out before saving changes.")
          }
        }
      }
      guard Set(names).isSubset(of: ["library.json", "Agent"]) else {
        throw TasteError("Unexpected files in the library. Nothing was replaced.")
      }
    }
    let pending = base.appendingPathComponent(".new-" + UUID().uuidString, isDirectory: true)
    try fs.createDirectory(at: pending, withIntermediateDirectories: false, attributes: perms)
    defer { try? fs.removeItem(at: pending) }
    try writeFile(data, to: pending.appendingPathComponent("library.json"))
    if connected {
      try project(lib, into: pending.appendingPathComponent("Agent", isDirectory: true))
    }
    let mode = exists(current) ? RENAME_SWAP : RENAME_EXCL
    guard renamex_np(pending.path, current.path, UInt32(mode)) == 0 else {
      throw TasteError("Could not save this library. The previous version is intact.")
    }
  }

  enum VoteEdition: String {
    case original, sonnets, sailboats
    var filename: String {
      switch self {
      case .original: return "FirstDrafts-v1.json"
      case .sonnets: return "Sonnets-v1.json"
      case .sailboats: return "Sailboats-v1.json"
      }
    }
  }
  private struct ReviewRevision: Decodable { let revision: Int, dataset: String }
  func loadVotes(edition: VoteEdition = .original) throws -> String {
    let votes = base.appendingPathComponent(edition.filename)
    if !exists(base) { return "" }
    guard actual(base, .typeDirectory) else { throw TasteError("Cannot read scores here.") }
    if !exists(votes) { return "" }
    guard actual(votes, .typeRegular), let raw = try? String(contentsOf: votes, encoding: .utf8)
    else { throw TasteError("Could not read the saved scores.") }
    return raw
  }
  func saveVotes(_ raw: String, edition: VoteEdition = .original) throws {
    let votes = base.appendingPathComponent(edition.filename)
    try locked {
      let data = Data(raw.utf8)
      guard data.count <= 160000,
        let next = try? JSONDecoder().decode(ReviewRevision.self, from: data)
      else { throw TasteError("Invalid review data.") }
      let current = try loadVotes(edition: edition)
      let previous =
        current.isEmpty
        ? nil : try JSONDecoder().decode(ReviewRevision.self, from: Data(current.utf8))
      guard next.revision > 0, next.revision - 1 == (previous?.revision ?? 0),
        previous == nil || next.dataset == previous?.dataset
      else { throw TasteError("This review changed. Download your scores and reopen the app.") }
      try data.write(to: votes, options: .atomic)
      try fs.setAttributes([.posixPermissions: 0o600], ofItemAtPath: votes.path)
    }
  }
  func save(_ raw: String) throws { try locked { try store(raw, checking: true) } }
  func connect(_ agent: Agent) throws {
    try locked {
      let raw = try load()
      guard !raw.isEmpty, try decode(raw).1.items.contains(where: { $0.share }) else {
        throw TasteError("Enable a personal reference first.")
      }
      let destination = path(agent)
      let parent = destination.deletingLastPathComponent()
      guard status(agent) == "off" else {
        throw TasteError("An existing skill or linked path is in the way. Nothing was replaced.")
      }
      try makeDirectory(parent.deletingLastPathComponent())
      try makeDirectory(parent)
      let pending = parent.appendingPathComponent(
        ".tastecue-" + UUID().uuidString, isDirectory: true)
      try fs.createDirectory(at: pending, withIntermediateDirectories: false, attributes: perms)
      defer { try? fs.removeItem(at: pending) }
      try makeDirectory(pending.appendingPathComponent("scripts"))
      for name in files {
        try writeFile(
          Data(contentsOf: skill.appendingPathComponent(name)),
          to: pending.appendingPathComponent(name))
      }
      try writeFile(markerData, to: pending.appendingPathComponent(marker))
      guard owned(pending), renamex_np(pending.path, destination.path, UInt32(RENAME_EXCL)) == 0
      else {
        throw TasteError(
          "The skill directory could not be created. No existing skill was replaced.")
      }
      do { try store(raw, checking: false) } catch {
        if owned(destination) { try? fs.removeItem(at: destination) }
        throw error
      }
    }
  }
  func disconnect(_ agent: Agent) throws {
    try locked {
      let dir = path(agent)
      let prior = status(agent)
      guard prior == "on" || prior == "previous" else {
        throw TasteError("Only an unchanged skill installed by Tastecue can be removed here.")
      }
      let old = dir.deletingLastPathComponent().appendingPathComponent(
        ".remove-" + UUID().uuidString, isDirectory: true)
      guard renamex_np(dir.path, old.path, UInt32(RENAME_EXCL)) == 0 else {
        throw TasteError("Could not disconnect.")
      }
      do {
        guard owned(old, previous: prior == "previous") else {
          throw TasteError("This copy changed and was preserved.")
        }
        let raw = try load()
        if !raw.isEmpty { try store(raw, checking: false) }
        try fs.removeItem(at: old)
      } catch {
        if exists(old) { _ = renamex_np(old.path, dir.path, UInt32(RENAME_EXCL)) }
        throw error
      }
    }
  }
}
