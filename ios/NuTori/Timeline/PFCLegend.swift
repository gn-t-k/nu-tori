import SwiftUI

struct PFCLegend: View {
    let showsUnknown: Bool

    var body: some View {
        HStack(spacing: 8) {
            ForEach(showsUnknown ? IntakeBarPart.all : IntakeBarPart.macros, id: \.self) { part in
                HStack(spacing: 4) {
                    ColorKey(color: part.color)
                    Text(part.letter)
                }
            }
        }
        .font(.footnote)
        .foregroundStyle(.secondary)
        .accessibilityHidden(true)
    }
}
