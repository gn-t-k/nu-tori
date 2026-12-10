import NuToriCore
import SwiftUI

extension View {
    func replyHaptics(for items: [Timeline.Item]) -> some View {
        let progress = ReplyProgress(items: items)
        return
            haptic(.replyArrived, trigger: progress) { old, new in
                new.hasReplied(since: old)
            }
            .haptic(.replyFailed, trigger: progress) { old, new in
                new.hasFailed(since: old)
            }
    }
}
