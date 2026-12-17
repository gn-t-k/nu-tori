import NuToriCore
import SwiftUI

extension HapticFeedback {
    var sensoryFeedback: SensoryFeedback {
        switch self {
        case .success: .success
        case .warning: .warning
        case .error: .error
        case .selection: .selection
        }
    }
}
