import NuToriCore
import SwiftUI

struct TodayIntakeButton: View {
    let intake: DayIntake
    let open: () -> Void

    var body: some View {
        Button(action: open) {
            VStack(alignment: .leading, spacing: 4) {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        remainder
                        Spacer(minLength: 0)
                        additionOrLegend
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        remainder
                            .fixedSize(horizontal: false, vertical: true)
                        additionOrLegend
                    }
                }
                IntakeBarView(bar: intake.bar)
            }
            .frame(maxWidth: .infinity, minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(spokenIntake)
        .accessibilityHint("日のまとめを開きます")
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

    @ViewBuilder private var additionOrLegend: some View {
        if let addition = intake.addition {
            Text(addition.text)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
                .contentTransition(.numericText())
                .transition(.opacity)
        } else {
            legend
                .transition(.opacity)
        }
    }

    private var legend: some View {
        HStack(spacing: 12) {
            ForEach(PFC.allCases, id: \.self) { pfc in
                HStack(spacing: 4) {
                    pfc.key
                    Text(pfc.letter)
                }
            }
        }
        .font(.footnote)
        .foregroundStyle(.secondary)
    }

    private var spokenIntake: String {
        let before = "今日、\(intake.remainder.text)"
        guard let addition = intake.addition else { return before }
        return "\(before)、載せた料理 \(addition.text)、送ると \(addition.remainder.text)"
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
