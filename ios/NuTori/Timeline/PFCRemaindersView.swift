import NuToriCore
import SwiftUI

struct PFCRemaindersView: View {
    let macros: DayIntake.Macros

    var body: some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                HStack(spacing: 12) {
                    ForEach(PFC.allCases, id: \.self) { pfc in
                        HStack(spacing: 4) {
                            Text(pfc.letter)
                            IntakeBarView(pfc.macro(in: macros), of: pfc)
                        }
                    }
                }
            } else {
                ViewThatFits(in: .horizontal) {
                    equalColumns(showingChange: true)
                    equalColumns(showingChange: false)
                    VStack(spacing: 4) {
                        ForEach(PFC.allCases, id: \.self) { pfc in
                            column(of: pfc) { text(of: pfc, showingChange: true) }
                        }
                    }
                }
            }
        }
        .font(.footnote)
        .foregroundStyle(.secondary)
        .monospacedDigit()
        .contentTransition(.numericText())
        .accessibilityHidden(true)
    }

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private func equalColumns(showingChange: Bool) -> some View {
        HStack(spacing: 12) {
            ForEach(PFC.allCases, id: \.self) { pfc in
                column(of: pfc) {
                    ZStack(alignment: .leading) {
                        ForEach(PFC.allCases, id: \.self) { widthCandidate in
                            text(of: widthCandidate, showingChange: showingChange).hidden()
                        }
                        text(of: pfc, showingChange: showingChange)
                    }
                    .lineLimit(1)
                }
            }
        }
    }

    private func column(of pfc: PFC, @ViewBuilder text: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            text()
            IntakeBarView(pfc.macro(in: macros), of: pfc)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func text(of pfc: PFC, showingChange: Bool) -> Text {
        Text(
            "\(pfc.letter) \(remainder(of: pfc.macro(in: macros), showingChange: showingChange))")
    }

    private func remainder(of macro: DayIntake.Macro, showingChange: Bool) -> Text {
        let before = macro.remainder
        guard let after = macro.remainderAfterAdding else { return emphasized(before) }
        let wouldReadAsRemaining = before.lead != nil && after.lead == nil
        guard showingChange, before != after, !wouldReadAsRemaining else {
            return emphasized(after)
        }
        let changedLead = after.lead == before.lead ? nil : after.lead
        return Text(
            "\(before.leadAndNumber)→\(figure(after, lead: changedLead)) \(after.unit)")
    }

    private func emphasized(_ remainder: EatenAgainstGuide.Remainder) -> Text {
        Text("\(figure(remainder, lead: remainder.lead)) \(remainder.unit)")
    }

    private func figure(_ remainder: EatenAgainstGuide.Remainder, lead: String?) -> Text {
        let number = Text(remainder.number)
            .fontWeight(.semibold)
            .foregroundStyle(Color.primary)
        guard let lead else { return number }
        return Text("\(lead) \(number)")
    }
}

extension EatenAgainstGuide.Remainder {
    fileprivate var leadAndNumber: String {
        [lead, number].compactMap(\.self).joined(separator: " ")
    }
}
