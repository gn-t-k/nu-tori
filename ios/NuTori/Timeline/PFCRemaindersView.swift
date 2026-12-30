import NuToriCore
import SwiftUI

struct PFCRemaindersView: View {
    let macros: DayIntake.Macros

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 12) { columns(showingChange: true) }
                .lineLimit(1)
            HStack(spacing: 12) { columns(showingChange: false) }
                .lineLimit(1)
            VStack(spacing: 4) { columns(showingChange: true) }
        }
        .font(.footnote)
        .foregroundStyle(.secondary)
        .monospacedDigit()
        .contentTransition(.numericText())
        .accessibilityHidden(true)
    }

    private func columns(showingChange: Bool) -> some View {
        ForEach(PFC.allCases, id: \.self) { pfc in
            let macro = pfc.macro(in: macros)
            VStack(alignment: .leading, spacing: 2) {
                Text("\(pfc.letter) \(remainder(of: macro, showingChange: showingChange))")
                IntakeBarView(macro, of: pfc)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func remainder(of macro: DayIntake.Macro, showingChange: Bool) -> Text {
        let before = macro.remainder
        guard let after = macro.remainderAfterAdding else { return emphasized(before) }
        guard showingChange, before != after else { return emphasized(after) }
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
