import Foundation

public struct WeightTrendChart: Hashable, Sendable {
    public let days: ClosedRange<CalendarDay>
    public let points: [Point]
    public let trendLine: TrendLine
    public let firstDayDivider: CalendarDay?
    public let target: Target?
    public let kilogramsRange: ClosedRange<Double>

    public init(
        weightRecords: [WeightRecord],
        trend: WeightTrend?,
        firstDay: CalendarDay,
        today: CalendarDay,
        goal: Goal?
    ) {
        let days = today.advanced(by: -27)...today
        let representativeWeights = RepresentativeWeight.daily(of: weightRecords)
        self.days = days
        points = representativeWeights.filter { days.contains($0.day) }.map {
            Point(
                day: $0.day, kilograms: $0.record.kilograms, isBeforeFirstDay: $0.day < firstDay)
        }
        trendLine =
            representativeWeights.count < WeightTrend.minimumRecordedDaysToShow
            ? .tooFewRecordedDays
            : .drawn(trend?.days.filter { days.contains($0.day) } ?? [])
        firstDayDivider = days.contains(firstDay) ? firstDay : nil
        let recorded = points.map(\.kilograms) + trendLine.days.map(\.kilograms)
        guard let goal else {
            target = nil
            kilogramsRange = Self.range(containing: recorded)
            return
        }
        let targetKilograms = goal.targetWeightKilograms
        if goal.direction.weightChange == nil {
            let band = PaceRules.maintenanceBandKilograms
            target = .band(kilograms: targetKilograms, halfWidthKilograms: band)
            kilogramsRange = Self.range(
                containing: recorded + [targetKilograms - band, targetKilograms + band])
            return
        }
        let range = Self.range(containing: recorded.isEmpty ? [targetKilograms] : recorded)
        kilogramsRange = range
        target =
            range.contains(targetKilograms)
            ? .line(kilograms: targetKilograms)
            : .beyondRange(kilograms: targetKilograms, isAbove: targetKilograms > range.upperBound)
    }

    private static func range(containing values: [Double]) -> ClosedRange<Double> {
        guard let minimum = values.min(), let maximum = values.max() else {
            return 0...2
        }
        let lower = (((minimum - 0.3) * 10).rounded() / 10).rounded(.down)
        let upper = max((((maximum + 0.3) * 10).rounded() / 10).rounded(.up), lower + 2)
        return lower...upper
    }

    public struct Point: Hashable, Sendable {
        public let day: CalendarDay
        public let kilograms: Double
        public let isBeforeFirstDay: Bool

        public init(day: CalendarDay, kilograms: Double, isBeforeFirstDay: Bool) {
            self.day = day
            self.kilograms = kilograms
            self.isBeforeFirstDay = isBeforeFirstDay
        }
    }

    public enum TrendLine: Hashable, Sendable {
        case drawn([WeightTrend.Day])
        case tooFewRecordedDays

        public var days: [WeightTrend.Day] {
            switch self {
            case .drawn(let days): days
            case .tooFewRecordedDays: []
            }
        }
    }

    public enum Target: Hashable, Sendable {
        case line(kilograms: Double)
        case beyondRange(kilograms: Double, isAbove: Bool)
        case band(kilograms: Double, halfWidthKilograms: Double)

        public var kilograms: Double {
            switch self {
            case .line(let kilograms), .beyondRange(let kilograms, _), .band(let kilograms, _):
                kilograms
            }
        }

        public var label: String {
            switch self {
            case .line(let kilograms):
                "目標 \(Self.number(kilograms))"
            case .beyondRange(let kilograms, let isAbove):
                "\(isAbove ? "↑" : "↓") 目標 \(WeightAmountText.kilograms(kilograms))"
            case .band(let kilograms, _):
                "維持 \(WeightAmountText.kilograms(kilograms))"
            }
        }

        private static func number(_ kilograms: Double) -> String {
            let tenths = Int((kilograms * 10).rounded())
            return "\(tenths / 10).\(tenths % 10)"
        }
    }
}
