#if DEBUG
    import NuToriCore
    import SwiftUI
    import WidgetKit

    #Preview("小", as: .systemSmall) {
        TodayWidget()
    } timeline: {
        TodayEntry(date: .now, day: TodayWidgetView.Sample.belowGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.metGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.overGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.withoutGoal.day)
    }

    #Preview("中", as: .systemMedium) {
        TodayWidget()
    } timeline: {
        TodayEntry(date: .now, day: TodayWidgetView.Sample.belowGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.metGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.overGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.withoutGoal.day)
    }

    #Preview("ロック画面の丸", as: .accessoryCircular) {
        TodayWidget()
    } timeline: {
        TodayEntry(date: .now, day: TodayWidgetView.Sample.belowGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.metGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.overGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.withoutGoal.day)
    }

    #Preview("ロック画面の横長", as: .accessoryRectangular) {
        TodayWidget()
    } timeline: {
        TodayEntry(date: .now, day: TodayWidgetView.Sample.belowGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.metGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.overGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.withoutGoal.day)
    }

    extension TodayWidgetView {
        fileprivate enum Sample {
            case belowGuide
            case metGuide
            case overGuide
            case withoutGoal

            var day: TodayGlance.Day {
                switch self {
                case .belowGuide:
                    day(
                        .below, 744, hasWeightRecord: false,
                        protein: macro(.below, 71, of: .proteinG, eaten: 0.41, guide: nil),
                        fat: macro(.below, 16, of: .fatG, eaten: 0.68, guide: nil),
                        carbohydrate: macro(
                            .below, 79, of: .carbohydrateG, eaten: 0.61, guide: nil))
                case .metGuide:
                    day(
                        .met, 1665, hasWeightRecord: true,
                        protein: macro(.met, 103, of: .proteinG, eaten: 1, guide: 0.97),
                        fat: macro(.met, 60, of: .fatG, eaten: 1, guide: 0.75),
                        carbohydrate: macro(
                            .below, 14, of: .carbohydrateG, eaten: 0.93, guide: nil))
                case .overGuide:
                    day(
                        .over, 192, hasWeightRecord: true,
                        protein: macro(.below, 21, of: .proteinG, eaten: 0.82, guide: nil),
                        fat: macro(.over, 12, of: .fatG, eaten: 1, guide: 0.81),
                        carbohydrate: macro(
                            .over, 42, of: .carbohydrateG, eaten: 1, guide: 0.83))
                case .withoutGoal:
                    day(
                        nil, 1006, hasWeightRecord: true,
                        protein: macro(eatenGrams: 49, of: .proteinG),
                        fat: macro(eatenGrams: 34, of: .fatG),
                        carbohydrate: macro(eatenGrams: 126, of: .carbohydrateG))
                }
            }

            private func day(
                _ standing: GuideStanding?, _ kilocalories: Int, hasWeightRecord: Bool,
                protein: TodayGlance.Macro, fat: TodayGlance.Macro,
                carbohydrate: TodayGlance.Macro
            ) -> TodayGlance.Day {
                TodayGlance.Day(
                    remainder: EatenAgainstGuide.Remainder(
                        standing: standing, amount: kilocalories, of: .energyKcal),
                    hasWeightRecord: hasWeightRecord,
                    macros: TodayGlance.Macros(
                        protein: protein, fat: fat, carbohydrate: carbohydrate))
            }

            private func macro(
                _ standing: GuideStanding, _ grams: Int, of nutrient: Nutrient, eaten: Double,
                guide: Double?
            ) -> TodayGlance.Macro {
                TodayGlance.Macro(
                    figure: EatenAgainstGuide.Remainder(
                        standing: standing, amount: grams, of: nutrient),
                    bar: TodayGlance.Bar(eatenFraction: eaten, guideFraction: guide))
            }

            private func macro(eatenGrams grams: Int, of nutrient: Nutrient) -> TodayGlance.Macro {
                TodayGlance.Macro(
                    figure: EatenAgainstGuide.Remainder(
                        standing: nil, amount: grams, of: nutrient),
                    bar: nil)
            }
        }
    }
#endif
