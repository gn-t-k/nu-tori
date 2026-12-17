#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: SignInView.Sample.allCases) { sample in
        SignInView(prompt: sample.prompt, status: sample.status) { _ in }
    }

    extension SignInView {
        fileprivate enum Sample: CaseIterable {
            case introduction
            case signInAgain
            case signInAgainWithPendingWrites
            case signingIn
            case failedUnreachable
            case failedOther

            var prompt: SignInDestination.Prompt {
                switch self {
                case .introduction, .signingIn, .failedUnreachable, .failedOther: .introduction
                case .signInAgain: .signInAgain(hasPendingWrites: false)
                case .signInAgainWithPendingWrites: .signInAgain(hasPendingWrites: true)
                }
            }

            var status: SignInStatus {
                switch self {
                case .introduction, .signInAgain, .signInAgainWithPendingWrites: .ready
                case .signingIn: .signingIn
                case .failedUnreachable: .failed(.unreachable)
                case .failedOther: .failed(.other)
                }
            }
        }
    }
#endif
