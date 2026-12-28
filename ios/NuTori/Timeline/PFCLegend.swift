import SwiftUI

struct PFCLegend: View {
    var body: some View {
        HStack(spacing: 8) {
            ForEach(PFC.allCases, id: \.self) { pfc in
                HStack(spacing: 4) {
                    pfc.key
                    Text(pfc.letter)
                }
            }
        }
        .font(.footnote)
        .foregroundStyle(.secondary)
        .accessibilityHidden(true)
    }
}
