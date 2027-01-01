#if DEBUG
    import NuToriCore
    import SwiftUI
    import WidgetKit

    #Preview("小", as: .systemSmall) {
        TodayWidget()
    } timeline: {
        TodayEntry(date: .now, day: TodayWidgetView.Sample.belowGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.overGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.withoutGoal.day)
    }

    #Preview("中", as: .systemMedium) {
        TodayWidget()
    } timeline: {
        TodayEntry(date: .now, day: TodayWidgetView.Sample.belowGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.overGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.withoutGoal.day)
    }

    #Preview("ロック画面の丸", as: .accessoryCircular) {
        TodayWidget()
    } timeline: {
        TodayEntry(date: .now, day: TodayWidgetView.Sample.belowGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.overGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.withoutGoal.day)
    }

    #Preview("ロック画面の横長", as: .accessoryRectangular) {
        TodayWidget()
    } timeline: {
        TodayEntry(date: .now, day: TodayWidgetView.Sample.belowGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.overGuide.day)
        TodayEntry(date: .now, day: TodayWidgetView.Sample.withoutGoal.day)
    }

    extension TodayWidgetView {
        fileprivate enum Sample {
            case belowGuide
            case overGuide
            case withoutGoal

            var day: TodayGlance.Day {
                switch self {
                case .belowGuide:
                    TodayGlance.Day(
                        remainingKilocalories: 744, eatenKilocalories: nil, hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: macro("あと", "71", eaten: 0.41, guide: nil),
                            fat: macro("あと", "16", eaten: 0.68, guide: nil),
                            carbohydrate: macro("あと", "79", eaten: 0.61, guide: nil)))
                case .overGuide:
                    TodayGlance.Day(
                        remainingKilocalories: -192, eatenKilocalories: nil, hasWeightRecord: true,
                        macros: TodayGlance.Macros(
                            protein: macro("あと", "21", eaten: 0.82, guide: nil),
                            fat: macro("超過", "12", eaten: 1, guide: 0.81),
                            carbohydrate: macro("超過", "42", eaten: 1, guide: 0.83)))
                case .withoutGoal:
                    TodayGlance.Day(
                        remainingKilocalories: nil, eatenKilocalories: 1006, hasWeightRecord: true,
                        macros: TodayGlance.Macros(
                            protein: macro(eatenGrams: "49"), fat: macro(eatenGrams: "34"),
                            carbohydrate: macro(eatenGrams: "126")))
                }
            }

            private func macro(_ lead: String, _ number: String, eaten: Double, guide: Double?)
                -> TodayGlance.Macro
            {
                TodayGlance.Macro(
                    figure: EatenAgainstGuide.Remainder(lead: lead, number: number, unit: "g"),
                    bar: TodayGlance.Bar(eatenFraction: eaten, guideFraction: guide))
            }

            private func macro(eatenGrams number: String) -> TodayGlance.Macro {
                TodayGlance.Macro(
                    figure: EatenAgainstGuide.Remainder(lead: nil, number: number, unit: "g"),
                    bar: nil)
            }
        }
    }
#endif
