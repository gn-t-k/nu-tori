#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: WeightEntrySheet.Sample.allCases) { sample in
        // シートに載せると、出てくる途中の動きを描いてしまう
        WeightEntrySheet(
            records: sample.records,
            today: .sampleToday,
            now: DeviceClock.live.now,
            timeZone: DeviceClock.live.timeZone,
            capture: { _ in },
            onRecord: { _ in }
        )
    }

    extension WeightEntrySheet {
        fileprivate enum Sample: CaseIterable {
            case firstTime
            case previousDay
            case recordedToday

            var records: [WeightRecord] {
                switch self {
                case .firstTime: []
                case .previousDay: Self.yesterday
                case .recordedToday:
                    Self.yesterday + [.sample(71.8, on: .sampleToday, at: 7, 5, from: .manual)]
                }
            }

            private static let yesterday: [WeightRecord] = [
                .sample(
                    72.4, on: CalendarDay.sampleToday.advanced(by: -1), at: 7, 12, from: .manual)
            ]
        }
    }
#endif
