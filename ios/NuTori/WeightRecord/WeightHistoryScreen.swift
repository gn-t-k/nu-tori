import NuToriCore
import SwiftUI

struct WeightHistoryScreen: View {
    let rows: [RepresentativeWeight]

    var body: some View {
        List(rows, id: \.record.id) { row in
            NavigationLink(value: TimelineNavigation.Route.weightScreen(row.day)) {
                LabeledContent(TimelineDayText.label(for: row.day)) {
                    HStack(spacing: 8) {
                        Text(WeightAmountText.kilograms(row.record.kilograms))
                            .monospacedDigit()
                        if row.otherRecordCount > 0 {
                            Text("ほか\(row.otherRecordCount)件")
                        }
                    }
                }
            }
        }
        .navigationTitle("すべての記録")
        .navigationBarTitleDisplayMode(.inline)
        .accessibilityIdentifier("weight-history-screen")
    }
}
