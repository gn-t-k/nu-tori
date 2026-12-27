#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: WeightNoticeCard.Sample.allCases) { sample in
        WeightNoticeCard(
            card: sample.card,
            records: sample.records,
            today: .sampleToday,
            now: DeviceClock.live.now,
            timeZone: DeviceClock.live.timeZone,
            capture: { _ in },
            onRecord: { _ in }
        )
        .padding()
        .background(Color(.systemGroupedBackground))
    }

    extension WeightNoticeCard {
        fileprivate enum Sample: CaseIterable {
            case awaitingAnswer
            case awaitingAnswerWithoutPreviousRecord
            case unansweredPastDay

            var card: NoticeCard {
                switch self {
                case .awaitingAnswer, .awaitingAnswerWithoutPreviousRecord:
                    NoticeCard(
                        notice: .sampleMissedWeightRecord(on: .sampleToday, respondedAt: nil),
                        form: .awaitingAnswer, usualWeighingTime: usualWeighingTime)
                case .unansweredPastDay:
                    NoticeCard(
                        notice: .sampleMissedWeightRecord(
                            on: CalendarDay.sampleToday.advanced(by: -1), respondedAt: nil),
                        form: .unansweredPastDay(
                            targetDay: CalendarDay.sampleToday.advanced(by: -1)),
                        usualWeighingTime: usualWeighingTime)
                }
            }

            private var usualWeighingTime: UsualWeighingTime? {
                switch self {
                case .awaitingAnswer, .unansweredPastDay:
                    UsualWeighingTime(id: UUID(), minuteOfDay: 7 * 60)
                case .awaitingAnswerWithoutPreviousRecord: nil
                }
            }

            var records: [WeightRecord] {
                switch self {
                case .awaitingAnswer, .unansweredPastDay:
                    [
                        .sample(
                            72.4, on: CalendarDay.sampleToday.advanced(by: -2), at: 7, 10,
                            from: .manual)
                    ]
                case .awaitingAnswerWithoutPreviousRecord:
                    []
                }
            }
        }
    }
#endif
