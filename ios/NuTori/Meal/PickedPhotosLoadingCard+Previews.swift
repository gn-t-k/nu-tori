#if DEBUG
    import SwiftUI

    #Preview("状態ごと", arguments: PickedPhotosLoadingCard.Sample.allCases) { sample in
        PickedPhotosLoadingCard(photoCount: sample.photoCount)
            .frame(maxWidth: .infinity, alignment: .trailing)
            .padding()
            .background(Color(.systemGroupedBackground))
    }

    extension PickedPhotosLoadingCard {
        fileprivate enum Sample: CaseIterable {
            case one
            case two
            case five

            var photoCount: Int {
                switch self {
                case .one: 1
                case .two: 2
                case .five: 5
                }
            }
        }
    }
#endif
