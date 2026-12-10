public enum DailyGuideChangeReason: Hashable, Sendable {
    case expenditureChanged(fromKilocalories: Int, toKilocalories: Int)
    case balanceChanged(Balance, increased: Bool)
    case maintenanceAdjusted(targetKilograms: Double, adjustment: MaintenanceAdjustment)
    case achieved
    case movedToMaintenance

    init?(
        mainReason: WeeklyReview.MainReason, from previousGuide: DailyGuide, to guide: DailyGuide,
        records: GoalRecords
    ) {
        guard
            let previousEstimate = records.expenditureEstimates.first(where: {
                $0.id == previousGuide.expenditureEstimateId
            }),
            let estimate = records.expenditureEstimates.first(where: {
                $0.id == guide.expenditureEstimateId
            }),
            let goal = records.goals.first(where: { $0.id == guide.goalId })
        else { return nil }
        if let previousGoal = goal.goalMovedToMaintenance(from: records.goals),
            previousGoal.id == previousGuide.goalId
        {
            self = .movedToMaintenance
            return
        }
        switch mainReason {
        case .expenditureChange:
            self = .expenditureChanged(
                fromKilocalories: previousEstimate.expenditureKilocalories,
                toKilocalories: estimate.expenditureKilocalories)
        case .balanceChange:
            let previousDifference =
                previousGuide.energyKilocalories - previousEstimate.expenditureKilocalories
            let difference = guide.energyKilocalories - estimate.expenditureKilocalories
            let increased = abs(difference) > abs(previousDifference)
            if let achievement = goal.achievement, achievement.achievedDay < guide.effectiveDay {
                self = .achieved
                return
            }
            switch goal.direction {
            case .lose: self = .balanceChanged(.lose, increased: increased)
            case .gain: self = .balanceChanged(.gain, increased: increased)
            case .maintain:
                self = .maintenanceAdjusted(
                    targetKilograms: goal.targetWeightKilograms,
                    adjustment: MaintenanceAdjustment(
                        increased: increased, differenceKilocalories: difference))
            }
        }
    }

    public var text: String {
        switch self {
        case .expenditureChanged(let from, let to):
            "推定消費カロリーが \(NutritionText.number(.exactly(Double(from)), of: .energyKcal)) から \(NutritionText.kilocalories(to)) に\(to < from ? "下がった" : "上がった")ので、1日の目安も合わせて変えました。"
        case .balanceChanged(.lose, true):
            "この週は、期限に間に合うペースより減り方が遅かったので、1日の目安と推定消費カロリーの差を広げました。"
        case .balanceChanged(.gain, true):
            "この週は、期限に間に合うペースより増え方が遅かったので、1日の目安と推定消費カロリーの差を広げました。"
        case .balanceChanged(.lose, false):
            "この週は、期限に間に合うペースより早く減ったので、1日の目安と推定消費カロリーの差を縮めました。"
        case .balanceChanged(.gain, false):
            "この週は、期限に間に合うペースより早く増えたので、1日の目安と推定消費カロリーの差を縮めました。"
        case .maintenanceAdjusted(let kilograms, .lowered):
            "体重の傾向が目標の \(WeightAmountText.kilograms(kilograms)) を上回っているので、1日の目安を推定消費カロリーより少なめにしました。"
        case .maintenanceAdjusted(let kilograms, .raised):
            "体重の傾向が目標の \(WeightAmountText.kilograms(kilograms)) を下回っているので、1日の目安を推定消費カロリーより多めにしました。"
        case .maintenanceAdjusted(let kilograms, .eased):
            "体重の傾向が目標の \(WeightAmountText.kilograms(kilograms)) に近づいたので、1日の目安を推定消費カロリーに近づけました。"
        case .achieved:
            "目標の体重に届いたので、1日の目安を推定消費カロリーまで少しずつ戻していきます。"
        case .movedToMaintenance:
            "期限を過ぎたので、今の体重を保つ目標に切り替えました。"
        }
    }

    public enum Balance: Hashable, Sendable {
        case lose
        case gain
    }

    public enum MaintenanceAdjustment: Hashable, Sendable {
        case lowered
        case raised
        case eased

        init(increased: Bool, differenceKilocalories: Int) {
            if !increased {
                self = .eased
            } else if differenceKilocalories < 0 {
                self = .lowered
            } else {
                self = .raised
            }
        }
    }
}
