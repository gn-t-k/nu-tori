#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("話題ごと", arguments: ReminderTopic.allCases) { topic in
        ReminderGuideCard(topic: topic, openAccount: {})
            .padding()
            .background(Color(.systemGroupedBackground))
    }
#endif
