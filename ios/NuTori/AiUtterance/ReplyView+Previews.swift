#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI
    import UIKit

    #Preview("状態ごと", arguments: ReplyView.Sample.allCases) { sample in
        ReplyView(
            reply: sample.reply, openMeal: { _ in }, applyMealCorrections: { _ in },
            loadPhoto: { _, photoId in UIImage.sampleMealPhoto(for: photoId) }
        )
        .padding()
        .background(Color(.systemGroupedBackground))
    }

    extension ReplyView {
        fileprivate enum Sample: CaseIterable {
            case formatted
            case growing
            case referencingMeals
            case correctingMeal

            var reply: TimelineReply {
                switch self {
                case .formatted:
                    TimelineReply(
                        id: UUID(), sentTextId: UUID(),
                        body: """
                            今日はここまで **1,420 kcal** です。P が少なめでした。

                            - 夜は焼き魚定食
                            - ご飯は小盛り

                            1. 野菜から食べる
                            2. 汁物を足す
                            """,
                        isGrowing: false, referencedMeals: [], mealCorrections: nil)
                case .growing:
                    TimelineReply(
                        id: UUID(), sentTextId: UUID(), body: "野菜の多い定食はどうでしょう。鮭の塩焼きなら",
                        isGrowing: true, referencedMeals: [], mealCorrections: nil)
                case .referencingMeals:
                    TimelineReply(
                        id: UUID(), sentTextId: UUID(), body: "この2つの食事のことですね。",
                        isGrowing: false,
                        referencedMeals: [
                            .sampleEstimated(.sample(on: .sampleToday, at: 12, 20)),
                            .sampleEstimated(
                                .sampleWritten(
                                    from: .sample("夜は焼き魚定食", on: .sampleToday, at: 20, 0),
                                    eatenOn: .sampleToday, at: 19, 0)),
                        ], mealCorrections: nil)
                case .correctingMeal:
                    TimelineReply(
                        id: UUID(), sentTextId: UUID(),
                        body: "12:20 のカレーライスを半分に直しますね。下の「直す」を押すと変わります。",
                        isGrowing: false,
                        referencedMeals: [
                            .sampleEstimated(.sample(on: .sampleToday, at: 12, 20))
                        ], mealCorrections: .sampleHalvedCurry(isApplied: false))
                }
            }
        }
    }
#endif
