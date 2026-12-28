#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: MealCorrectionView.Sample.allCases) { sample in
        if let offer = sample.offer {
            MealCorrectionView(offer: offer, apply: {})
                .padding()
                .background(Color(.systemGroupedBackground))
        }
    }

    extension MealCorrectionView {
        fileprivate enum Sample: CaseIterable {
            case applicable
            case applied
            case everyType
            case partlyApplied
            case everyTypeApplied

            var offer: MealCorrectionOffer? {
                switch self {
                case .applicable: .sampleHalvedCurry(isApplied: false)
                case .applied: .sampleHalvedCurry(isApplied: true)
                case .everyType: .sampleEveryType(appliedCount: 0)
                case .partlyApplied: .sampleEveryType(appliedCount: 2)
                case .everyTypeApplied: .sampleEveryType(appliedCount: 5)
                }
            }
        }
    }
#endif
