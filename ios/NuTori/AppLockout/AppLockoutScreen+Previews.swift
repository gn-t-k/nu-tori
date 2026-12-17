#if DEBUG
    import SwiftUI

    #Preview("状態ごと", arguments: AppLockoutScreen.Sample.allCases) { sample in
        AppLockoutScreen(isOpening: sample.isOpening, openUpdate: {})
    }

    extension AppLockoutScreen {
        fileprivate enum Sample: CaseIterable {
            case idle
            case opening

            var isOpening: Bool {
                switch self {
                case .idle: false
                case .opening: true
                }
            }
        }
    }
#endif
