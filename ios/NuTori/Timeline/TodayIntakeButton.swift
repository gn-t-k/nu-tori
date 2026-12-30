import NuToriCore
import SwiftUI

struct TodayIntakeButton: View {
    let intake: DayIntake
    let opensDayList: Bool
    let showsToday: Bool
    let open: () -> Void

    var body: some View {
        Button(action: open) {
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
                    Image(systemName: opensDayList ? "chevron.up" : "chevron.right")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .contentTransition(.symbolEffect(.replace))
                }
                switch intake.breakdown {
                case .againstGuide(_, let macros): PFCRemaindersView(macros: macros)
                case .amounts(let eaten, let afterAdding):
                    PFCAmountsView(eaten: eaten, afterAdding: afterAdding)
                }
            }
            .frame(maxWidth: .infinity, minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(spokenIntake)
        .accessibilityHint(opensDayList ? "過去の日を開きます" : "今日のまとめを開きます")
        .accessibilityIdentifier("today-intake")
    }

    private var remainder: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            if showsToday {
                Text("今日")
                    .transition(.opacity)
            }
            remainderText
                .monospacedDigit()
                .contentTransition(.numericText())
        }
        .font(.subheadline)
        .foregroundStyle(.secondary)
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

extension EatenAgainstGuide.Remainder {
    fileprivate var text: String {
        [lead, number, unit].compactMap(\.self).joined(separator: " ")
    }
}
