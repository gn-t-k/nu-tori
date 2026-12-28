import NuToriCore
import SwiftUI

struct WeeklyReviewCardView: View {
    let card: WeeklyReviewCard
    let open: () -> Void

    var body: some View {
        Button(action: open) {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(
                        "\(Text("週の振り返り").fontWeight(.semibold))　\(Text(card.daysText).foregroundStyle(.secondary))"
                    )
                    .font(.subheadline)
                    .monospacedDigit()
                    .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right")
                        .font(.subheadline)
                        .foregroundStyle(.tertiary)
                }
                HStack(spacing: 0) {
                    ForEach(card.rings, id: \.day) { slot in
                        miniRing(slot)
                    }
                }
                VStack(alignment: .leading, spacing: 4) {
                    ForEach(lines, id: \.self) { line in
                        Text(line)
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                            .monospacedDigit()
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
            .padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
            )
            .contentShape(RoundedRectangle(cornerRadius: 12))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("週の振り返り、\(card.daysText)")
        .accessibilityValue((card.rings.map(ringDescription) + lines).joined(separator: "。"))
        .accessibilityHint("この週の振り返りを開きます")
        .accessibilityIdentifier("weekly-review-card")
    }

    private var lines: [String] {
        [card.paceText, card.deferralText, card.batchText].compactMap(\.self)
    }

    private func miniRing(_ slot: WeeklyReviewCard.Slot) -> some View {
        let diameter: CGFloat = 22
        return VStack(spacing: 4) {
            switch slot {
            case .beforeFirstDay:
                Color.clear.frame(width: diameter, height: diameter)
            case .ring(_, let dayRing):
                DayRingView(
                    arcs: dayRing.arcs, exceedsDailyGuide: dayRing.exceedsDailyGuide,
                    diameter: diameter, lineWidth: 3.5,
                    background: Color(.secondarySystemGroupedBackground)
                )
                .overlay {
                    if dayRing.hasWeightRecord {
                        Circle()
                            .fill(Color.secondary)
                            .frame(width: 5, height: 5)
                    }
                }
            }
            Text(TimelineDayText.weekdaySymbol(for: slot.day))
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
    }

    private func ringDescription(_ slot: WeeklyReviewCard.Slot) -> String {
        let label = TimelineDayText.label(for: slot.day)
        switch slot {
        case .beforeFirstDay:
            return "\(label)、使い始める前"
        case .ring(_, let dayRing):
            return
                ([label, dayRing.hasWeightRecord ? "体重の記録あり" : "体重の記録なし"]
                + [
                    dayRing.hasRecordedFood ? "食事の記録あり" : "食事の記録なし",
                    dayRing.exceedsDailyGuide ? "1日の目安を超えた" : nil,
                ].compactMap(\.self)).joined(separator: "、")
        }
    }
}
