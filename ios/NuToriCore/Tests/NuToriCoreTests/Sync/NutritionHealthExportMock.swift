import Foundation
import NuToriCore

final class NutritionHealthExportMock: NutritionHealthExport, @unchecked Sendable {
    let exports = Tally()

    var exportCount: Int {
        exports.count
    }

    static func ok() -> NutritionHealthExportMock {
        NutritionHealthExportMock(failure: nil, responds: true)
    }

    static func error(_ error: any Error) -> NutritionHealthExportMock {
        NutritionHealthExportMock(failure: error, responds: true)
    }

    static func unresponsive() -> NutritionHealthExportMock {
        NutritionHealthExportMock(failure: nil, responds: false)
    }

    func exportNutrition() async throws {
        exports.add()
        if !responds { try await Task.sleep(for: .seconds(60 * 60 * 24)) }
        if let failure { throw failure }
    }

    private let failure: (any Error)?
    private let responds: Bool

    private init(failure: (any Error)?, responds: Bool) {
        self.failure = failure
        self.responds = responds
    }
}
