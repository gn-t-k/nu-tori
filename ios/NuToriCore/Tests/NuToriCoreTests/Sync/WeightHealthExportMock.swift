import Foundation
import NuToriCore
import Synchronization

final class WeightHealthExportMock: WeightHealthExport, @unchecked Sendable {
    let exports = Tally()

    var writes: [WeightRecord] {
        written.withLock { $0 }
    }

    static func ok() -> WeightHealthExportMock {
        WeightHealthExportMock(failure: nil, responds: true)
    }

    static func error(_ error: any Error) -> WeightHealthExportMock {
        WeightHealthExportMock(failure: error, responds: true)
    }

    static func unresponsive() -> WeightHealthExportMock {
        WeightHealthExportMock(failure: nil, responds: false)
    }

    func exportWeightRecord(_ record: WeightRecord) async throws {
        if !responds { try await Task.sleep(for: .seconds(60 * 60 * 24)) }
        defer { exports.add() }
        if let failure { throw failure }
        written.withLock { $0.append(record) }
    }

    private let failure: (any Error)?
    private let responds: Bool
    private let written = Mutex<[WeightRecord]>([])

    private init(failure: (any Error)?, responds: Bool) {
        self.failure = failure
        self.responds = responds
    }
}
