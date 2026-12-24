// Optional secondary diagnostic for the bundled photo studies. Never used
// to select candidates or calculate a reviewer's score.
import Foundation
import Vision

struct Input: Decodable {
  let id: String
  let boards: [Board]
  struct Board: Decodable {
    let id, name, type: String
    let refs, drafts: [File]
  }
  struct File: Decodable {
    let file, setup: String?
  }
}
struct Measurement: Encodable {
  let board, gallery, setup: String
  let meanDistance: Double
  let referenceDistances: [Double]
  let closerThanBrief: Bool?
  let nearestGallery: String
  let distanceToEachGallery: [String: Double]
}
struct Study: Encodable {
  let dataset, platform: String
  let visionRevision: Int
  let fit: String
  let measurements: [Measurement]
}
enum Issue: Error {
  case invalidFile, invalidObservation, missingBrief
}

@main
struct Tool {
  static func fingerprint(_ file: Input.File, directory: URL) throws -> VNFeaturePrintObservation {
    guard let name = file.file,
      name.range(of: "^[a-z0-9-]+[.]jpg$", options: .regularExpression) != nil
    else { throw Issue.invalidFile }
    let input = directory.appendingPathComponent(name)
    let attrs = try FileManager.default.attributesOfItem(atPath: input.path)
    guard attrs[.type] as? FileAttributeType == .typeRegular else { throw Issue.invalidFile }
    let request = VNGenerateImageFeaturePrintRequest()
    request.revision = VNGenerateImageFeaturePrintRequestRevision2
    request.imageCropAndScaleOption = .scaleFit
    try VNImageRequestHandler(url: input, options: [:]).perform([request])
    guard let result = request.results?.first else { throw Issue.invalidObservation }
    return result
  }
  static func gap(_ a: VNFeaturePrintObservation, _ b: VNFeaturePrintObservation) throws -> Double {
    var value = Float(0)
    try a.computeDistance(&value, to: b)
    guard value.isFinite && value >= 0 else { throw Issue.invalidObservation }
    return Double(value)
  }
  static func main() throws {
    let dir = URL(fileURLWithPath: CommandLine.arguments.dropFirst().first ?? "evals/first")
    let input = try JSONDecoder().decode(
      Input.self, from: Data(contentsOf: dir.appendingPathComponent("index.json")))
    let photos = input.boards.filter { $0.type == "photo" }
    var refs: [String: [VNFeaturePrintObservation]] = [:]
    for b in photos {
      guard !b.refs.isEmpty else { throw Issue.invalidFile }
      refs[b.id] = try b.refs.map { try fingerprint($0, directory: dir) }
    }
    var rows: [Measurement] = []
    for b in photos {
      let drafts = try b.drafts.map { draft -> (String, [String: [Double]], [String: Double]) in
        guard let mode = draft.setup else { throw Issue.invalidFile }
        let image = try fingerprint(draft, directory: dir)
        let matrix = try refs.mapValues { gallery in try gallery.map { try gap(image, $0) } }
        let means = matrix.mapValues { $0.reduce(0, +) / Double($0.count) }
        return (mode, matrix, means)
      }
      guard let plain = drafts.first(where: { $0.0 == "plain" })?.2[b.id]
      else { throw Issue.missingBrief }
      for (mode, matrix, means) in drafts {
        guard let target = means[b.id], let distances = matrix[b.id],
          let closest = means.keys.sorted().min(by: { means[$0]! < means[$1]! })
        else { throw Issue.invalidObservation }
        rows.append(
          Measurement(
            board: b.id, gallery: b.name, setup: mode, meanDistance: target,
            referenceDistances: distances, closerThanBrief: mode == "plain" ? nil : target < plain,
            nearestGallery: closest, distanceToEachGallery: means))
      }
    }
    let report = Study(
      dataset: input.id, platform: ProcessInfo.processInfo.operatingSystemVersionString,
      visionRevision: 2, fit: "scaleFit", measurements: rows)
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
    FileHandle.standardOutput.write(try encoder.encode(report))
    print("")
  }
}
