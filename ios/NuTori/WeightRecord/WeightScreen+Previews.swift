#if DEBUG
    import NuToriAPI
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: WeightScreen.Sample.allCases) { sample in
        NavigationStack {
            WeightScreen(
                day: WeightScreen.Sample.day,
                records: sample.records,
                firstDay: sample.startedDay,
                trendChart: WeightTrendChart(
                    weightRecords: sample.records,
                    trend: sample.trend,
                    firstDay: sample.startedDay,
                    today: .sampleToday,
                    goal: sample.goal
                ),
                rejectedLines: sample.rejectedLines,
                capture: { _ in },
                performEdit: { _ in },
                startGoalSetup: sample.startsGoalSetup ? {} : nil,
                openGoalScreen: {}
            )
        }
    }

    extension WeightScreen {
        fileprivate enum Sample: CaseIterable {
            case oneRecord
            case severalRecords
            case noRecord
            case beforeFirstDay
            case rejected
            case trendLine
            case trendLineAcrossFirstDay
            case goalSetupAvailable
            case goalLosing
            case goalMaintaining

            static let day = CalendarDay.sampleToday.advanced(by: -1)
            static let firstDay = CalendarDay.sampleToday.advanced(by: -6)

            var startedDay: CalendarDay {
                switch self {
                case .oneRecord, .severalRecords, .noRecord, .beforeFirstDay, .rejected,
                    .goalSetupAvailable:
                    Self.firstDay
                case .trendLine, .goalLosing, .goalMaintaining:
                    CalendarDay.sampleToday.advanced(by: -40)
                case .trendLineAcrossFirstDay: CalendarDay.sampleToday.advanced(by: -10)
                }
            }

            var trend: WeightTrend? {
                switch self {
                case .oneRecord, .severalRecords, .noRecord, .beforeFirstDay, .rejected,
                    .goalSetupAvailable:
                    nil
                case .trendLine, .trendLineAcrossFirstDay, .goalLosing, .goalMaintaining:
                    WeightTrend.sample(
                        from: Self.dailyFirstDay, through: Self.day, startingAt: 73.4,
                        perDay: -0.03)
                }
            }

            var records: [WeightRecord] {
                switch self {
                case .trendLine, .trendLineAcrossFirstDay, .goalLosing, .goalMaintaining:
                    Self.dailyRecords
                case .oneRecord, .rejected, .goalSetupAvailable: Self.dayRecord + Self.otherDays
                case .severalRecords:
                    Self.dayRecord + Self.otherDays + [
                        .sample(72.6, on: Self.day, at: 12, 40, from: .sampleScaleApp),
                        .sample(72.9, on: Self.day, at: 22, 5, from: .manual),
                    ]
                case .noRecord: Self.otherDays
                case .beforeFirstDay:
                    Self.dayRecord + Self.otherDays + [
                        .sample(
                            73.4, on: Self.firstDay.advanced(by: -2), at: 6, 50,
                            from: .sampleScaleApp),
                        .sample(
                            73.6, on: Self.firstDay.advanced(by: -5), at: 7, 3,
                            from: .sampleScaleApp),
                    ]
                }
            }

            var rejectedLines: [RejectedLine] {
                switch self {
                case .oneRecord, .severalRecords, .noRecord, .beforeFirstDay, .trendLine,
                    .trendLineAcrossFirstDay, .goalSetupAvailable, .goalLosing, .goalMaintaining:
                    []
                case .rejected:
                    [
                        .weight(
                            RejectedWeightLine(
                                record: WeightRecord(
                                    id: Self.dayRecord[0].id,
                                    kilograms: 7.2,
                                    instant: Self.dayRecord[0].instant,
                                    timeZone: Self.dayRecord[0].timeZone,
                                    inputSource: .manual,
                                    version: 2
                                ),
                                serverHasValue: true
                            ))
                    ]
                }
            }

            var startsGoalSetup: Bool {
                switch self {
                case .goalSetupAvailable: true
                case .oneRecord, .severalRecords, .noRecord, .beforeFirstDay, .rejected,
                    .trendLine, .trendLineAcrossFirstDay, .goalLosing, .goalMaintaining:
                    false
                }
            }

            var goal: Goal? {
                let startedDay = CalendarDay.sampleToday.advanced(by: -30)
                return switch self {
                case .oneRecord, .severalRecords, .noRecord, .beforeFirstDay, .rejected,
                    .trendLine, .trendLineAcrossFirstDay, .goalSetupAvailable:
                    nil
                case .goalLosing: Goal.sampleLosing(startedOn: startedDay)
                case .goalMaintaining:
                    {
                        let maintaining = Goal.sampleMaintaining(startedOn: startedDay)
                        return Goal(
                            id: maintaining.id, startedDay: startedDay,
                            startingWeightTrendKilograms: 72.3, targetWeightKilograms: 72.3,
                            decidedAt: maintaining.decidedAt, timeZone: maintaining.timeZone,
                            direction: .maintain, achievement: nil, deadlineConfirmation: nil,
                            closure: nil)
                    }()
                }
            }

            private static let dayRecord: [WeightRecord] = [
                .sample(72.4, on: day, at: 7, 12, from: .manual)
            ]

            private static let dailyFirstDay = CalendarDay.sampleToday.advanced(by: -45)

            private static let dailyRecords: [WeightRecord] = {
                let wobbles = [0.2, -0.1, 0.3, 0.0, -0.2, 0.1, -0.3]
                return (0...dailyFirstDay.distance(to: day))
                    .filter { $0 % 6 != 4 }
                    .map { offset in
                        WeightRecord.sample(
                            73.4 - 0.03 * Double(offset) + wobbles[offset % wobbles.count],
                            on: dailyFirstDay.advanced(by: offset), at: 7, 5,
                            from: offset % 3 == 0 ? .sampleScaleApp : .manual)
                    }
            }()

            private static let otherDays: [WeightRecord] = [
                .sample(72.8, on: firstDay, at: 7, 2, from: .manual),
                .sample(72.6, on: firstDay.advanced(by: 2), at: 6, 48, from: .sampleScaleApp),
                .sample(72.5, on: firstDay.advanced(by: 3), at: 7, 15, from: .manual),
            ]
        }
    }
#endif
