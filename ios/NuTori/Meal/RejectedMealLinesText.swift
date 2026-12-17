import NuToriCore
import SwiftUI

struct RejectedMealLinesText: View {
    let lines: [RejectedMealLine]

    var body: some View {
        ForEach(lines, id: \.self) { line in
            Text(line.text)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .accessibilityIdentifier("rejected-meal-line")
        }
    }
}
