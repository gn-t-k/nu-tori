import NuToriAPI
import NuToriCore
import SwiftUI

struct GoalSetupDeadlinePage: View {
    let content: GoalSetupFlowContent
    let actions: GoalSetupFlowActions
    let timeZone: () -> TimeZone

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(content.direction == .gain ? "いつまでに増やしますか" : "いつまでに減らしますか")
                .font(.headline)
            ItemWrappingLayout(spacing: 8, lineSpacing: 8) {
                ForEach(content.deadlineChoices.chips, id: \.day) { chip in
                    chipButton(chip)
                }
            }
            deadlinePicker
            GoalSetupFooter(page: content.page, goBack: actions.goBack) {
                Button("次へ", action: actions.proceedFromDeadline)
                    .buttonStyle(.borderedProminent)
                    .accessibilityIdentifier("goal-setup-next")
            }
        }
    }

    private var deadlinePicker: some View {
        DatePicker(
            "期限",
            selection: deadline,
            in: date(
                of: content.deadlineChoices.earliestDay)...date(
                    of: content.deadlineChoices.latestDay),
            displayedComponents: .date
        )
        .datePickerStyle(.compact)
        .labelsHidden()
        .environment(\.timeZone, timeZone())
        .accessibilityIdentifier("goal-setup-deadline-picker")
    }

    private func chipButton(_ chip: GoalDeadlineChoices.Chip) -> some View {
        let selected = chip.day == content.deadline
        let label =
            switch chip.label {
            case .months(let months): "\(months)か月後"
            case .weeks(let weeks): "\(weeks)週後"
            }
        return Button {
            actions.chooseDeadline(chip.day)
        } label: {
            Text(label)
                .font(.footnote)
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .foregroundStyle(selected ? Color.white : Color.primary)
                .background(
                    selected ? Color.accentColor : Color(.tertiarySystemFill), in: Capsule()
                )
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityIdentifier("goal-setup-deadline-chip")
    }

    private var deadline: Binding<Date> {
        Binding(
            get: { date(of: content.deadline) },
            set: { actions.chooseDeadline(CalendarDay(containing: $0, in: timeZone())) }
        )
    }

    private func date(of day: CalendarDay) -> Date {
        day.noon(in: timeZone())
    }
}
