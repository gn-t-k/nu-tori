public import NuToriAPI

public struct CustomTargetWeight: Sendable, Equatable {
    public let kilograms: Double
    public let direction: GoalProposals.Direction
    public let range: GoalProposals.AcceptedTargetWeightRange
    public let correctedReason: TargetWeightLimitReason?
    public let assessment: CustomTargetWeightAssessment.Accepted
    public let isAssessing: Bool

    public init(
        kilograms: Double,
        direction: GoalProposals.Direction,
        range: GoalProposals.AcceptedTargetWeightRange,
        correctedReason: TargetWeightLimitReason?,
        assessment: CustomTargetWeightAssessment.Accepted,
        isAssessing: Bool
    ) {
        self.kilograms = kilograms
        self.direction = direction
        self.range = range
        self.correctedReason = correctedReason
        self.assessment = assessment
        self.isAssessing = isAssessing
    }

    public var canDecrease: Bool {
        kilograms > range.minimumKilograms
    }

    public var canIncrease: Bool {
        kilograms < range.maximumKilograms
    }

    func moved(to kilograms: Double, correctedReason: TargetWeightLimitReason?)
        -> CustomTargetWeight
    {
        CustomTargetWeight(
            kilograms: kilograms, direction: direction, range: range,
            correctedReason: correctedReason, assessment: assessment, isAssessing: true)
    }

    func assessed(_ assessment: CustomTargetWeightAssessment.Accepted) -> CustomTargetWeight {
        CustomTargetWeight(
            kilograms: kilograms, direction: direction, range: range,
            correctedReason: correctedReason, assessment: assessment, isAssessing: false)
    }

    func unassessed() -> CustomTargetWeight {
        CustomTargetWeight(
            kilograms: kilograms, direction: direction, range: range,
            correctedReason: correctedReason, assessment: assessment, isAssessing: false)
    }

    func rebased(on range: GoalProposals.AcceptedTargetWeightRange) -> CustomTargetWeight {
        CustomTargetWeight(
            kilograms: kilograms, direction: direction, range: range,
            correctedReason: correctedReason, assessment: assessment, isAssessing: isAssessing)
    }

    func clamped(_ kilograms: Double) -> (kilograms: Double, reason: TargetWeightLimitReason?) {
        let tenths = (kilograms * 10).rounded() / 10
        let fastestIsMinimum = direction == .lose
        if tenths < range.minimumKilograms {
            return (
                range.minimumKilograms,
                fastestIsMinimum ? range.fastestEndReason : .notOnDirectionSide
            )
        }
        if tenths > range.maximumKilograms {
            return (
                range.maximumKilograms,
                fastestIsMinimum ? .notOnDirectionSide : range.fastestEndReason
            )
        }
        return (tenths, nil)
    }
}
