import Foundation
import NuToriCore
import Synchronization

final class WeightHealthExportMock: WeightHealthExport, @unchecked Sendable {
    let exports = Tally()

    var writes: [WeightRecord] {
        written.withLock { $0 }
    }

    static func ok() -> WeightHealthExportMock {
        WeightHealthExportMock(failure: nil)
    }

    static func error(_ error: any Error) -> WeightHealthExportMock {
        WeightHealthExportMock(failure: error)
    }

    func exportWeightRecord(_ record: WeightRecord) async throws {
        defer { exports.add() }
        if let failure { throw failure }
        written.withLock { $0.append(record) }
    }

    private let failure: (any Error)?
    private let written = Mutex<[WeightRecord]>([])

    private init(failure: (any Error)?) {
        self.failure = failure
    }
}
