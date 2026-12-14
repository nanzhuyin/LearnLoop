import Foundation
import Vision

let files = CommandLine.arguments.dropFirst()
var results: [String: String] = [:]
for file in files {
    let url = URL(fileURLWithPath: file)
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["en-US"]
    request.usesLanguageCorrection = false
    do {
        try VNImageRequestHandler(url: url).perform([request])
        let lines = request.results?.sorted { left, right in
            if abs(left.boundingBox.midY - right.boundingBox.midY) < 0.018 {
                return left.boundingBox.minX < right.boundingBox.minX
            }
            return left.boundingBox.midY > right.boundingBox.midY
        }.compactMap { $0.topCandidates(1).first?.string } ?? []
        results[url.lastPathComponent] = lines.joined(separator: "\n")
    } catch {
        FileHandle.standardError.write(Data("\(url.lastPathComponent): \(error.localizedDescription)\n".utf8))
    }
}
let encoded = try JSONSerialization.data(withJSONObject: results, options: [.sortedKeys])
FileHandle.standardOutput.write(encoded)
