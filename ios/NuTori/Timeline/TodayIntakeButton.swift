import NuToriCore
import SwiftUI

struct TodayIntakeButton: View {
    let intake: DayIntake
    let opensDayList: Bool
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
                            legend
                        }
                        VStack(alignment: .leading, spacing: 4) {
                            HStack(alignment: .firstTextBaseline, spacing: 12) {
                                remainder
                                Spacer(minLength: 0)
                                addition
                            }
                            legend
                        }
                        VStack(alignment: .leading, spacing: 4) {
                            remainder
                                .fixedSize(horizontal: false, vertical: true)
                            addition
                            legend
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: opensDayList ? "chevron.up" : "chevron.right")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .contentTransition(.symbolEffect(.replace))
                }
                switch intake.breakdown {
                case .bar(let bar): IntakeBarView(bar: bar)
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
        remainderText
            .font(.subheadline)
            .foregroundStyle(.secondary)
            .monospacedDigit()
            .contentTransition(.numericText())
    }

    private var remainderText: Text {
        let before = intake.remainder
        guard let after = intake.addition?.remainder else {
            return Text("今日　\(figure(before, lead: before.lead)) \(before.unit)")
        }
        let changedLead = after.lead == before.lead ? nil : after.lead
        return Text(
            "今日　\(figure(before, lead: before.lead)) → \(figure(after, lead: changedLead)) \(after.unit)"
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

    @ViewBuilder private var legend: some View {
        switch intake.breakdown {
        case .bar(let bar): PFCLegend(showsUnknown: bar.hasUnknown)
        case .amounts: EmptyView()
        }
    }

    private var spokenIntake: String {
        let macros: (before: String?, after: String?) =
            switch intake.breakdown {
            case .bar: (nil, nil)
            case .amounts(let eaten, let afterAdding):
                (eaten.spokenPFC, afterAdding?.spokenPFC)
            }
        return [
            "今日", intake.remainder.text, macros.before,
            intake.addition.map { "載せた料理 \($0.text)" },
            intake.addition.map { "送ると \($0.remainder.text)" }, macros.after,
        ].compactMap(\.self).joined(separator: "、")
    }
}

extension DayIntake.Addition {
    fileprivate var text: String {
        "+\(NutritionText.amount(kilocalories, of: .energyKcal))"
    }
}

extension EatenAgainstGuide.Remainder {
    fileprivate var text: String {
        [lead, number, unit].compactMap(\.self).joined(separator: " ")
    }
}
