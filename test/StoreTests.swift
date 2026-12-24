import Foundation

@main
struct Tests {
  static func main() throws {
    let fs = FileManager.default
    let home = fs.temporaryDirectory.appendingPathComponent("fixture-" + UUID().uuidString)
    try fs.createDirectory(at: home, withIntermediateDirectories: false)
    defer { try? fs.removeItem(at: home) }
    let repo = URL(fileURLWithPath: fs.currentDirectoryPath)
    let library = TasteStore(home: home, skill: repo.appendingPathComponent("skills/tastecue"))
    let png = try Data(contentsOf: repo.appendingPathComponent("art/player.jpg"))
      .base64EncodedString()
    func fixture(_ revision: Int, _ share: Bool = true, _ id: String = "floating", copies: Int = 1) throws -> String
    {
      let a: [String: Any] = [
        "id": id, "title": "Floating", "note": "One sheet of glass",
        "scopes": "Music players, Audio controls", "skip": "Car displays",
        "image": "data:image/jpeg;base64," + png, "content": "", "url": "", "favorite": true,
        "share": share,
      ]
      let b: [String: Any] = [
        "id": "private", "title": "DO NOT SHARE", "note": "Private content",
        "scopes": "Music player", "skip": "", "image": "data:image/jpeg;base64," + png,
        "content": "", "url": "https://example.org/private", "favorite": false, "share": false,
      ]
      var entries = [a, b]
      for index in 1..<copies {
        var entry = a
        entry["id"] = "floating-\(index)"
        entries.append(entry)
      }
      return String(
        decoding: try JSONSerialization.data(withJSONObject: [
          "version": 1, "revision": revision, "items": entries, "collections": [],
        ]), as: UTF8.self)
    }
    func reject(_ op: () throws -> Void) {
      do {
        try op()
        fatalError("Expected a safe rejection.")
      } catch {}
    }
    func check(_ condition: @autoclosure () throws -> Bool, _ message: String) throws {
      guard try condition() else { throw TasteError(message) }
    }
    func lookup(_ agent: Agent, _ words: String, _ expected: Int) throws {
      let run = Process()
      let input = Pipe()
      let output = Pipe()
      run.standardInput = input
      run.standardOutput = output
      run.executableURL = URL(fileURLWithPath: CommandLine.arguments[1])
      run.arguments = [
        home.appendingPathComponent(agent.directory + "/skills/tastecue/scripts/lookup.cjs").path
      ]
      var env = ProcessInfo.processInfo.environment
      env["HOME"] = home.path
      run.environment = env
      try run.run()
      input.fileHandleForWriting.write(Data(words.utf8))
      try input.fileHandleForWriting.close()
      let data = output.fileHandleForReading.readDataToEndOfFile()
      run.waitUntilExit()
      let str = String(decoding: data, as: UTF8.self)
      struct Response: Decodable {
        struct Match: Decodable { let image: String }
        let matches: [Match]
        let total: Int?
        let next: Int?
      }
      let result = try JSONDecoder().decode(Response.self, from: data)
      try check(run.terminationStatus == 0, "Lookup failed.")
      let previous = library.status(agent) == "previous"
      try check(result.matches.count == expected && (previous || result.total == expected) && result.next == nil,
        "Wrong result count or partial default lookup.")
      try check(Set(result.matches.map(\.image)).count == expected, "Repeated reference.")
      try check(!str.contains("private") && !str.contains("DO NOT SHARE"), "Private leak.")
      for match in result.matches {
        let image = match.image
        try check(
          try Data(contentsOf: URL(fileURLWithPath: image)).base64EncodedString() == png,
          "Image changed.")
      }
      print("✓ " + agent.rawValue + " · " + words + " → " + String(expected))
    }
    let dir = home.appendingPathComponent("Library/Application Support/Tastecue/Current/Agent")
    try check(try library.load() == "", "Initial load")
    reject { try library.connect(.codex) }
    let first = try fixture(1)
    try library.save(first)
    try check(try library.load() == first, "Round trip")
    try check(!fs.fileExists(atPath: dir.path), "Unexpected sharing on startup.")
    reject { try library.save(first) }
    reject { try library.save(fixture(2, true, "../escape")) }
    try library.connect(.codex)
    try library.connect(.claude)
    reject { try library.connect(.claude) }
    try check(
      try Set(fs.contentsOfDirectory(atPath: dir.path)) == Set(["floating.jpg", "library.json"]),
      "Unexpected projected files.")
    let manifest = try String(
      contentsOf: dir.appendingPathComponent("library.json"), encoding: .utf8)
    try check(
      !manifest.contains("private") && !manifest.contains("DO NOT SHARE"),
      "Private data in projection.")
    for a in Agent.allCases {
      try check(library.status(a) == "on", "Live install")
      try lookup(a, "Design a music player", 1)
      try lookup(a, "Music player for car displays", 0)
      try lookup(a, "Fix a database migration", 0)
    }
    try library.save(fixture(2, false))
    try check(
      !fs.fileExists(atPath: dir.appendingPathComponent("floating.jpg").path),
      "Removed image left in Agent.")
    for a in Agent.allCases { try lookup(a, "Design a music player", 0) }
    let legacyInstall = home.appendingPathComponent(".agents/skills/tastecue")
    let snapshot = repo.appendingPathComponent("evals/versions/0.4")
    func restoreLegacy(_ file: String) throws {
      let from = snapshot.appendingPathComponent(file == "SKILL.md" ? "skill.md" : (file as NSString).lastPathComponent)
      try Data(contentsOf: from).write(to: legacyInstall.appendingPathComponent(file))
    }
    try restoreLegacy("SKILL.md")
    try check(library.status(.codex) == "foreign", "Accepted mixed skill versions")
    reject { try library.disconnect(.codex) }
    try restoreLegacy("scripts/match.cjs")
    try restoreLegacy("scripts/lookup.cjs")
    try check(library.status(.codex) == "previous", "Unrecognized 0.4 installation")
    try library.disconnect(.claude)
    try library.save(fixture(3, copies: 7))
    try lookup(.codex, "Design a music player", 3)
    try library.disconnect(.codex)
    try check(library.status(.codex) == "off", "Old installation remained")
    try library.connect(.codex)
    try library.connect(.claude)
    try lookup(.codex, "Design a music player", 7)
    try lookup(.codex, "Design a music player for car displays", 0)
    try library.save(fixture(4))
    try library.disconnect(.codex)
    try lookup(.claude, "Audio controls", 1)
    try library.disconnect(.claude)
    try check(!fs.fileExists(atPath: dir.path), "No connected clients should remove projection.")
    let foreign = home.appendingPathComponent(".agents/skills/tastecue")
    try fs.createDirectory(at: foreign, withIntermediateDirectories: false)
    let note = foreign.appendingPathComponent("SKILL.md")
    try Data("unrelated".utf8).write(to: note)
    reject { try library.connect(.codex) }
    reject { try library.disconnect(.codex) }
    try check(
      try String(contentsOf: note, encoding: .utf8) == "unrelated",
      "Overwrote another user’s skill.")
    try library.connect(.claude)
    let sentinel = home.appendingPathComponent(".claude/skills/tastecue/sentinel")
    try Data("keep".utf8).write(to: sentinel)
    reject { try library.disconnect(.claude) }
    try check(fs.fileExists(atPath: sentinel.path), "Deleted unexpected content.")
    try fs.removeItem(at: sentinel)
    try library.disconnect(.claude)
    let rule = try String(
      contentsOf: repo.appendingPathComponent("evals/first/rule.md"), encoding: .utf8)
    let project = home.appendingPathComponent("A Project")
    let agents = project.appendingPathComponent("AGENTS.md")
    let root = project.appendingPathComponent(".agents/skills/tastecue")
    let skill = root.appendingPathComponent("SKILL.md")
    let example = root.appendingPathComponent("references/sample.jpg")
    try fs.createDirectory(at: project, withIntermediateDirectories: false)
    func preview(
      _ dest: URL, _ photo: Bool = true, remove: Bool = false, id: String = "example-kit",
      asset: String = "sample.jpg"
    ) throws -> ProjectLink {
      var entry: [String: Any] = [
        "id": "sample", "title": "An example", "share": true, "favorite": false,
        "note": "Keep the edge.", "scopes": "Portrait", "skip": "", "url": "", "content": "",
      ]
      if photo { entry["asset"] = asset }
      // The app serializes identical snapshots with a stable key order. Foundation dictionaries
      // are unordered and can otherwise produce different bytes for the same test input.
      let manifest = try JSONSerialization.data(
        withJSONObject: ["version": 1, "items": [entry]], options: [.sortedKeys])
      let payload = try JSONSerialization.data(withJSONObject: [
        "id": id, "manifest": String(decoding: manifest, as: UTF8.self),
        "assets": photo ? [["name": asset, "base64": png]] : [],
      ])
      return try ProjectLink(
        target: dest, home: home, skill: repo.appendingPathComponent("skills/tastecue"), rule: rule,
        json: String(decoding: payload, as: UTF8.self), removing: remove)
    }
    reject { _ = try preview(home) }
    reject { _ = try preview(project, asset: "../not-allowed") }
    let legacy = Data("# Existing\nA note with accents. Café.\n".utf8)
    try legacy.write(to: agents)
    let plan = try preview(project)
    try check(!fs.fileExists(atPath: skill.path), "Preview wrote files.")
    let changed = Data("# Newer\n".utf8)
    try changed.write(to: agents)
    reject { try plan.apply() }
    try check(try Data(contentsOf: agents) == changed, "Stale preview wrote the rule.")
    try legacy.write(to: agents)
    try preview(project).apply()
    let ignore = root.appendingPathComponent(".gitignore")
    try check(try Data(contentsOf: ignore) == Data("*\n".utf8), "Missing scoped Git privacy rule")
    try changed.write(to: ignore)
    reject { try preview(project, false).apply() }
    try Data("*\n".utf8).write(to: ignore)
    let installed = try Data(contentsOf: agents)
    try check(installed.starts(with: legacy), "Changed original rule.")
    try check(try Data(contentsOf: example) == Data(base64Encoded: png), "Missing image")
    let repeated = try preview(project)
    try check(!repeated.changesSkill && !repeated.changesInstructions, "Duplicate installation.")
    reject { _ = try preview(project, id: "other") }
    let added = root.appendingPathComponent(".extra")
    try changed.write(to: added)
    reject { try preview(project, false).apply() }
    try fs.removeItem(at: added)
    let replace = try preview(project, false)
    let original = try Data(contentsOf: skill)
    try changed.write(to: skill)
    reject { try replace.apply() }
    reject { try preview(project, remove: true).apply() }
    try check(try Data(contentsOf: skill) == changed, "Local skill edits were lost.")
    try original.write(to: skill)
    try preview(project, false).apply()
    try check(!fs.fileExists(atPath: example.path), "Old image not removed.")
    try check(try Data(contentsOf: agents) == installed, "Duplicated the rule.")
    try preview(project, remove: true).apply()
    try check(try Data(contentsOf: agents) == legacy, "Lost prior project instructions.")
    try check(!fs.fileExists(atPath: root.path), "Did not remove the project skill.")
    try fs.removeItem(at: agents)
    try fs.createSymbolicLink(at: agents, withDestinationURL: note)
    reject { _ = try preview(project) }
    try fs.removeItem(at: agents)
    try fs.createSymbolicLink(at: root, withDestinationURL: foreign)
    reject { _ = try preview(project) }
    try fs.removeItem(at: root)
    try changed.write(to: project.appendingPathComponent("AGENTS.override.md"))
    reject { _ = try preview(project) }
    let votes = #"{"revision":1,"dataset":"first-example"}"#
    try library.saveVotes(votes)
    reject { try library.saveVotes(votes) }
    reject { try library.saveVotes(#"{"revision":2,"dataset":"first-other"}"#) }
    try check(try library.loadVotes() == votes, "Saved scores changed.")
    try check(try library.loadVotes(edition: .sonnets) == "", "Crossed study scores.")
    let sonnets = #"{"revision":1,"dataset":"first-sonnets"}"#
    try library.saveVotes(sonnets, edition: .sonnets)
    reject { try library.saveVotes(sonnets, edition: .sonnets) }
    try check(try library.loadVotes(edition: .sonnets) == sonnets, "Lost sonnet scores.")
    try check(try library.loadVotes() == votes, "Original scores changed after a reading.")
    let boats = #"{"revision":1,"dataset":"boats-test"}"#
    try library.saveVotes(boats, edition: .sailboats)
    try check(try library.loadVotes(edition: .sailboats) == boats, "Lost quick comparison.")
    try check(try library.loadVotes(edition: .sonnets) == sonnets, "Lost reading scores.")
    print(
      "✓ Project preview, stale changes, scoped install, update, removal, symlinks, local changes and score persistence"
    )
    print(
      "✓ Atomic save, stale revision, private material, disconnect, unsafe ID and existing skill safeguards"
    )
  }
}
