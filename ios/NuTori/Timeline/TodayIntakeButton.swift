import NuToriCore
import SwiftUI

struct TodayIntakeButton: View {
    let intake: DayIntake
    let opensDayList: Bool
    let showsToday: Bool
    let showsDetails: Bool
    let open: () -> Void

    var body: some View {
        Button(action: open) {
            Group {
                if showsDetails {
                    details
                } else {
                    summary
                }
            }
            .frame(maxWidth: .infinity, minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(spokenIntake)
        .accessibilityHint(opensDayList ? "過去の日を開きます" : "今日のまとめを開きます")
        .accessibilityIdentifier("today-intake")
        // DESIGN.md（余白は標準に任せる）に従わず、上下を詰める。1行のときは、押せる高さ 44 が文字より高く、標準の余白を足すと空きが目立つため
        .padding(.vertical, showsDetails ? 0 : -4)
    }

    private var summary: some View {
        HStack(spacing: 12) {
            ViewThatFits(in: .horizontal) {
                summaryLine(barWidth: 36)
                summaryLine(barWidth: 24)
                remainder
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            chevron
        }
    }

    private func summaryLine(barWidth: CGFloat) -> some View {
        HStack(spacing: 12) {
            remainder
            Spacer(minLength: 0)
            if case .againstGuide(_, let macros) = intake.breakdown {
                HStack(spacing: 8) {
                    ForEach(PFC.allCases, id: \.self) { pfc in
                        HStack(spacing: 4) {
                            Text(pfc.letter)
                            IntakeBarView(pfc.macro(in: macros), of: pfc, height: 6)
                                .frame(width: barWidth)
                        }
                    }
                }
                .font(.caption)
                .foregroundStyle(.secondary)
            }
        }
        .lineLimit(1)
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        remainder
                        Spacer(minLength: 0)
                        addition
                        unknown
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(alignment: .firstTextBaseline, spacing: 12) {
                            remainder
                            Spacer(minLength: 0)
                            addition
                        }
                        unknown
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        remainder
                            .fixedSize(horizontal: false, vertical: true)
                        addition
                        unknown
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                chevron
            }
            switch intake.breakdown {
            case .againstGuide(_, let macros): PFCRemaindersView(macros: macros)
            case .amounts(let eaten, let afterAdding):
                PFCAmountsView(eaten: eaten, afterAdding: afterAdding)
            }
        }
    }

    private var chevron: some View {
        Image(systemName: opensDayList ? "chevron.up" : "chevron.right")
            .font(.footnote.weight(.semibold))
            .foregroundStyle(.secondary)
            .contentTransition(.symbolEffect(.replace))
    }

    private var remainder: some View {
        Text("\(showsToday ? "今日　" : "")\(remainderText)")
            .font(.subheadline)
            .foregroundStyle(.secondary)
            .monospacedDigit()
            .contentTransition(.numericText())
    }

    private var remainderText: Text {
        let before = intake.remainder
        guard let after = intake.addition?.remainder else {
            return Text("\(figure(before, lead: before.lead)) \(before.unit)")
        }
        let changedLead = after.lead == before.lead ? nil : after.lead
        return Text(
            "\(figure(before, lead: before.lead)) → \(figure(after, lead: changedLead)) \(after.unit)"
        )
    }

    private func figure(_ remainder: EatenAgainstGuide.Remainder, lead: String?) -> Text {
        let number = Text(remainder.number)
            .font(.title3.weight(.semibold).monospacedDigit())
            .foregroundStyle(Color.primary)
        guard let lead else { return number }
        return Text("\(lead) \(number)")
    }

    @ViewBuilder private var addition: some View {
        if let addition = intake.addition {
            Text(addition.text)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
                .contentTransition(.numericText())
                .transition(.opacity)
        }
    }

    @ViewBuilder private var unknown: some View {
        if let unknownKilocalories {
            Text("不明 \(unknownKilocalories)")
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
                .contentTransition(.numericText())
                .transition(.opacity)
        }
    }

    private var unknownKilocalories: String? {
        guard case .againstGuide(_, let macros) = intake.breakdown,
            macros.unknownKilocalories > 0
        else { return nil }
        return NutritionText.amount(.exactly(macros.unknownKilocalories), of: .energyKcal)
    }

    private var spokenIntake: String {
        let macros: (before: String?, after: String?) =
            switch intake.breakdown {
            case .againstGuide(_, let macros):
                (
                    macros.spoken { $0.remainder },
                    intake.addition.map { _ in macros.spoken { $0.remainderAfterAdding } }
                )
            case .amounts(let eaten, let afterAdding):
                (eaten.spokenPFC, afterAdding?.spokenPFC)
            }
        return [
            "今日", intake.remainder.text, macros.before,
            intake.addition.map { "載せた料理 \($0.text)" },
            intake.addition.map { "送ると \($0.remainder.text)" }, macros.after,
            unknownKilocalories.map { "P・F・C が不明 \($0)" },
        ].compactMap(\.self).joined(separator: "、")
    }
}

extension DayIntake.Addition {
    fileprivate var text: String {
        "+\(NutritionText.amount(kilocalories, of: .energyKcal))"
    }
}

extension DayIntake.Macros {
    fileprivate func spoken(
        _ remainder: (DayIntake.Macro) -> EatenAgainstGuide.Remainder?
    ) -> String {
        PFC.allCases.compactMap { pfc in
            remainder(pfc.macro(in: self)).map { "\(pfc.name) \($0.text)" }
        }
        .joined(separator: "、")
    }
}
