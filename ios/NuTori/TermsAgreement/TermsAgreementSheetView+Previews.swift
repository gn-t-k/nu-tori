#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: TermsAgreementSheetView.Sample.allCases) { sample in
        TermsAgreementSheetView(progress: sample.progress) { .agreed }
    }

    extension TermsAgreementSheetView {
        fileprivate enum Sample: CaseIterable {
            case ready
            case agreeing
            case failedUnreachable
            case failedRetryLater

            var progress: TermsAgreementSheetView.Progress {
                switch self {
                case .ready: .ready
                case .agreeing: .agreeing
                case .failedUnreachable: .failed(.unreachable)
                case .failedRetryLater: .failed(.retryLater)
                }
            }
        }
    }
#endif
